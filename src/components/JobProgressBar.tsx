"use client";

import { Progress } from "@/components/ui/progress";

export function JobProgressBar({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{label}</span>
        <span>{clamped}%</span>
      </div>
      <Progress value={clamped} />
    </div>
  );
}

export default JobProgressBar;
