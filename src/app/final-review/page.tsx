"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Check, X, Cog } from "lucide-react";

import { apiGet, apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/Spinner";
import { StatusBadge } from "@/components/StatusBadge";
import { BBoxOverlay } from "@/components/BBoxOverlay";
import { JobSelector } from "@/components/JobSelector";
import type { ImageDTO, SearchJobDTO } from "@/types";

function FinalReviewInner() {
  const searchParams = useSearchParams();
  const jobParam = searchParams.get("job");

  const [jobs, setJobs] = React.useState<SearchJobDTO[]>([]);
  const [jobId, setJobId] = React.useState<string | null>(jobParam);
  const [images, setImages] = React.useState<ImageDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [busy, setBusy] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [processing, setProcessing] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const data = await apiGet<SearchJobDTO[]>("/api/search/jobs");
        setJobs(data);
        if (!jobId && data.length > 0) setJobId(jobParam ?? data[0].id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load jobs");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadImages = React.useCallback(async () => {
    if (!jobId) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiGet<ImageDTO[]>(`/api/search/jobs/${jobId}/images`);
      setImages(data.filter((i) => i.aiAnalyzed === true));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load images");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  React.useEffect(() => {
    setLoading(true);
    loadImages();
  }, [loadImages]);

  const markBusy = (id: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      on ? next.add(id) : next.delete(id);
      return next;
    });

  const act = async (id: string, action: "final-approve" | "final-reject") => {
    markBusy(id, true);
    try {
      await apiPost(`/api/images/${id}/${action}`, {});
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      markBusy(id, false);
    }
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const bulk = async (action: "bulk-final-approve" | "bulk-final-reject") => {
    if (selected.size === 0) return;
    setBulkBusy(true);
    try {
      await apiPost(`/api/images/${action}`, { ids: Array.from(selected) });
      setSelected(new Set());
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bulk action failed");
    } finally {
      setBulkBusy(false);
    }
  };

  const processApproved = async () => {
    if (!jobId) return;
    setProcessing(true);
    try {
      await apiPost("/api/process/final-approved", { searchJobId: jobId });
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start processing");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Final Review</h1>
          <p className="text-sm text-muted-foreground">
            Review AI results and approve images for processing.{" "}
            {images.length} analyzed.
          </p>
        </div>
        <JobSelector jobs={jobs} value={jobId} onChange={setJobId} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => bulk("bulk-final-approve")}
          disabled={selected.size === 0 || bulkBusy}
        >
          {bulkBusy ? (
            <Spinner className="mr-2" />
          ) : (
            <Check className="mr-2 h-4 w-4" />
          )}
          Bulk Final Approve ({selected.size})
        </Button>
        <Button
          variant="destructive"
          onClick={() => bulk("bulk-final-reject")}
          disabled={selected.size === 0 || bulkBusy}
        >
          <X className="mr-2 h-4 w-4" /> Bulk Reject ({selected.size})
        </Button>
        <Button
          variant="secondary"
          onClick={processApproved}
          disabled={!jobId || processing}
        >
          {processing ? (
            <Spinner className="mr-2" />
          ) : (
            <Cog className="mr-2 h-4 w-4" />
          )}
          Process Final Approved Images
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading images…
        </div>
      ) : images.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No AI-analyzed images for this job yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {images.map((img) => {
            const isBusy = busy.has(img.id);
            return (
              <Card key={img.id} className="overflow-hidden">
                <CardContent className="space-y-3 p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={selected.has(img.id)}
                        onCheckedChange={() => toggle(img.id)}
                      />
                      <StatusBadge status={img.status} />
                    </div>
                    <Badge
                      variant={img.aiApproved ? "secondary" : "destructive"}
                    >
                      AI {img.aiApproved ? "Accepted" : "Rejected"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="mb-1 text-xs font-medium text-muted-foreground">
                        Original + box
                      </div>
                      <BBoxOverlay
                        src={`/api/images/${img.id}/file?type=original`}
                        naturalWidth={img.width}
                        naturalHeight={img.height}
                        bbox={
                          img.bboxX != null &&
                          img.bboxY != null &&
                          img.bboxWidth != null &&
                          img.bboxHeight != null
                            ? {
                                x: img.bboxX,
                                y: img.bboxY,
                                width: img.bboxWidth,
                                height: img.bboxHeight,
                              }
                            : null
                        }
                        className="rounded-md border"
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-xs font-medium text-muted-foreground">
                        Cropped sign
                      </div>
                      <img
                        src={`/api/images/${img.id}/file?type=cropped`}
                        alt="cropped"
                        referrerPolicy="no-referrer"
                        className="w-full rounded-md border"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 text-sm">
                    {img.detectedText && (
                      <p>
                        <span className="text-muted-foreground">
                          Detected text:
                        </span>{" "}
                        {img.detectedText}
                      </p>
                    )}
                    <p>
                      <span className="text-muted-foreground">Similarity:</span>{" "}
                      <Badge variant="outline">{img.similarity}</Badge>
                    </p>
                    {img.aiReason && (
                      <p className="text-muted-foreground">{img.aiReason}</p>
                    )}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => act(img.id, "final-approve")}
                      disabled={isBusy}
                    >
                      {isBusy ? (
                        <Spinner className="mr-1" />
                      ) : (
                        <Check className="mr-1 h-4 w-4" />
                      )}
                      Final Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="flex-1"
                      onClick={() => act(img.id, "final-reject")}
                      disabled={isBusy}
                    >
                      <X className="mr-1 h-4 w-4" /> Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function FinalReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading…
        </div>
      }
    >
      <FinalReviewInner />
    </Suspense>
  );
}
