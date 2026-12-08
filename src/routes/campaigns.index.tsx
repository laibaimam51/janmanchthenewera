import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/hooks/use-role";
import { useDemoLoginEnabled } from "@/hooks/use-demo-login";
import { can } from "@/lib/acl";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { PageShell } from "@/components/janmanch/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/campaigns/")({
  head: () => ({
    meta: [
      { title: "Campaigns — janmanch" },
      { name: "description", content: "Neighbourhood campaigns approved by the Local PM and City Council." },
      { property: "og:title", content: "Campaigns \u2014 janmanch" },
      { property: "og:description", content: "Neighbourhood campaigns approved by the Local PM and City Council." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CampaignsPage,
});

const STATUS_LABELS: Record<string, string> = {
  approved: "Approved",
  active: "Raising funds",
  completed: "Completed",
};
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function CampaignsPage() {
  const { roles } = useRoles();
  const demoEnabled = useDemoLoginEnabled();
  const canCreate = can(roles, "campaign.create");
  const canReview = can(roles, "campaign.approvePM") || can(roles, "campaign.approveCouncil") || canCreate;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["public-campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("id,title,summary,ministry_type,target_amount,raised_amount,deadline,status,chapters(name)")
        .in("status", ["active", "approved", "completed"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const raised = (data ?? []).reduce((sum, c) => sum + Number(c.raised_amount), 0);

  return (
    <PageShell title="Campaigns">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Campaigns</h1>
          <p className="mt-1 text-xs text-muted-foreground">Every campaign here is approved by the Local PM and City Council.</p>
        </div>
        {data && data.length > 0 && (
          <div className="shrink-0 text-right">
            <div className="text-lg font-extrabold text-primary">{rupees(raised)}</div>
            <div className="text-[10px] text-muted-foreground">raised so far</div>
          </div>
        )}
      </div>

      {canReview && (
        <div className="mt-3 flex gap-2">
          {canCreate && <Button asChild size="sm"><Link to="/campaigns/new">New campaign</Link></Button>}
          <Button asChild size="sm" variant="outline"><Link to="/campaigns/review">Reviews and my campaigns</Link></Button>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        {isError && <p className="text-sm text-destructive">{error.message}</p>}
        {data?.length === 0 && (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Approved campaigns will appear here.
          </p>
        )}
        {data?.map((c) => {
          const target = Number(c.target_amount ?? 0);
          const amount = Number(c.raised_amount ?? 0);
          const pct = target > 0 ? Math.min(100, Math.round((amount / target) * 100)) : 0;
          const ministry = c.ministry_type as MinistryType;
          return (
            <article key={c.id} className="overflow-hidden rounded-2xl border border-border bg-surface">
              <div className="h-1.5" style={{ background: MINISTRY_COLORS[ministry] }} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 text-sm font-semibold">{c.title}</h2>
                  <Badge variant="outline" className="shrink-0 text-[10px]">{STATUS_LABELS[c.status] ?? c.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{c.summary}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {c.chapters?.name} · {MINISTRY_LABELS[ministry]}
                  {c.status !== "completed" && c.deadline && ` · Ends ${new Date(c.deadline).toLocaleDateString("en-IN", { dateStyle: "medium" })}`}
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: MINISTRY_COLORS[ministry] }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px]">
                  <span className="font-semibold">{rupees(amount)} of {rupees(target)}</span>
                  <span className="text-muted-foreground">{pct}%</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {demoEnabled && (
        <p className="mt-4 text-center text-[11px] text-muted-foreground">Sample data for this demo. No real money is collected.</p>
      )}
    </PageShell>
  );
}
