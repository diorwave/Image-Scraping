import { NextResponse } from "next/server";

// Small helpers for consistent, type-safe JSON API responses + error handling.

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function handle(fn: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error("[api] error:", err);
    return fail(message, 500);
  }
}
