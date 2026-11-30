import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const auditEmulators = process.argv.includes('--audit-emulators');
const projectArg = process.argv.slice(2).find((arg) => arg !== '--audit-emulators');
const project = resolve(projectArg || process.cwd());
const requireFromProject = createRequire(join(project, 'package.json'));
const { createServer } = await import(pathToFileURL(requireFromProject.resolve('vite')).href);
Object.assign(process.env, {
  VITE_FIREBASE_API_KEY: 'fixture-key-no-network',
  VITE_FIREBASE_AUTH_DOMAIN: 'fixture.invalid',
  VITE_FIREBASE_PROJECT_ID: auditEmulators ? 'demo-claim-patch' : 'claim-patch-fixture',
  VITE_FIREBASE_EMULATORS: auditEmulators ? '1' : '0',
  VITE_FIREBASE_APP_ID: '1:000000000:web:claimpatchfixture',
  VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY: '',
  VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN: '',
});

function installFixture(auditEmulators) {
  const options = new URL(location.href).searchParams;
  const fixture = options.get('fixture') ?? 'fallback';
  const sdkResponse = (column = 'score') => JSON.stringify({ id: 'draft_group_a',
    expression: `mean(${column}) where group = A` });
  let available = false;
  let cloudCalls = 0;
  const deviceFixture = fixture === 'prepare';
  Object.defineProperty(globalThis, 'LanguageModel', {
    configurable: true,
    value: deviceFixture ? {
      availability: async () => available ? 'available' : 'downloadable',
      create: async () => {
        await new Promise((done) => setTimeout(done, 120));
        available = true;
        return { prompt: async () => sdkResponse(), destroy() {} };
      },
    } : fixture === 'device-unavailable' ? {
      availability: async () => 'unavailable',
      create: async () => { throw new Error('The device cannot run a model'); },
    } : fixture === 'device-disappears' ? {
      availability: async () => {
        Object.defineProperty(globalThis, 'LanguageModel', { configurable: true, value: undefined });
        return 'available';
      },
    } : undefined,
  });
  const originalFetch = fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url ?? input.href, location.href);
    if (url.origin === location.origin) return originalFetch(input, init);
    if (auditEmulators && url.hostname === '127.0.0.1' && ['9180', '9199'].includes(url.port)) {
      return originalFetch(input, init);
    }
    if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent')) {
      cloudCalls++;
      const counter = document.querySelector('#fixture-cloud-calls');
      if (counter) counter.textContent = `Cloud inference calls: ${cloudCalls}`;
      const payload = JSON.stringify(JSON.parse(init.body).contents);
      if (!url.pathname.endsWith('/gemini-3.5-flash-lite:generateContent') ||
          !payload.includes('CSV columns:') || payload.includes('s01') || payload.includes('s12')) {
        throw new Error('Unexpected inference model or prompt scope in browser fixture');
      }
      if (fixture === 'pending' || fixture === 'policy-race') {
        await new Promise((done) => setTimeout(done, 1600));
      }
      if (fixture === 'error') return new Response(JSON.stringify({ error: { message: 'fixture failure' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } });
      const response = { candidates: [{ index: 0, finishReason: 'STOP',
        content: { role: 'model', parts: [{ text: sdkResponse(fixture === 'bad-column' ? 'age' : 'score') }] } }] };
      return new Response(JSON.stringify(response), { headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: { message: 'FIXTURE_REMOTE_REQUEST_DENIED' } }),
      { status: 403, headers: { 'Content-Type': 'application/json' } });
  };
  document.addEventListener('DOMContentLoaded', () => {
    const policy = document.querySelector('#hybrid-policy');
    if (options.get('policy') === 'hybrid' || fixture === 'policy-race') {
      policy.value = 'hybrid';
      policy.dispatchEvent(new Event('change'));
    }
    if (options.get('example') === '1') {
      document.querySelector('#hybrid-sentence').value = 'Group A averaged 72.0 points in the trial.';
    }
    if (fixture === 'policy-race') {
      document.querySelector('#btn-hybrid-draft').addEventListener('click', () => {
        setTimeout(() => {
          policy.value = 'device';
          policy.dispatchEvent(new Event('change'));
        }, 200);
      });
    }
  }, { once: true });
}

const server = await createServer({
  root: project,
  server: { host: '127.0.0.1', port: 5188, strictPort: true, open: false },
  plugins: [{ name: 'synthetic-firebase-sdk-proof', configureServer(server) {
    server.middlewares.use('/mobile-proof', (request, response) => {
      response.setHeader('Content-Type', 'text/html');
      response.end(`<!doctype html><title>390px Claim Patch fixture</title>
        <output id="viewport-result">Checking layout…</output>
        <iframe title="Claim Patch at 390px" style="width:390px;height:680px;border:0;display:block" src="/?fixture=fallback"></iframe>
        <script>document.querySelector('iframe').addEventListener('load', event => {
          const frame = event.target;
          const body = frame.contentDocument;
          const width = frame.contentWindow.innerWidth;
          const scrollWidth = body.documentElement.scrollWidth;
          const assistant = body.querySelector('#btn-hybrid-draft');
          document.querySelector('#viewport-result').textContent =
            'Viewport ' + width + ' px. Document ' + scrollWidth + ' px. Assistant ' + (assistant ? 'rendered.' : 'missing.');
        });</script>`);
    });
  }, transformIndexHtml() {
    return [
      { tag: 'script', injectTo: 'head-prepend', children: `(${installFixture.toString()})(${auditEmulators});` },
      { tag: 'output', injectTo: 'body-prepend', children: 'Cloud inference calls: 0',
        attrs: { id: 'fixture-cloud-calls', style: 'display:block;text-align:center;padding:3px;' } },
      { tag: 'aside', injectTo: 'body-prepend', children: auditEmulators
        ? 'Local SDK test fixture with simulated model responses and emulated audit services'
        : 'Local SDK test fixture with simulated model responses',
        attrs: { style: 'position: sticky; top: 0; z-index: 10; font: 600 14px system-ui; padding: 8px 16px; text-align: center; background: #f2e8b1; color: #25231a;' } },
    ];
  } }],
});
await server.listen();
console.log('Firebase SDK browser fixture listening at http://127.0.0.1:5188');
