import type { Country } from "@prisma/client";

// Internally expand a general road-sign keyword into related phrases so we
// surface more useful candidates from a single user query.
const BASE_PHRASES = [
  "{kw} road sign",
  "keep right road sign",
  "through traffic keep right sign",
  "mile marker sign",
  "regulatory road sign",
  "english traffic sign",
  "vertical rectangular road sign",
  "white road sign black text",
  "lane control traffic sign",
  "instruction road sign",
];

const COUNTRY_PHRASES: Record<Country, string[]> = {
  US: ["us regulatory road sign", "usa highway sign", "{kw} us road sign"],
  UK: ["uk road sign", "british road sign", "{kw} uk road sign"],
  BOTH: [
    "us regulatory road sign",
    "uk road sign",
    "{kw} us road sign",
    "{kw} uk road sign",
  ],
};

export function expandQueries(keyword: string, country: Country): string[] {
  const kw = keyword.trim();
  const phrases = [...BASE_PHRASES, ...COUNTRY_PHRASES[country]];
  const expanded = phrases.map((p) => p.replace("{kw}", kw).trim());
  // Always include the raw keyword first; dedupe while preserving order.
  const all = [kw, ...expanded];
  return Array.from(new Set(all.filter(Boolean)));
}

// SerpApi locale hints by country.
export function serpLocale(country: Country): { gl: string; google_domain: string }[] {
  const us = { gl: "us", google_domain: "google.com" };
  const uk = { gl: "uk", google_domain: "google.co.uk" };
  if (country === "US") return [us];
  if (country === "UK") return [uk];
  return [us, uk];
}
