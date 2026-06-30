import type { ImageStatus } from "@prisma/client";

// Human labels + badge color buckets for the pipeline status.
export const STATUS_LABELS: Record<ImageStatus, string> = {
  found: "Found",
  manually_approved: "Manually approved",
  rejected: "Rejected",
  detection_pending: "Detection pending",
  detection_processing: "Detecting…",
  detection_ready: "Detection ready",
  detection_failed: "Detection failed",
  bbox_approved: "Box approved",
  bbox_rejected: "Box rejected",
  ai_pending: "AI pending",
  ai_processing: "AI analyzing…",
  ai_accepted: "AI accepted",
  ai_rejected: "AI rejected",
  final_approved: "Final approved",
  processing: "Processing…",
  processed: "Processed",
  failed: "Failed",
};

export type BadgeTone = "default" | "success" | "warning" | "danger" | "info";

export const STATUS_TONE: Record<ImageStatus, BadgeTone> = {
  found: "default",
  manually_approved: "info",
  rejected: "danger",
  detection_pending: "warning",
  detection_processing: "warning",
  detection_ready: "info",
  detection_failed: "danger",
  bbox_approved: "info",
  bbox_rejected: "danger",
  ai_pending: "warning",
  ai_processing: "warning",
  ai_accepted: "success",
  ai_rejected: "danger",
  final_approved: "success",
  processing: "warning",
  processed: "success",
  failed: "danger",
};
