import { prisma } from "@/lib/prisma";
import { fail, handle } from "@/lib/http";
import { fileExists, readFileSafe } from "@/lib/storage";

export const runtime = "nodejs";

function contentTypeFor(p: string): string {
  const ext = p.toLowerCase().split(".").pop();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const img = await prisma.image.findUnique({ where: { id: params.id } });
    if (!img) return fail("Image not found", 404);
    const path = img.originalPath;
    if (!path || !(await fileExists(path))) return fail("original not available", 404);
    const buffer = await readFileSafe(path);
    return new Response(buffer as unknown as BodyInit, {
      headers: {
        "Content-Type": contentTypeFor(path),
        "Content-Disposition": `attachment; filename="${params.id}-original.jpg"`,
      },
    });
  });
}
