import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { env } from "./env";

// Local filesystem storage layout under STORAGE_DIR:
//   originals/  thumbnails/  cropped/  processed/  exports/
export const STORAGE_SUBDIRS = [
  "originals",
  "thumbnails",
  "cropped",
  "processed",
  "exports",
] as const;
export type StorageSubdir = (typeof STORAGE_SUBDIRS)[number];

export function storageRoot(): string {
  return path.resolve(env.storageDir);
}

export function subdirPath(sub: StorageSubdir): string {
  return path.join(storageRoot(), sub);
}

export async function ensureStorage(): Promise<void> {
  await Promise.all(
    STORAGE_SUBDIRS.map((s) => fs.mkdir(subdirPath(s), { recursive: true })),
  );
}

export function hashUrl(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 24);
}

export function filePathFor(sub: StorageSubdir, name: string): string {
  return path.join(subdirPath(sub), name);
}

export async function saveBuffer(
  sub: StorageSubdir,
  name: string,
  buf: Buffer,
): Promise<string> {
  await fs.mkdir(subdirPath(sub), { recursive: true });
  const full = filePathFor(sub, name);
  await fs.writeFile(full, buf);
  return full;
}

export async function downloadToBuffer(url: string): Promise<Buffer> {
  const resp = await fetch(url, {
    headers: { "User-Agent": "RoadSignImageCollector/1.0" },
  });
  if (!resp.ok) {
    throw new Error(`Failed to download ${url}: ${resp.status} ${resp.statusText}`);
  }
  const arrayBuf = await resp.arrayBuffer();
  return Buffer.from(arrayBuf);
}

export async function readFileSafe(p: string): Promise<Buffer> {
  return fs.readFile(p);
}

export async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}
