import { Queue } from "bullmq";
import { connection } from "./redis";

// Canonical queue names — shared by API routes (producers) and workers (consumers).
export const QUEUE = {
  search: "search",
  download: "download",
  detection: "detection",
  ai: "ai",
  processing: "processing",
  export: "export",
} as const;

export type QueueName = (typeof QUEUE)[keyof typeof QUEUE];

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 5000 },
  removeOnComplete: 1000,
  removeOnFail: 5000,
};

// ---- Job payloads ----
export interface SearchJobData {
  searchJobId: string;
}
export interface DownloadJobData {
  imageId: string;
}
export interface DetectionJobData {
  imageId: string;
}
export interface AiJobData {
  imageId: string;
}
export interface ProcessingJobData {
  imageId: string;
}
export interface ExportJobData {
  exportId: string;
}

// Lazily-created singleton queues (avoid duplicate connections on hot reload).
const globalForQueues = globalThis as unknown as {
  queues?: Record<QueueName, Queue>;
};

function makeQueues(): Record<QueueName, Queue> {
  return {
    [QUEUE.search]: new Queue(QUEUE.search, { connection, defaultJobOptions }),
    [QUEUE.download]: new Queue(QUEUE.download, { connection, defaultJobOptions }),
    [QUEUE.detection]: new Queue(QUEUE.detection, { connection, defaultJobOptions }),
    [QUEUE.ai]: new Queue(QUEUE.ai, { connection, defaultJobOptions }),
    [QUEUE.processing]: new Queue(QUEUE.processing, { connection, defaultJobOptions }),
    [QUEUE.export]: new Queue(QUEUE.export, { connection, defaultJobOptions }),
  };
}

export const queues: Record<QueueName, Queue> =
  globalForQueues.queues ?? makeQueues();

if (process.env.NODE_ENV !== "production") {
  globalForQueues.queues = queues;
}

export const searchQueue = queues[QUEUE.search];
export const downloadQueue = queues[QUEUE.download];
export const detectionQueue = queues[QUEUE.detection];
export const aiQueue = queues[QUEUE.ai];
export const processingQueue = queues[QUEUE.processing];
export const exportQueue = queues[QUEUE.export];
