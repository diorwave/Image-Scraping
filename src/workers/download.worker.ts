import { Worker } from "bullmq";
import { connection } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { QUEUE, type DownloadJobData } from "@/lib/queues";
import { ensureOriginal } from "@/lib/pipeline";

export function startDownloadWorker() {
  return new Worker<DownloadJobData>(
    QUEUE.download,
    async (job) => {
      const image = await prisma.image.findUnique({ where: { id: job.data.imageId } });
      if (!image) throw new Error(`Image ${job.data.imageId} not found`);
      const { width, height } = await ensureOriginal(image);
      return { width, height };
    },
    { connection, concurrency: 4 },
  );
}
