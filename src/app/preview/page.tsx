"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Check, X, ExternalLink, Download, ImageOff } from "lucide-react";

import { apiGet, apiPost } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/Spinner";
import { StatusBadge } from "@/components/StatusBadge";
import { JobSelector, providerLabel } from "@/components/JobSelector";
import type { ImageDTO, SearchJobDTO } from "@/types";

function PreviewInner() {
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

  // Load job list, pick default if none chosen.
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
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<ImageDTO[]>(
        `/api/search/jobs/${jobId}/images?status=found`
      );
      setImages(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load images");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  React.useEffect(() => {
    loadImages();
  }, [loadImages]);

  const markBusy = (id: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      on ? next.add(id) : next.delete(id);
      return next;
    });

  const act = async (id: string, action: "approve" | "reject") => {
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

  const bulk = async (action: "bulk-approve" | "bulk-reject") => {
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Preview &amp; Approve</h1>
          <p className="text-sm text-muted-foreground">
            Approve or reject discovered images. {images.length} pending review.
          </p>
        </div>
        <JobSelector jobs={jobs} value={jobId} onChange={setJobId} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => bulk("bulk-approve")}
          disabled={selected.size === 0 || bulkBusy}
        >
          {bulkBusy ? <Spinner className="mr-2" /> : <Check className="mr-2 h-4 w-4" />}
          Bulk Approve Selected ({selected.size})
        </Button>
        <Button
          variant="destructive"
          onClick={() => bulk("bulk-reject")}
          disabled={selected.size === 0 || bulkBusy}
        >
          <X className="mr-2 h-4 w-4" />
          Bulk Reject Selected ({selected.size})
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
          No images awaiting review for this job.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((img) => (
            <Card key={img.id} className="flex flex-col overflow-hidden">
              <div className="relative aspect-video bg-muted">
                <Checkbox
                  className="absolute left-2 top-2 z-10 bg-background"
                  checked={selected.has(img.id)}
                  onCheckedChange={() => toggle(img.id)}
                />
                <PreviewImage src={img.imageUrl} />
              </div>
              <CardContent className="flex flex-1 flex-col gap-2 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {providerLabel(img.sourceProvider)}
                  </Badge>
                  <StatusBadge status={img.status} />
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <a
                    href={img.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" /> Open Source
                  </a>
                  <a
                    href={`/api/images/${img.id}/download-original`}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <Download className="h-3 w-3" /> Download Original
                  </a>
                </div>
                <div className="mt-auto flex gap-2 pt-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => act(img.id, "approve")}
                    disabled={busy.has(img.id)}
                  >
                    {busy.has(img.id) ? (
                      <Spinner className="mr-1" />
                    ) : (
                      <Check className="mr-1 h-4 w-4" />
                    )}
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="flex-1"
                    onClick={() => act(img.id, "reject")}
                    disabled={busy.has(img.id)}
                  >
                    <X className="mr-1 h-4 w-4" /> Reject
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

function PreviewImage({ src }: { src: string }) {
  const [failed, setFailed] = React.useState(false);
  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <ImageOff className="h-8 w-8" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt="preview"
      referrerPolicy="no-referrer"
      className="h-full w-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function PreviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading…
        </div>
      }
    >
      <PreviewInner />
    </Suspense>
  );
}
