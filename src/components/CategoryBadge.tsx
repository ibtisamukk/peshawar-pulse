"use client";

import {
  AlertTriangle,
  Car,
  Droplets,
  LightbulbOff,
  Trash2,
  Zap,
  Wrench,
} from "lucide-react";
import { CATEGORY_MAP } from "@/lib/peshawar-data";
import type { CategoryId } from "@/lib/types";

export function CategoryIcon({
  category,
  className = "h-3.5 w-3.5",
}: {
  category: CategoryId;
  className?: string;
}) {
  switch (category) {
    case "road_damage":
      return <AlertTriangle className={className} />;
    case "garbage":
      return <Trash2 className={className} />;
    case "streetlight":
      return <LightbulbOff className={className} />;
    case "water":
      return <Droplets className={className} />;
    case "traffic":
      return <Car className={className} />;
    case "power":
      return <Zap className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

export function CategoryBadge({
  category,
  compact = false,
}: {
  category: CategoryId;
  compact?: boolean;
}) {
  const meta = CATEGORY_MAP[category] ?? CATEGORY_MAP.other;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      <CategoryIcon category={category} className="h-3 w-3 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}
