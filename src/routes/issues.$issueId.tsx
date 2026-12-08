import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/janmanch/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { useSession } from "@/hooks/use-session";
import { ISSUE_PUBLIC_COLUMNS, MINISTRY_COLORS, MINISTRY_LABELS, STATUS_COLORS, STATUS_LABELS, type MinistryType } from "@/lib/janmanch";
import { ArrowLeft, CheckCircle2, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/issues/$issueId")({
  head: () => ({ meta: [{ title: "Issue — janmanch" },
      { name: "description", content: "View a janmanch civic issue, its progress and resolution." },
      { property: "og:title", content: "Issue \u2014 janmanch" },
      { property: "og:description", content: "View a janmanch civic issue, its progress and resolution." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: IssueDetail,
});

function IssueDetail() {
  const { issueId } = Route.useParams();
  const { user } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["issue", issueId],
    queryFn: async () => {
      const { data, error } = await supabase.from("issues").select(ISSUE_PUBLIC_COLUMNS).eq("id", issueId).single();
      if (error) throw error;
      const { data: raiser } = await supabase.from("profiles").select("name").eq("id", data.raised_by).maybeSingle();
      return { ...data, raiser_name: raiser?.name ?? "Citizen" } as any;
    },
  });

  const { data: exactLocation } = useQuery({
    queryKey: ["issue-coordinates", issueId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_issue_coordinates", { _issue: issueId });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  async function markResolved() {
    if (!user) return toast.error("Sign in first");
    const { error } = await supabase.from("issues").update({ status: "resolved" }).eq("id", issueId);
    if (error) return toast.error(error.message);
    toast.success("Marked resolved");
    qc.invalidateQueries({ queryKey: ["issue", issueId] });
  }

  if (isLoading) {
    return (
      <PageShell title="Issue">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="mt-4 h-24 rounded-2xl" />
      </PageShell>
    );
  }
  if (!data) return <PageShell title="Not found"><p>Issue not found.</p></PageShell>;

  const dot = MINISTRY_COLORS[data.ministry_type as MinistryType];
  const canResolve = user && (user.id === data.raised_by);

  return (
    <PageShell title="Issue">
      <button onClick={() => nav({ to: "/issues" })} className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      <article className="rounded-2xl border border-border bg-surface shadow-sm">
        {data.photo_url && <img src={data.photo_url} alt="" className="aspect-video w-full rounded-t-2xl object-cover" />}
        <div className="p-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: dot }} />
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {MINISTRY_LABELS[data.ministry_type as MinistryType]}
            </span>
            <span
              className="ml-auto rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ background: STATUS_COLORS[data.status] }}
            >
              {STATUS_LABELS[data.status]}
            </span>
          </div>
          <h1 className="mt-2 text-lg font-bold leading-snug">{data.title}</h1>
          {data.description && <p className="mt-2 text-sm text-muted-foreground">{data.description}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Raised by <span className="font-medium text-foreground">{data.raiser_name}</span></span>
            <span>{formatDistanceToNow(new Date(data.created_at), { addSuffix: true })}</span>
            {data.location_text && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {data.location_text}
              </span>
            )}
            {exactLocation && (
              <a
                href={`https://www.google.com/maps?q=${Number(exactLocation.lat)},${Number(exactLocation.lng)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                Exact location (not public)
              </a>
            )}
          </div>

          {data.status !== "resolved" && canResolve && (
            <Button onClick={markResolved} className="mt-4 w-full" size="lg">
              <CheckCircle2 className="mr-1 h-4 w-4" /> Mark as resolved
            </Button>
          )}
          {data.status === "resolved" && (
            <div className="mt-4 rounded-xl bg-success/10 p-3 text-xs text-success">
              ✓ Resolved{data.resolved_at ? ` ${formatDistanceToNow(new Date(data.resolved_at), { addSuffix: true })}` : ""}
            </div>
          )}
        </div>
      </article>

      <section className="mt-4 rounded-2xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">Status timeline</h2>
        <ol className="mt-3 space-y-3 text-xs">
          <TimelineStep label="Raised" done ts={data.created_at} />
          <TimelineStep label="Assigned" done={["assigned","in_progress","resolved"].includes(data.status)} />
          <TimelineStep label="In progress" done={["in_progress","resolved"].includes(data.status)} />
          <TimelineStep label="Resolved" done={data.status === "resolved"} ts={data.resolved_at} />
        </ol>
      </section>

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        <Link to="/issues" className="hover:text-foreground">View all issues →</Link>
      </p>
    </PageShell>
  );
}

function TimelineStep({ label, done, ts }: { label: string; done: boolean; ts?: string | null }) {
  return (
    <li className="flex items-center gap-3">
      <span className={`h-3 w-3 rounded-full ${done ? "bg-primary" : "bg-muted"}`} />
      <span className={done ? "font-medium" : "text-muted-foreground"}>{label}</span>
      {ts && <span className="ml-auto text-muted-foreground">{formatDistanceToNow(new Date(ts), { addSuffix: true })}</span>}
    </li>
  );
}
