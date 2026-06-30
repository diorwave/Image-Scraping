"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";

import { apiGet } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/Spinner";
import type { DashboardStats } from "@/types";

interface StatDef {
  key: keyof DashboardStats;
  label: string;
}

interface Group {
  title: string;
  stats: StatDef[];
}

const GROUPS: Group[] = [
  {
    title: "Discovery",
    stats: [
      { key: "totalFound", label: "Total Found" },
      { key: "openverseCount", label: "Openverse" },
      { key: "serpApiCount", label: "SerpApi" },
    ],
  },
  {
    title: "Review",
    stats: [
      { key: "manuallyApproved", label: "Manually Approved" },
      { key: "rejected", label: "Rejected" },
    ],
  },
  {
    title: "Detection",
    stats: [
      { key: "detectionReady", label: "Detection Ready" },
      { key: "detectionFailed", label: "Detection Failed" },
      { key: "bboxApproved", label: "Box Approved" },
      { key: "bboxRejected", label: "Box Rejected" },
    ],
  },
  {
    title: "AI Validation",
    stats: [
      { key: "aiAccepted", label: "AI Accepted" },
      { key: "aiRejected", label: "AI Rejected" },
    ],
  },
  {
    title: "Final & Export",
    stats: [
      { key: "finalApproved", label: "Final Approved" },
      { key: "processed", label: "Processed" },
      { key: "exportReady", label: "Export Ready" },
    ],
  },
];

export default function DashboardPage() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<DashboardStats>("/api/stats");
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of the road-sign collection pipeline.
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          {loading ? (
            <Spinner className="mr-2" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !stats ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Spinner /> Loading stats…
        </div>
      ) : stats ? (
        <div className="space-y-8">
          {GROUPS.map((group) => (
            <section key={group.title} className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {group.title}
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {group.stats.map((s) => (
                  <Card key={s.key}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {s.label}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div
                        className={cn(
                          "text-3xl font-bold tabular-nums",
                          (s.key === "rejected" ||
                            s.key === "detectionFailed" ||
                            s.key === "bboxRejected" ||
                            s.key === "aiRejected") &&
                            stats[s.key] > 0 &&
                            "text-red-600"
                        )}
                      >
                        {stats[s.key]}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
