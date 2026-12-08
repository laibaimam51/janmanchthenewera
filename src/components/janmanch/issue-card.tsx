import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { MapPin, Sparkles, Users } from "lucide-react";
import { MINISTRY_COLORS, MINISTRY_LABELS, STATUS_COLORS, STATUS_LABELS, type MinistryType } from "@/lib/janmanch";
import { AUTHORITY_META, authorityForMinistry, type AuthorityKey } from "@/lib/authorities";
import { cn } from "@/lib/utils";

export type IssueRow = {
  id: string;
  title: string;
  description: string | null;
  original_title?: string | null;
  ai_rewritten?: boolean | null;
  photo_url: string | null;
  location_text: string | null;
  ministry_type: MinistryType;
  status: keyof typeof STATUS_LABELS;
  priority?: "high" | "medium" | "low" | null;
  authority_tag?: string | null;
  cluster_id?: string | null;
  created_at: string;
};

const PRIORITY_META: Record<"high" | "medium" | "low", { label: string; ring: string; pill: string }> = {
  high:   { label: "URGENT",  ring: "priority-high-glow",   pill: "bg-red-600 text-white" },
  medium: { label: "72 HRS",  ring: "priority-medium-ring", pill: "bg-amber-500 text-white" },
  low:    { label: "ROUTINE", ring: "priority-low-ring",    pill: "bg-emerald-600 text-white" },
};

export function IssueCard({ issue }: { issue: IssueRow }) {
  const dot = MINISTRY_COLORS[issue.ministry_type];
  const statusColor = STATUS_COLORS[issue.status];
  const priority = (issue.priority ?? "medium") as "high" | "medium" | "low";
  const p = PRIORITY_META[priority];
  const authKey = (issue.authority_tag as AuthorityKey) || authorityForMinistry(issue.ministry_type);
  const auth = AUTHORITY_META[authKey];
  return (
    <Link
      to="/issues/$issueId"
      params={{ issueId: issue.id }}
      className={cn(
        "block rounded-2xl border bg-surface p-4 shadow-sm transition hover:shadow-md",
        p.ring,
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide", p.pill)}>
          {p.label}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
          style={{ background: auth.color }}
        >
          {auth.label}
        </span>
        {issue.cluster_id && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
            <Users className="h-3 w-3" /> Cluster
          </span>
        )}
        <span
          className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
          style={{ background: statusColor }}
        >
          {STATUS_LABELS[issue.status]}
        </span>
      </div>

      <div className="flex gap-3">
        {issue.photo_url ? (
          <img src={issue.photo_url} alt="" className="h-16 w-16 flex-none rounded-lg object-cover" />
        ) : (
          <div
            className="h-16 w-16 flex-none rounded-lg"
            style={{ background: `linear-gradient(135deg, ${dot}22, ${dot}44)` }}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 flex-none rounded-full" style={{ background: dot }} />
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {MINISTRY_LABELS[issue.ministry_type]}
            </span>
            {issue.ai_rewritten && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary">
                <Sparkles className="h-3 w-3" /> AI
              </span>
            )}
          </div>
          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-foreground">{issue.title}</h3>
          {issue.original_title && issue.original_title !== issue.title && (
            <p className="mt-0.5 line-clamp-1 text-[11px] italic text-muted-foreground">
              orig: {issue.original_title}
            </p>
          )}
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
            {issue.location_text && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {issue.location_text}
              </span>
            )}
            <span>·</span>
            <span>{formatDistanceToNow(new Date(issue.created_at), { addSuffix: true })}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
