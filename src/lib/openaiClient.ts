import OpenAI from "openai";
import { requireEnv } from "./env";

// Shared lazily-created OpenAI client (used by vision validation AND, when the
// detection backend is "openai", by bounding-box detection).
let client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!client) client = new OpenAI({ apiKey: requireEnv("openaiApiKey") });
  return client;
}

export function dataUrl(buf: Buffer, mime = "image/jpeg"): string {
  return `data:${mime};base64,${buf.toString("base64")}`;
}
