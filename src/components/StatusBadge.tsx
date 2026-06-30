import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STATUS_LABELS, STATUS_TONE, type BadgeTone } from "@/lib/status";
import type { ImageStatus } from "@/types";

const TONE_CLASSES: Record<BadgeTone, string> = {
  default: "bg-slate-100 text-slate-700 border-slate-200",
  success: "bg-green-100 text-green-700 border-green-200",
  warning: "bg-amber-100 text-amber-700 border-amber-200",
  danger: "bg-red-100 text-red-700 border-red-200",
  info: "bg-blue-100 text-blue-700 border-blue-200",
};

export function StatusBadge({
  status,
  className,
}: {
  status: ImageStatus;
  className?: string;
}) {
  const tone = STATUS_TONE[status] ?? "default";
  return (
    <Badge
      variant="outline"
      className={cn(TONE_CLASSES[tone], "border", className)}
    >
      {STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

export default StatusBadge;
