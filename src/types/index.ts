import type {
  AiStatus,
  Country,
  DetectionStatus,
  ImageStatus,
  Similarity,
  SourceProvider,
} from "@prisma/client";

export type {
  AiStatus,
  Country,
  DetectionStatus,
  ImageStatus,
  Similarity,
  SourceProvider,
};

// Serialized image as returned by the API (dates as ISO strings).
export interface ImageDTO {
  id: string;
  searchJobId: string;
  sourceProvider: SourceProvider;
  sourceUrl: string;
  imageUrl: string;
  sourceLicense: string | null;
  sourceCreator: string | null;
  thumbnailPath: string | null;
  originalPath: string | null;
  croppedPath: string | null;
  processedPath: string | null;
  width: number | null;
  height: number | null;
  imageHash: string | null;
  status: ImageStatus;
  manualApproved: boolean;
  detectionStatus: DetectionStatus;
  bboxX: number | null;
  bboxY: number | null;
  bboxWidth: number | null;
  bboxHeight: number | null;
  bboxConfidence: number | null;
  bboxApproved: boolean;
  bboxRejectedReason: string | null;
  aiStatus: AiStatus;
  aiAnalyzed: boolean;
  aiApproved: boolean;
  aiBoxContainsSign: boolean | null;
  aiReason: string | null;
  detectedText: string | null;
  similarity: Similarity;
  finalApproved: boolean;
  processed: boolean;
  rejectedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchJobDTO {
  id: string;
  query: string;
  country: Country;
  targetCount: number;
  status: string;
  totalFound: number;
  openverseCount: number;
  serpApiCount: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalFound: number;
  openverseCount: number;
  serpApiCount: number;
  manuallyApproved: number;
  rejected: number;
  detectionReady: number;
  detectionFailed: number;
  bboxApproved: number;
  bboxRejected: number;
  aiAccepted: number;
  aiRejected: number;
  finalApproved: number;
  processed: number;
  exportReady: number;
}
