import { prisma } from "@/lib/prisma";
import { ok, fail, handle } from "@/lib/http";
import { searchQueue } from "@/lib/queues";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  keyword: z.string().min(1),
  country: z.string(),
  targetCount: z.number().int().min(1).max(200).default(20),
});

function mapCountry(c: string): "US" | "UK" | "BOTH" {
  const v = c.toLowerCase();
  if (v === "us") return "US";
  if (v === "uk") return "UK";
  return "BOTH";
}

export async function POST(req: Request) {
  return handle(async () => {
    const json = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) return fail(parsed.error.message, 400);

    const { keyword, country, targetCount } = parsed.data;
    const job = await prisma.searchJob.create({
      data: {
        query: keyword,
        country: mapCountry(country),
        targetCount,
        status: "pending",
      },
    });
    await searchQueue.add("run", { searchJobId: job.id });
    return ok({ searchJobId: job.id });
  });
}
