import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import { initializeFirebaseApp, initFirebaseServices, isFirebaseConfigured, logHybridRun } from "./firebaseApp.js";

const SHORT_PROMPT_MAX = 420;
const models = new Map();

export function canPrepareOnDevice() {
  return isFirebaseConfigured() && typeof globalThis.LanguageModel?.availability === "function";
}

export function hybridStatusMessage(policy) {
  if (!isFirebaseConfigured()) {
    return "Hybrid AI: configure .env.local (Firebase AI Logic + App Check).";
  }
  if (policy === "device" && !canPrepareOnDevice()) {
    return "Device-only drafting needs a browser with on-device AI.";
  }
  return canPrepareOnDevice()
    ? "This browser exposes on-device AI. Prepare the model before trying a device draft."
    : "Hybrid AI: on-device model not available; will use cloud fallback.";
}

function pickMode(prompt, policy) {
  if (policy !== "hybrid") {
    return { mode: InferenceMode.ONLY_ON_DEVICE, route: "only_on_device" };
  }
  const preferOnDevice = prompt.length <= SHORT_PROMPT_MAX;
  return {
    mode: preferOnDevice ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.PREFER_IN_CLOUD,
    route: preferOnDevice ? "prefer_on_device" : "prefer_in_cloud",
  };
}

function systemInstruction() {
  return [
    "You help authors write Claim Patch tags for numbers in Markdown reports.",
    "A claim tag says how a number was calculated from a CSV.",
    "Respond with JSON only, in the form {\"id\":\"short_snake_id\",\"expression\":\"...\"}.",
    "Expression grammar: count(), share() (percentage of rows), sum(c), mean(c), median(c), min(c), max(c),",
    "where c is a real CSV column name, optionally followed by: where c = value and c > n, then | round n.",
    "Examples: count() | max(score) | mean(hours) where group = B | round 1 | share() where passed = yes.",
    "When candidate calculations are listed, copy the one the sentence means exactly.",
    "If the target number is not calculated from the CSV (how many weeks the study ran, a room, a date, an ID), respond {\"expression\":null}.",
  ].join(" ");
}

function modelFor(mode) {
  if (!models.has(mode)) {
    const ai = getAI(initializeFirebaseApp(), { backend: new GoogleAIBackend() });
    const options = { mode };
    if (mode !== InferenceMode.ONLY_ON_DEVICE) {
      options.inCloudParams = {
        model: "gemini-3.5-flash-lite",
        systemInstruction: { parts: [{ text: systemInstruction() }] },
      };
    }
    models.set(mode, getGenerativeModel(ai, options));
  }
  return models.get(mode);
}

export async function prepareOnDevice(onProgress) {
  if (!canPrepareOnDevice()) return false;
  await modelFor(InferenceMode.ONLY_ON_DEVICE).initializeDeviceModel(onProgress);
  return await globalThis.LanguageModel.availability() === "available";
}

export async function draftClaimTag({ sentence, columns, policy = "device", target, candidates = [] }) {
  const prompt = [
    `CSV columns: ${JSON.stringify(columns)}`,
    `Sentence: ${sentence.trim()}`,
    `Target number: ${target ?? "the primary number in the sentence"}`,
    candidates.length
      ? `Candidate calculations that reproduce the target number on this CSV: ${JSON.stringify(candidates)}. Pick the one the sentence means, or null if none describes it.`
      : "No simple calculation reproduces this number exactly. Propose the calculation the sentence describes, or null.",
  ].join("\n");

  const { mode, route } = pickMode(prompt, policy);
  const localOnly = mode === InferenceMode.ONLY_ON_DEVICE;
  // Without a browser model adapter, Firebase SDK 13.4.0 dispatches to its cloud transport.
  if (localOnly) {
    const deviceModel = globalThis.LanguageModel;
    if (!canPrepareOnDevice() || await deviceModel.availability() !== "available"
        || deviceModel !== globalThis.LanguageModel) {
      throw new Error("The device model is unavailable.");
    }
  }
  const model = modelFor(mode);

  // Start preparation while the click still provides browser user activation.
  // The preferred on-device route may fall back while the download finishes.
  if (mode === InferenceMode.PREFER_ON_DEVICE) {
    void model.initializeDeviceModel().catch(() => {});
  }
  const result = await model.generateContent(
    `${systemInstruction()}\n\n${prompt}`,
  );

  const text = result.response?.text?.() ?? "";
  // Device-only mode passed the availability check above, so a missing SDK label
  // is recorded as on_device. The UI says when the label was inferred.
  const sourceReported = Boolean(result.response?.inferenceSource);
  const source = result.response?.inferenceSource ?? (localOnly ? "on_device" : "unknown");
  if (localOnly && source !== "on_device") {
    throw new Error("The SDK returned a different inference source.");
  }

  const audit = initFirebaseServices()
    .then(({ db }) => logHybridRun(db, { route, inferenceSource: source, promptChars: prompt.length }))
    .then(() => true, () => false);

  return { text, source, sourceReported, route, audit };
}
