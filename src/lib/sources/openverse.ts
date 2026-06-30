import { env } from "../env";
import type { Candidate } from "./types";

// Openverse — PRIMARY, free source. Searched first for every query.
// Docs: https://api.openverse.org/v1/

const OPENVERSE_BASE = "https://api.openverse.org/v1";

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string | null> {
  // Anonymous access works; a registered client raises rate limits.
  if (!env.openverseClientId || !env.openverseClientSecret) return null;
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }
  const body = new URLSearchParams({
    client_id: env.openverseClientId,
    client_secret: env.openverseClientSecret,
    grant_type: "client_credentials",
  });
  const resp = await fetch(`${OPENVERSE_BASE}/auth_tokens/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cachedToken.token;
}

export async function searchOpenverse(
  query: string,
  pageSize: number,
): Promise<Candidate[]> {
  const token = await getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const params = new URLSearchParams({
    q: query,
    page_size: String(Math.min(pageSize, 50)),
    license_type: "all",
  });
  const resp = await fetch(`${OPENVERSE_BASE}/images/?${params.toString()}`, {
    headers,
  });
  if (!resp.ok) {
    throw new Error(`Openverse search failed: ${resp.status} ${resp.statusText}`);
  }
  const data = (await resp.json()) as { results?: OpenverseResult[] };
  return (data.results ?? [])
    .filter((r) => r.url)
    .map((r) => ({
      sourceProvider: "openverse" as const,
      imageUrl: r.url,
      sourceUrl: r.foreign_landing_url ?? r.url,
      sourceLicense: r.license
        ? `${r.license}${r.license_version ? " " + r.license_version : ""}`
        : null,
      sourceCreator: r.creator ?? null,
      width: r.width ?? null,
      height: r.height ?? null,
      title: r.title ?? null,
    }));
}

interface OpenverseResult {
  id: string;
  title?: string;
  url: string;
  thumbnail?: string;
  foreign_landing_url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  width?: number;
  height?: number;
}
