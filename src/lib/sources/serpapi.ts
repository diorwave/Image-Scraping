import { env } from "../env";
import { serpLocale } from "./queryExpansion";
import type { Candidate } from "./types";
import type { Country } from "@prisma/client";

// SerpApi Google Images — FALLBACK ONLY. We never scrape Google directly.
// Docs: https://serpapi.com/images-results

const SERPAPI_BASE = "https://serpapi.com/search.json";

export async function searchSerpApi(
  query: string,
  country: Country,
  limit: number,
): Promise<Candidate[]> {
  if (!env.serpApiKey) {
    throw new Error("SERPAPI_API_KEY is not configured.");
  }
  const out: Candidate[] = [];
  for (const locale of serpLocale(country)) {
    if (out.length >= limit) break;
    const params = new URLSearchParams({
      engine: "google_images",
      q: query,
      gl: locale.gl,
      google_domain: locale.google_domain,
      api_key: env.serpApiKey,
    });
    const resp = await fetch(`${SERPAPI_BASE}?${params.toString()}`);
    if (!resp.ok) {
      throw new Error(`SerpApi search failed: ${resp.status} ${resp.statusText}`);
    }
    const data = (await resp.json()) as { images_results?: SerpImage[] };
    for (const img of data.images_results ?? []) {
      if (!img.original) continue;
      out.push({
        sourceProvider: "serpapi",
        imageUrl: img.original,
        sourceUrl: img.link ?? img.source ?? img.original,
        sourceLicense: null, // SerpApi gives no license guarantee
        sourceCreator: img.source ?? null,
        width: img.original_width ?? null,
        height: img.original_height ?? null,
        title: img.title ?? null,
      });
      if (out.length >= limit) break;
    }
  }
  return out;
}

interface SerpImage {
  position?: number;
  title?: string;
  link?: string;
  source?: string;
  original?: string;
  original_width?: number;
  original_height?: number;
  thumbnail?: string;
}
