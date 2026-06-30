import { env } from "./env";

// Client for the Python YOLO detection worker (POST /detect).
export interface DetectionResult {
  success: boolean;
  bbox?: {
    x: number;
    y: number;
    width: number;
    height: number;
    confidence: number;
  };
  error?: string;
}

export async function detectSign(imagePath: string): Promise<DetectionResult> {
  const url = `${env.pythonDetectionWorkerUrl.replace(/\/$/, "")}/detect`;
  try {
    // Bound the call so an unreachable/slow worker fails fast instead of hanging.
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_path: imagePath }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!resp.ok) {
      return { success: false, error: `Detection worker error: ${resp.status}` };
    }
    return (await resp.json()) as DetectionResult;
  } catch (err) {
    // Connection refused / timeout etc. — return a graceful failure so the job
    // does NOT throw (which would trigger retries and leave images stuck).
    return {
      success: false,
      error: `Detection worker unreachable at ${url}: ${(err as Error).message}`,
    };
  }
}
