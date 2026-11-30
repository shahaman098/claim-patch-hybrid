import assert from "node:assert/strict";
import { deleteApp } from "firebase/app";
import { signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDocFromServer, serverTimestamp, terminate, updateDoc } from "firebase/firestore";
import { createServer } from "vite";

const projectId = "demo-claim-patch";
const firestoreOrigin = "http://127.0.0.1:9180";
Object.assign(process.env, {
  VITE_FIREBASE_EMULATORS: "1",
  VITE_FIREBASE_API_KEY: "fixture-key-no-network",
  VITE_FIREBASE_AUTH_DOMAIN: "fixture.invalid",
  VITE_FIREBASE_PROJECT_ID: projectId,
  VITE_FIREBASE_APP_ID: "1:000000000:web:claimpatchfixture",
});

async function storedRuns() {
  const endpoint = `${firestoreOrigin}/v1/projects/${projectId}/databases/(default)/documents/hybridRuns`;
  const response = await fetch(endpoint, { headers: { Authorization: "Bearer owner" } });
  assert.equal(response.status, 200);
  return (await response.json()).documents ?? [];
}

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom" });
let services;
try {
  assert.equal((await storedRuns()).length, 0, "Use a fresh emulator instance for this test");
  const { initFirebaseServices, logHybridRun } = await vite.ssrLoadModule("/src/firebaseApp.js");
  services = await initFirebaseServices();
  assert.equal(services.auth.currentUser?.isAnonymous, true);
  const { auth, db } = services;
  const run = { route: "prefer_on_device", inferenceSource: "in_cloud", promptChars: 137 };
  const deviceRun = { route: "only_on_device", inferenceSource: "on_device", promptChars: 84 };
  await logHybridRun(db, run);
  await logHybridRun(db, deviceRun);

  const records = await storedRuns();
  assert.equal(records.length, 2);
  for (const expected of [run, deviceRun]) {
    const fields = records.find(item => item.fields.route.stringValue === expected.route).fields;
    assert.deepEqual(Object.keys(fields).sort(), ["at", "inferenceSource", "promptChars", "route"]);
    assert.equal(fields.inferenceSource.stringValue, expected.inferenceSource);
    assert.equal(fields.promptChars.integerValue, String(expected.promptChars));
    assert.ok(Number.isFinite(Date.parse(fields.at.timestampValue)));
  }

  const runs = collection(db, "hybridRuns");
  const record = doc(runs, records[0].name.split("/").at(-1));
  const valid = { ...run, at: serverTimestamp() };
  const prohibitedCreates = [
    { ...valid, rawText: "A synthetic report sentence" },
    { ...valid, route: "unexpected_route" },
    { ...valid, inferenceSource: "unexpected_source" },
    { ...valid, route: "only_on_device", inferenceSource: "in_cloud" },
    { ...valid, route: "only_on_device", inferenceSource: "unknown" },
    { ...valid, promptChars: -1 },
    { ...valid, promptChars: 1.5 },
    { ...run, at: new Date("2026-01-01T00:00:00Z") },
  ];
  for (const payload of prohibitedCreates) {
    await assert.rejects(addDoc(runs, payload), { code: "permission-denied" });
  }
  await assert.rejects(getDocFromServer(record), { code: "permission-denied" });
  await assert.rejects(updateDoc(record, { promptChars: 0 }), { code: "permission-denied" });
  await assert.rejects(deleteDoc(record), { code: "permission-denied" });
  await signOut(auth);
  await assert.rejects(addDoc(runs, valid), { code: "permission-denied" });
  assert.deepEqual(await storedRuns(), records);
  console.log(`Two anonymous audit writes persisted. ${prohibitedCreates.length} invalid creates and four restricted operations were rejected.`);
} finally {
  if (services) {
    await terminate(services.db);
    await deleteApp(services.app);
  }
  await vite.close();
}
