"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ScanSearch, Check, X, RotateCw } from "lucide-react";

import { apiGet, apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/Spinner";
import { StatusBadge } from "@/components/StatusBadge";
import { BBoxOverlay } from "@/components/BBoxOverlay";
import { JobSelector } from "@/components/JobSelector";
import { JobProgressBar } from "@/components/JobProgressBar";
import type { ImageDTO, SearchJobDTO } from "@/types";

interface DetectionStatusResp {
  pending: number;
  processing: number;
  ready: number;
  failed: number;
  none: number;
}

function DetectionInner() {
  const searchParams = useSearchParams();
  const jobParam = searchParams.get("job");

  const [jobs, setJobs] = React.useState<SearchJobDTO[]>([]);
  const [jobId, setJobId] = React.useState<string | null>(jobParam);
  const [images, setImages] = React.useState<ImageDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<Set<string>>(new Set());
  const [runningAll, setRunningAll] = React.useState(false);
  const [status, setStatus] = React.useState<DetectionStatusResp | null>(null);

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
      const data = await apiGet<ImageDTO[]>(
        `/api/search/jobs/${jobId}/images`
      );
      // Keep manually-approved and anything that has entered detection.
      setImages(
        data.filter(
          (i) =>
            i.status === "manually_approved" ||
            (i.detectionStatus && i.detectionStatus !== "none")
        )
      );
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

  // Poll detection status while work is outstanding.
  React.useEffect(() => {
    if (!jobId) return;
    let active = true;
    const poll = async () => {
      try {
        const s = await apiGet<DetectionStatusResp>(
          `/api/detection/status/${jobId}`
        );
        if (!active) return;
        setStatus(s);
        if (s.pending > 0 || s.processing > 0) {
          await loadImages();
        }
      } catch {
        /* ignore poll errors */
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

  const detectOne = async (id: string) => {
    markBusy(id, true);
    try {
      await apiPost(`/api/detection/${id}`, {});
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Detection failed");
    } finally {
      markBusy(id, false);
    }
  };

  const boxAction = async (id: string, action: "approve-box" | "reject-box") => {
    markBusy(id, true);
    try {
      await apiPost(`/api/detection/${id}/${action}`, {});
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      markBusy(id, false);
    }
  };

  const detectAll = async () => {
    if (!jobId) return;
    setRunningAll(true);
    try {
      await apiPost("/api/detection/run", { searchJobId: jobId });
      await loadImages();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to queue detection");
    } finally {
      setRunningAll(false);
    }
  };

  const total = status
    ? status.pending + status.processing + status.ready + status.failed
    : 0;
  const done = status ? status.ready + status.failed : 0;
  const inFlight = status ? status.pending + status.processing : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Sign Detection</h1>
          <p className="text-sm text-muted-foreground">
            Run local AI sign detection and approve the red bounding boxes.
          </p>
        </div>
        <JobSelector jobs={jobs} value={jobId} onChange={setJobId} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={detectAll} disabled={!jobId || runningAll}>
          {runningAll ? (
            <Spinner className="mr-2" />
          ) : (
            <ScanSearch className="mr-2 h-4 w-4" />
          )}
          Detect Traffic Sign (All)
        </Button>
      </div>

      {status && inFlight > 0 && total > 0 && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <JobProgressBar
              label={`Detecting · ${done}/${total} done, ${inFlight} in progress`}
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
          No manually-approved images for this job yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {images.map((img) => {
            const isBusy = busy.has(img.id);
            const ds = img.detectionStatus;
            const hasBox =
              ds === "ready" &&
              img.bboxX != null &&
              img.bboxY != null &&
              img.bboxWidth != null &&
              img.bboxHeight != null;
            return (
              <Card key={img.id} className="flex flex-col overflow-hidden">
                <div className="bg-muted">
                  {hasBox ? (
                    <BBoxOverlay
                      src={`/api/images/${img.id}/file?type=original`}
                      naturalWidth={img.width}
                      naturalHeight={img.height}
                      bbox={{
                        x: img.bboxX!,
                        y: img.bboxY!,
                        width: img.bboxWidth!,
                        height: img.bboxHeight!,
                      }}
                    />
                  ) : (
                    <img
                      src={`/api/images/${img.id}/file?type=original`}
                      alt="original"
                      referrerPolicy="no-referrer"
                      className="block h-auto w-full"
                    />
                  )}
                </div>
                <CardContent className="flex flex-1 flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={img.status} />
                    {hasBox && img.bboxConfidence != null && (
                      <span className="text-xs text-muted-foreground">
                        Confidence:{" "}
                        <b>{Math.round(img.bboxConfidence * 100)}%</b>
                      </span>
                    )}
                  </div>

                  {ds === "failed" && (
                    <p className="text-sm text-red-600">
                      Detection failed. Try again.
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {hasBox ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => boxAction(img.id, "approve-box")}
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <Spinner className="mr-1" />
                          ) : (
                            <Check className="mr-1 h-4 w-4" />
                          )}
                          Approve Box
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => boxAction(img.id, "reject-box")}
                          disabled={isBusy}
                        >
                          <X className="mr-1 h-4 w-4" /> Reject Box
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => detectOne(img.id)}
                          disabled={isBusy}
                        >
                          <RotateCw className="mr-1 h-4 w-4" /> Retry
                        </Button>
                      </>
                    ) : ds === "failed" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => detectOne(img.id)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <Spinner className="mr-1" />
                        ) : (
                          <RotateCw className="mr-1 h-4 w-4" />
                        )}
                        Retry Detection
                      </Button>
                    ) : ds === "pending" || ds === "processing" ? (
                      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <Spinner /> Detecting…
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => detectOne(img.id)}
                        disabled={isBusy}
                      >
                        {isBusy ? (
                          <Spinner className="mr-1" />
                        ) : (
                          <ScanSearch className="mr-1 h-4 w-4" />
                        )}
                        Detect Traffic Sign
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

export default function DetectionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading…
        </div>
      }
    >
      <DetectionInner />
    </Suspense>
  );
}
