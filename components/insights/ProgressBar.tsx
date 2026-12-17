"use client";

import type { PackLevel, PackProgress } from "@/lib/insights/domain/packs";
import { useTr } from "./i18n";

const BAR: Record<PackLevel, string> = {
  normal: "bg-in-accent",
  warning: "bg-in-warn",
  urgent: "bg-in-urgent",
  completed: "bg-in-done",
};

export function ProgressBar({
  progress,
  size = "md",
  label,
}: {
  progress: Pick<PackProgress, "completed" | "total" | "ratio" | "level">;
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const tr = useTr();
  const h = { sm: "h-1.5", md: "h-2", lg: "h-3" }[size];
  return (
    <div
      role="progressbar"
      aria-label={tr(label ?? "Progression du pack")}
      aria-valuemin={0}
      aria-valuemax={progress.total}
      aria-valuenow={progress.completed}
      aria-valuetext={tr(`${progress.completed} séances effectuées sur ${progress.total}`)}
      className={`w-full overflow-hidden rounded-full bg-in-subtle ring-1 ring-in-border ring-inset ${h}`}
    >
      <div
        className={`in-progress-fill h-full rounded-full ${BAR[progress.level]}`}
        style={{ width: `${Math.round(progress.ratio * 100)}%` }}
      />
    </div>
  );
}
