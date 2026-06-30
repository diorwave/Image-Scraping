"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SearchJobDTO } from "@/types";

export function providerLabel(provider: string): string {
  if (provider === "openverse") return "Openverse";
  if (provider === "serpapi") return "SerpApi";
  return provider;
}

export function JobSelector({
  jobs,
  value,
  onChange,
  placeholder = "Select a job",
}: {
  jobs: SearchJobDTO[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <SelectTrigger className="w-[320px]">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {jobs.map((job) => (
          <SelectItem key={job.id} value={job.id}>
            {job.query} · {job.country} · {job.totalFound} found
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default JobSelector;
