// Centralized environment access. We read lazily and keep most values optional
// so the app/build works even before every external service is configured;
// individual features throw a clear error if their key is missing at call time.

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",

  openverseClientId: process.env.OPENVERSE_CLIENT_ID ?? "",
  openverseClientSecret: process.env.OPENVERSE_CLIENT_SECRET ?? "",

  serpApiKey: process.env.SERPAPI_API_KEY ?? "",

  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiVisionModel: process.env.OPENAI_VISION_MODEL ?? "gpt-5.5",
  // Bounding-box detection backend: "openai" (vision model, no Python worker)
  // or "yolo" (the local Python YOLO worker at PYTHON_DETECTION_WORKER_URL).
  detectionBackend: (process.env.DETECTION_BACKEND ?? "openai") as
    | "openai"
    | "yolo",
  // Model used for OpenAI-backed detection; defaults to the vision model.
  openaiDetectionModel:
    process.env.OPENAI_DETECTION_MODEL ??
    process.env.OPENAI_VISION_MODEL ??
    "gpt-5.5",

  storageDir: process.env.STORAGE_DIR ?? "./storage",
  pythonDetectionWorkerUrl:
    process.env.PYTHON_DETECTION_WORKER_URL ?? "http://localhost:8008",
};

export function requireEnv(key: keyof typeof env): string {
  const value = env[key];
  if (!value) {
    throw new Error(`Missing required environment variable for "${key}".`);
  }
  return value as string;
}
