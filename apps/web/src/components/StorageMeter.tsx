import { cn } from "@monorise-team/ui";
import { formatBytes, formatUsagePercent, usagePercent, type OrganizationUsage } from "@/lib/storage-usage";

const STATE_FILL: Record<OrganizationUsage["state"], string> = {
  OK: "bg-accent",
  WARNING: "bg-warning",
  EXCEEDED: "bg-danger",
};

/** Pasek zajętego miejsca firmy; kolor zmienia się przy 80% i 100%, a wartości są też w tekście obok. */
export function StorageMeter({ usage }: { usage: Pick<OrganizationUsage, "state" | "used" | "limit"> }) {
  const { state, used, limit } = usage;
  const percent = usagePercent(used, limit);
  const width = Math.min(100, limit > 0 ? (used / limit) * 100 : 100);
  return (
    <div
      role="meter"
      aria-label="Zajęte miejsce na pliki"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, percent)}
      aria-valuetext={`${formatBytes(used)} z ${formatBytes(limit)} (${formatUsagePercent(used, limit)})`}
      className="h-2 w-full overflow-hidden rounded-full bg-progress-track"
    >
      {used > 0 && (
        <div className={cn("h-full min-w-2 rounded-full", STATE_FILL[state])} style={{ width: `${width}%` }} />
      )}
    </div>
  );
}
