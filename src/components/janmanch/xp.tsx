import { tierInfo, TIERS, type UserTier } from "@/lib/janmanch";
import { cn } from "@/lib/utils";

const tierClass: Record<UserTier, string> = {
  saathi: "tier-saathi",
  prahari: "tier-prahari",
  sevak: "tier-sevak",
  nagrik_ratna: "tier-nagrik_ratna",
  jan_neta: "tier-jan_neta",
};

export function TierBadge({ tier, size = "sm" }: { tier: UserTier; size?: "sm" | "md" }) {
  const label = TIERS.find((t) => t.key === tier)?.label ?? tier;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-semibold text-white shadow-sm",
        tierClass[tier],
        size === "sm" ? "px-2.5 py-0.5 text-[10px]" : "px-3 py-1 text-xs",
      )}
    >
      {label}
    </span>
  );
}

export function XpBar({ xp }: { xp?: number | null }) {
  const safeXp = Number.isFinite(Number(xp)) ? Number(xp) : 0;
  const { current, next, pct } = tierInfo(safeXp);
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TierBadge tier={current.key} size="md" />
          <span className="text-sm font-medium">{safeXp.toLocaleString()} XP</span>
        </div>
        {next && (
          <span className="text-[11px] text-muted-foreground">
            {Math.max(0, next.min - safeXp).toLocaleString()} to {next.label}
          </span>
        )}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full transition-[width]", tierClass[current.key])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
