import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from "firebase/ai";
import { initFirebaseServices, isFirebaseConfigured, logHybridRun } from "./firebaseApp.js";

const SHORT_PROMPT_MAX = 420;

export function hybridStatusMessage() {
  if (!isFirebaseConfigured()) {
    return "Hybrid AI: configure .env.local (Firebase AI Logic + App Check).";
  }
  const nano = typeof LanguageModel !== "undefined";
  return nano
    ? "Hybrid AI: Gemini Nano available in this Chrome build."
    : "Hybrid AI: on-device model not available; will use cloud fallback.";
}

function pickMode(prompt) {
  const preferOnDevice = prompt.length <= SHORT_PROMPT_MAX;
  return {
    mode: preferOnDevice ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.PREFER_IN_CLOUD,
    route: preferOnDevice ? "prefer_on_device" : "prefer_in_cloud",
  };
}

function systemInstruction() {
  return [
    "You help authors write Claim Patch tags for numbers in Markdown reports.",
    "A claim tag looks like: <!-- claim id: mean(score) where group = A | round 1 -->",
    "Respond with JSON only: {\"suggestion\":\"...comment...\",\"id\":\"short_snake_id\",\"expression\":\"mean(col) where ...\"}",
    "Use only columns that appear in the provided CSV header line.",
  ].join(" ");
}

export async function draftClaimTag({ sentence, csvHeader }) {
  if (!isFirebaseConfigured()) {
    throw new Error("Firebase config missing (.env.local).");
  }

  const { app, db } = await initFirebaseServices();
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const prompt = [
    `CSV header: ${csvHeader.trim()}`,
    `Sentence containing a number: ${sentence.trim()}`,
    "Propose one claim tag for the primary number in the sentence.",
  ].join("\n");

  const { mode, route } = pickMode(prompt);
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: "gemini-2.5-flash-lite",
      systemInstruction: { parts: [{ text: systemInstruction() }] },
    },
  });

  const result = await model.generateContent(
    `${systemInstruction()}\n\n${prompt}`,
  );

  const text = result.response?.text?.() ?? "";
  const source = result.response?.inferenceSource ?? InferenceSource.IN_CLOUD;

  await logHybridRun(db, {
    route,
    inferenceSource: source,
    promptChars: prompt.length,
    summary: text,
  });

  return { text, source, route };
}