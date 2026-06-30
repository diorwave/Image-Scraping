import { prisma } from "@/lib/prisma";
import { fail, handle } from "@/lib/http";
import { fileExists, readFileSafe } from "@/lib/storage";

export const runtime = "nodejs";

type FileType = "original" | "thumbnail" | "cropped" | "processed";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const { searchParams } = new URL(req.url);
    const type = (searchParams.get("type") ?? "original") as FileType;

    const img = await prisma.image.findUnique({ where: { id: params.id } });
    if (!img) return fail("Image not found", 404);

    let path: string | null;
    switch (type) {
      case "thumbnail":
        path = img.thumbnailPath;
        break;
      case "cropped":
        path = img.croppedPath;
        break;
      case "processed":
        path = img.processedPath;
        break;
      case "original":
      default:
        path = img.originalPath;
        break;
    }

    if (!path || !(await fileExists(path))) return fail("file not available", 404);
    const buffer = await readFileSafe(path);
    const contentType = type === "processed" ? "image/png" : "image/jpeg";
    return new Response(buffer as unknown as BodyInit, {
      headers: { "Content-Type": contentType },
    });
  });
}
