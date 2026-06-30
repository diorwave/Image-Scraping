import { promises as fs } from "fs";
import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";

export const runtime = "nodejs";

// GET a single search job.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const job = await prisma.searchJob.findUnique({ where: { id: params.id } });
    if (!job) return fail("Search job not found", 404);
    return ok(job);
  });
}

// DELETE a search job and all of its images (Prisma cascades the rows; we also
// best-effort remove the images' local files so storage doesn't accumulate).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const job = await prisma.searchJob.findUnique({ where: { id: params.id } });
    if (!job) return fail("Search job not found", 404);

    const images = await prisma.image.findMany({
      where: { searchJobId: job.id },
      select: {
        originalPath: true,
        thumbnailPath: true,
        croppedPath: true,
        processedPath: true,
      },
    });

    await prisma.searchJob.delete({ where: { id: job.id } }); // cascades to images

    // Unlink files after the DB delete succeeds; ignore missing files.
    const paths = images.flatMap((i) =>
      [i.originalPath, i.thumbnailPath, i.croppedPath, i.processedPath].filter(
        (p): p is string => Boolean(p),
      ),
    );
    await Promise.all(paths.map((p) => fs.unlink(p).catch(() => undefined)));

    return ok({ deleted: true, id: job.id, imagesRemoved: images.length });
  });
}
