"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface BBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function BBoxOverlay({
  src,
  naturalWidth,
  naturalHeight,
  bbox,
  className,
}: {
  src: string;
  naturalWidth: number | null;
  naturalHeight: number | null;
  bbox: BBox | null;
  className?: string;
}) {
  // Fall back to dimensions read from the loaded image if not provided.
  const [loadedDims, setLoadedDims] = React.useState<{
    w: number;
    h: number;
  } | null>(null);

  const w = naturalWidth ?? loadedDims?.w ?? null;
  const h = naturalHeight ?? loadedDims?.h ?? null;

  const showBox =
    bbox != null &&
    w != null &&
    h != null &&
    w > 0 &&
    h > 0 &&
    bbox.width > 0 &&
    bbox.height > 0;

  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      <img
        src={src}
        alt="preview"
        referrerPolicy="no-referrer"
        className="block h-auto w-full"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (
            (naturalWidth == null || naturalHeight == null) &&
            img.naturalWidth > 0 &&
            img.naturalHeight > 0
          ) {
            setLoadedDims({ w: img.naturalWidth, h: img.naturalHeight });
          }
        }}
      />
      {showBox && (
        <div
          className="pointer-events-none absolute rounded-sm border-2 border-red-500 ring-2 ring-red-500/40"
          style={{
            left: `${(bbox!.x / w!) * 100}%`,
            top: `${(bbox!.y / h!) * 100}%`,
            width: `${(bbox!.width / w!) * 100}%`,
            height: `${(bbox!.height / h!) * 100}%`,
          }}
        />
      )}
    </div>
  );
}

export default BBoxOverlay;
