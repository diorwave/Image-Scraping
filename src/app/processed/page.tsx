"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileArchive } from "lucide-react";

import { apiGet, apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/Spinner";
import { StatusBadge } from "@/components/StatusBadge";
import { JobProgressBar } from "@/components/JobProgressBar";
import { JobSelector } from "@/components/JobSelector";
import type { ImageDTO, SearchJobDTO } from "@/types";

type ExportKind = "selected" | "final_approved" | "processed";

interface ExportStatus {
  id: string;
  status: string;
  zipPath: string | null;
  imageCount: number;
}

function ProcessedInner() {
  const searchParams = useSearchParams();
  const jobParam = searchParams.get("job");

  const [jobs, setJobs] = React.useState<SearchJobDTO[]>([]);
  const [jobId, setJobId] = React.useState<string | null>(jobParam);
  const [images, setImages] = React.useState<ImageDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  const [exporting, setExporting] = React.useState(false);
  const [exportState, setExportState] = React.useState<ExportStatus | null>(
    null
  );
  const pollRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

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
      setImages(data.filter((i) => i.processed === true));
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
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const startExport = async (kind: ExportKind) => {
    setError(null);
    if (kind === "selected" && selected.size === 0) return;
    setExporting(true);
    setExportState(null);
    if (pollRef.current) clearInterval(pollRef.current);
    try {
      const body =
        kind === "selected"
          ? { kind, imageIds: Array.from(selected) }
          : { kind };
      const { exportId } = await apiPost<{ exportId: string }>(
        "/api/export/zip",
        body
      );
      // Poll until ready.
      pollRef.current = setInterval(async () => {
        try {
          const st = await apiGet<ExportStatus>(
            `/api/export/${exportId}/status`
          );
          setExportState(st);
          if (st.status === "ready") {
            if (pollRef.current) clearInterval(pollRef.current);
            setExporting(false);
            window.location.href = `/api/export/${exportId}/download`;
          } else if (st.status === "failed") {
            if (pollRef.current) clearInterval(pollRef.current);
            setExporting(false);
            setError("Export failed.");
          }
        } catch (e) {
          if (pollRef.current) clearInterval(pollRef.current);
          setExporting(false);
          setError(e instanceof Error ? e.message : "Export polling failed");
        }
      }, 2000);
    } catch (e) {
      setExporting(false);
      setError(e instanceof Error ? e.message : "Failed to start export");
    }
  };

  const exportPct =
    exportState?.status === "ready"
      ? 100
      : exportState?.status === "processing"
        ? 60
        : exportState?.status === "pending"
          ? 20
          : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Processed Images</h1>
          <p className="text-sm text-muted-foreground">
            Download finished 1024×1024 images and export ZIP archives.{" "}
            {images.length} processed.
          </p>
        </div>
        <JobSelector jobs={jobs} value={jobId} onChange={setJobId} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => startExport("selected")}
          disabled={exporting || selected.size === 0}
        >
          {exporting ? (
            <Spinner className="mr-2" />
          ) : (
            <FileArchive className="mr-2 h-4 w-4" />
          )}
          Download Selected as ZIP ({selected.size})
        </Button>
        <Button
          variant="secondary"
          onClick={() => startExport("final_approved")}
          disabled={exporting}
        >
          <FileArchive className="mr-2 h-4 w-4" /> All Final Approved as ZIP
        </Button>
        <Button
          variant="secondary"
          onClick={() => startExport("processed")}
          disabled={exporting}
        >
          <FileArchive className="mr-2 h-4 w-4" /> All Processed as ZIP
        </Button>
      </div>

      {exportState && (
        <Card>
          <CardContent className="space-y-2 p-4">
            <JobProgressBar
              label={`Export: ${exportState.status}${
                exportState.imageCount
                  ? ` · ${exportState.imageCount} images`
                  : ""
              }`}
              value={exportPct}
            />
            {exportState.status === "ready" && (
              <p className="text-sm text-green-700">
                Export ready — download starting…
              </p>
            )}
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
          No processed images for this job yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img) => (
            <Card key={img.id} className="flex flex-col overflow-hidden">
              <CardContent className="space-y-3 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={selected.has(img.id)}
                      onCheckedChange={() => toggle(img.id)}
                    />
                    <StatusBadge status={img.status} />
                  </div>
                  <Badge variant="outline">{img.similarity}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted-foreground">
                      Processed 1024
                    </div>
                    <img
                      src={`/api/images/${img.id}/file?type=processed`}
                      alt="processed"
                      referrerPolicy="no-referrer"
                      className="aspect-square w-full rounded-md border object-cover"
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted-foreground">
                      Cropped
                    </div>
                    <img
                      src={`/api/images/${img.id}/file?type=cropped`}
                      alt="cropped"
                      referrerPolicy="no-referrer"
                      className="w-full rounded-md border"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/images/${img.id}/download-original`}>
                      <Download className="mr-1 h-4 w-4" /> Download Original
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/images/${img.id}/download-cropped`}>
                      <Download className="mr-1 h-4 w-4" /> Download Cropped Sign
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/images/${img.id}/download-processed`}>
                      <Download className="mr-1 h-4 w-4" /> Download Processed
                      1024×1024
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProcessedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading…
        </div>
      }
    >
      <ProcessedInner />
    </Suspense>
  );
}
