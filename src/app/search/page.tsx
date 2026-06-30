"use client";

import * as React from "react";
import Link from "next/link";
import { Search as SearchIcon, ArrowRight, Trash2 } from "lucide-react";

import { apiGet, apiPost, apiDelete } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/Spinner";
import type { SearchJobDTO } from "@/types";

const RUNNING = new Set(["pending", "queued", "running", "processing"]);

function jobTone(status: string) {
  if (status === "completed" || status === "done") return "secondary";
  if (status === "failed" || status === "error") return "destructive";
  return "default";
}

export default function SearchPage() {
  const [keyword, setKeyword] = React.useState("");
  const [country, setCountry] = React.useState<"US" | "UK" | "BOTH">("BOTH");
  const [targetCount, setTargetCount] = React.useState("50");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [jobs, setJobs] = React.useState<SearchJobDTO[]>([]);
  const [listError, setListError] = React.useState<string | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  const loadJobs = React.useCallback(async () => {
    try {
      const data = await apiGet<SearchJobDTO[]>("/api/search/jobs");
      setJobs(data);
      setListError(null);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Failed to load jobs");
    } finally {
      setLoaded(true);
    }
  }, []);

  React.useEffect(() => {
    loadJobs();
    const t = setInterval(loadJobs, 3000);
    return () => clearInterval(t);
  }, [loadJobs]);

  const removeJob = async (job: SearchJobDTO) => {
    if (
      !window.confirm(
        `Remove search "${job.query}" and its ${job.totalFound} image(s)? This cannot be undone.`,
      )
    ) {
      return;
    }
    setRemovingId(job.id);
    setListError(null);
    // Optimistically drop it from the list, then confirm with the server.
    setJobs((prev) => prev.filter((j) => j.id !== job.id));
    try {
      await apiDelete(`/api/search/jobs/${job.id}`);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Failed to remove job");
      await loadJobs(); // restore on failure
    } finally {
      setRemovingId(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!keyword.trim()) {
      setFormError("Keyword is required.");
      return;
    }
    setSubmitting(true);
    try {
      await apiPost<{ searchJobId: string }>("/api/search/start", {
        keyword: keyword.trim(),
        country,
        targetCount: Number(targetCount) || 50,
      });
      setKeyword("");
      await loadJobs();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to start search");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Search</h1>
        <p className="text-sm text-muted-foreground">
          Start a new image search and track job progress.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">New Search</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="keyword">Keyword</Label>
              <Input
                id="keyword"
                placeholder="e.g. stop sign"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Country</Label>
              <Select
                value={country}
                onValueChange={(v) => setCountry(v as "US" | "UK" | "BOTH")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="US">US</SelectItem>
                  <SelectItem value="UK">UK</SelectItem>
                  <SelectItem value="BOTH">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="target">Target Count</Label>
              <Input
                id="target"
                type="number"
                min={1}
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Spinner className="mr-2" />
                ) : (
                  <SearchIcon className="mr-2 h-4 w-4" />
                )}
                Start Search
              </Button>
            </div>
            {formError && (
              <p className="text-sm text-red-600 sm:col-span-4">{formError}</p>
            )}
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Job History
        </h2>
        {listError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {listError}
          </div>
        )}
        {!loaded ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Spinner /> Loading jobs…
          </div>
        ) : jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No search jobs yet.</p>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const running = RUNNING.has(job.status);
              return (
                <Card key={job.id}>
                  <CardContent className="flex flex-wrap items-center gap-4 p-4">
                    <div className="min-w-[160px] flex-1">
                      <div className="font-medium">{job.query}</div>
                      <div className="text-xs text-muted-foreground">
                        {job.country} · target {job.targetCount} ·{" "}
                        {new Date(job.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {running && <Spinner />}
                      <Badge variant={jobTone(job.status)}>{job.status}</Badge>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span title="Total found">
                        Total: <b>{job.totalFound}</b>
                      </span>
                      <span title="Openverse">OV: {job.openverseCount}</span>
                      <span title="SerpApi">SA: {job.serpApiCount}</span>
                    </div>
                    {job.error && (
                      <div className="w-full text-xs text-red-600">
                        {job.error}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/preview?job=${job.id}`}>
                          Preview <ArrowRight className="ml-1 h-3 w-3" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        disabled={removingId === job.id || running}
                        title={
                          running
                            ? "Cannot remove a running job"
                            : "Remove this job and its images"
                        }
                        onClick={() => removeJob(job)}
                      >
                        {removingId === job.id ? (
                          <Spinner className="mr-1" />
                        ) : (
                          <Trash2 className="mr-1 h-3 w-3" />
                        )}
                        Remove
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
