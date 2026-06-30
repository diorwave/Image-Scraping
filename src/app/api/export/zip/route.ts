import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { exportQueue } from "@/lib/queues";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  kind: z.enum(["selected", "final_approved", "processed"]).default("selected"),
  imageIds: z.array(z.string()).optional(),
});

export async function POST(req: Request) {
  return handle(async () => {
    const json = await req.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(json ?? {});
    if (!parsed.success) return fail(parsed.error.message, 400);
    const { kind, imageIds } = parsed.data;
    const rec = await prisma.export.create({
      data: {
        kind,
        imageIds: imageIds ?? [],
        status: "pending",
        imageCount: 0,
      },
    });
    await exportQueue.add("run", { exportId: rec.id });
    return ok({ exportId: rec.id });
  });
}
