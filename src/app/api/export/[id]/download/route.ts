import { prisma } from "@/lib/prisma";
import { fail, handle } from "@/lib/http";
import { fileExists, readFileSafe } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const rec = await prisma.export.findUnique({ where: { id: params.id } });
    if (!rec) return fail("Export not found", 404);
    if (rec.status !== "ready" || !rec.zipPath) return fail("zip not ready", 409);
    if (!(await fileExists(rec.zipPath))) return fail("zip not ready", 404);
    const buffer = await readFileSafe(rec.zipPath);
    return new Response(buffer as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${params.id}.zip"`,
      },
    });
  });
}
