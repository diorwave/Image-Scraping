import type { SourceProvider } from "@prisma/client";

// A candidate image discovered by a source, before it becomes a DB row.
export interface Candidate {
  sourceProvider: SourceProvider;
  imageUrl: string; // direct/original image URL
  sourceUrl: string; // landing page the image was found on
  sourceLicense?: string | null;
  sourceCreator?: string | null;
  width?: number | null;
  height?: number | null;
  title?: string | null;
}
