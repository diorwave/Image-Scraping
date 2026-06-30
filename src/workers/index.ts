import "dotenv/config";
import { ensureStorage } from "@/lib/storage";
import { startSearchWorker } from "./search.worker";
import { startDownloadWorker } from "./download.worker";
import { startDetectionWorker } from "./detection.worker";
import { startAiWorker } from "./ai.worker";
import { startProcessingWorker } from "./processing.worker";
import { startExportWorker } from "./export.worker";

// Single process that runs every BullMQ worker. Run with: npm run worker
async function main() {
  await ensureStorage();

  const workers = [
    startSearchWorker(),
    startDownloadWorker(),
    startDetectionWorker(),
    startAiWorker(),
    startProcessingWorker(),
    startExportWorker(),
  ];

  for (const w of workers) {
    w.on("failed", (job, err) =>
      console.error(`[${w.name}] job ${job?.id} failed:`, err.message),
    );
    w.on("completed", (job) => console.log(`[${w.name}] job ${job.id} completed`));
  }

  console.log("Workers running:", workers.map((w) => w.name).join(", "));

  const shutdown = async () => {
    console.log("Shutting down workers…");
    await Promise.all(workers.map((w) => w.close()));
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Worker startup failed:", err);
  process.exit(1);
});
