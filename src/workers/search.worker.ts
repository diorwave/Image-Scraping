import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type SearchJobData } from "@/lib/queues";
import { searchOpenverse } from "@/lib/sources/openverse";
import { searchSerpApi } from "@/lib/sources/serpapi";
import { expandQueries } from "@/lib/sources/queryExpansion";
import { hashUrl } from "@/lib/storage";
import type { Candidate } from "@/lib/sources/types";

const CACHE_TTL_SECONDS = 60 * 60; // cache provider results for 1h

async function cachedSearch(
  provider: "openverse" | "serpapi",
  key: string,
  run: () => Promise<Candidate[]>,
): Promise<Candidate[]> {
  const cacheKey = `searchcache:${provider}:${key}`;
  const hit = await connection.get(cacheKey);
  if (hit) return JSON.parse(hit) as Candidate[];
  const result = await run();
  await connection.set(cacheKey, JSON.stringify(result), "EX", CACHE_TTL_SECONDS);
  return result;
}

export function startSearchWorker() {
  return new Worker<SearchJobData>(
    QUEUE.search,
    async (job) => {
      const { searchJobId } = job.data;
      const searchJob = await prisma.searchJob.findUnique({ where: { id: searchJobId } });
      if (!searchJob) throw new Error(`SearchJob ${searchJobId} not found`);

      await prisma.searchJob.update({
        where: { id: searchJobId },
        data: { status: "running" },
      });

      const target = searchJob.targetCount;
      const queries = expandQueries(searchJob.query, searchJob.country);
      const seen = new Set<string>();
      const collected: Candidate[] = [];

      // --- 1. Openverse first (free) ---
      for (const q of queries) {
        if (collected.length >= target) break;
        try {
          const results = await cachedSearch(
            "openverse",
            `${q}:${searchJob.country}`,
            () => searchOpenverse(q, Math.min(50, target)),
          );
          for (const c of results) {
            if (seen.has(c.imageUrl)) continue;
            seen.add(c.imageUrl);
            collected.push(c);
            if (collected.length >= target) break;
          }
        } catch (err) {
          await job.log(`Openverse query "${q}" failed: ${(err as Error).message}`);
        }
        await job.updateProgress(Math.min(60, (collected.length / target) * 60));
      }
      const openverseCount = collected.length;

      // --- 2. SerpApi fallback ONLY when Openverse is insufficient ---
      let serpApiCount = 0;
      if (collected.length < target) {
        for (const q of queries) {
          if (collected.length >= target) break;
          try {
            const remaining = target - collected.length;
            const results = await cachedSearch(
              "serpapi",
              `${q}:${searchJob.country}`,
              () => searchSerpApi(q, searchJob.country, remaining),
            );
            for (const c of results) {
              if (seen.has(c.imageUrl)) continue;
              seen.add(c.imageUrl);
              collected.push(c);
              serpApiCount++;
              if (collected.length >= target) break;
            }
          } catch (err) {
            await job.log(`SerpApi query "${q}" failed: ${(err as Error).message}`);
          }
          await job.updateProgress(Math.min(95, 60 + (collected.length / target) * 35));
        }
      }

      // --- 3. Persist deduped candidates (status: found) ---
      let inserted = 0;
      for (const c of collected) {
        const created = await prisma.image.upsert({
          where: { searchJobId_imageUrl: { searchJobId, imageUrl: c.imageUrl } },
          update: {},
          create: {
            searchJobId,
            sourceProvider: c.sourceProvider,
            sourceUrl: c.sourceUrl,
            imageUrl: c.imageUrl,
            sourceLicense: c.sourceLicense ?? null,
            sourceCreator: c.sourceCreator ?? null,
            width: c.width ?? null,
            height: c.height ?? null,
            imageHash: hashUrl(c.imageUrl),
            status: "found",
          },
          select: { createdAt: true, updatedAt: true },
        });
        // upsert with empty update returns existing row; count only new inserts
        if (created.createdAt.getTime() === created.updatedAt.getTime()) inserted++;
      }

      await prisma.searchJob.update({
        where: { id: searchJobId },
        data: {
          status: "completed",
          totalFound: collected.length,
          openverseCount,
          serpApiCount,
        },
      });
      await job.updateProgress(100);
      return { totalFound: collected.length, openverseCount, serpApiCount, inserted };
    },
    { connection, concurrency: 2 },
  );
}
