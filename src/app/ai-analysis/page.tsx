"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Brain, RotateCw } from "lucide-react";

import { apiGet, apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/Spinner";
import { StatusBadge } from "@/components/StatusBadge";
import { BBoxOverlay } from "@/components/BBoxOverlay";
import { JobSelector } from "@/components/JobSelector";
import { JobProgressBar } from "@/components/JobProgressBar";
import type { AiStatus, ImageDTO, SearchJobDTO } from "@/types";

interface AiStatusResp {
  none: number;
  pending: number;
  processing: number;
  accepted: number;
  rejected: number;
  failed: number;
}

function aiTone(s: AiStatus) {
  if (s === "accepted") return "secondary";
  if (s === "rejected" || s === "failed") return "destructive";
  return "default";
}

function AiInner() {
  const searchParams = useSearchParams();
  const jobParam = searchParams.get("job");

  const [jobs, setJobs] = React.useState<SearchJobDTO[]>([]);
  const [jobId, setJobId] = React.useState<string | null>(jobParam);
  const [images, setImages] = React.useState<ImageDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<Set<string>>(new Set());
  const [runningAll, setRunningAll] = React.useState(false);
  const [status, setStatus] = React.useState<AiStatusResp | null>(null);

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
      setImages(data.filter((i) => i.bboxApproved === true));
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

  React.useEffect(() => {
    if (!jobId) return;
    let active = true;
    const poll = async () => {
      try {
        const s = await apiGet<AiStatusResp>(`/api/ai/status/${jobId}`);
        if (!active) return;
        setStatus(s);
        if (s.pending > 0 || s.processing > 0) await loadImages();
      } catch {
        /* ignore */
      }
    };
    poll();
    const t = setInterval(poll, 3000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [jobId, loadImages]);

  const markBusy = (id: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      on ? next.add(id) : next.delete(id);
      return next;
    });

  const analyzeOne = async (id: string) => {
    markBusy(id, true);
    try {
      await apiPost(`/api/ai/analyze/${id}`, {});
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      markBusy(id, false);
    }
  };

  const analyzeAll = async () => {
    if (!jobId) return;
    setRunningAll(true);
    try {
      await apiPost("/api/ai/analyze", { searchJobId: jobId });
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to queue analysis");
    } finally {
      setRunningAll(false);
    }
  };

  const total = status
    ? status.pending +
      status.processing +
      status.accepted +
      status.rejected +
      status.failed
    : 0;
  const done = status ? status.accepted + status.rejected + status.failed : 0;
  const inFlight = status ? status.pending + status.processing : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">AI Analysis</h1>
          <p className="text-sm text-muted-foreground">
            Validate approved boxes with OpenAI. {images.length} box-approved
            images.
          </p>
        </div>
        <JobSelector jobs={jobs} value={jobId} onChange={setJobId} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={analyzeAll} disabled={!jobId || runningAll}>
          {runningAll ? (
            <Spinner className="mr-2" />
          ) : (
            <Brain className="mr-2 h-4 w-4" />
          )}
          Run AI Analysis (All)
        </Button>
      </div>

      {status && inFlight > 0 && total > 0 && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <JobProgressBar
              label={`Analyzing · ${done}/${total} done, ${inFlight} in progress`}
              value={(done / total) * 100}
            />
          </CardContent>
        </Card>
      )}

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
          No box-approved images for this job yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {images.map((img) => {
            const isBusy = busy.has(img.id);
            const s = img.aiStatus;
            const canRun = s === "none" || s === "pending";
            const inProgress = s === "processing";
            const failed = s === "failed";
            return (
              <Card key={img.id} className="flex flex-col overflow-hidden">
                <div className="bg-muted">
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
                  />
                </div>
                <CardContent className="flex flex-1 flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={img.status} />
                    <Badge variant={aiTone(s)}>AI: {s}</Badge>
                  </div>
                  {img.aiReason && (
                    <p className="line-clamp-3 text-xs text-muted-foreground">
                      {img.aiReason}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {inProgress ? (
                      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Spinner /> Analyzing…
                      </span>
                    ) : failed ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => analyzeOne(img.id)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <Spinner className="mr-1" />
                        ) : (
                          <RotateCw className="mr-1 h-4 w-4" />
                        )}
                        Retry AI Analysis
                      </Button>
                    ) : canRun ? (
                      <Button
                        size="sm"
                        onClick={() => analyzeOne(img.id)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <Spinner className="mr-1" />
                        ) : (
                          <Brain className="mr-1 h-4 w-4" />
                        )}
                        Run AI Analysis
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => analyzeOne(img.id)}
                        disabled={isBusy}
                      >
                        <RotateCw className="mr-1 h-4 w-4" /> Re-run
                      </Button>
                    )}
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

export default function AiAnalysisPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading…
        </div>
      }
    >
      <AiInner />
    </Suspense>
  );
}
