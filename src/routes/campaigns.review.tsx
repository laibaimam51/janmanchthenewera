import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useRoles } from "@/hooks/use-role";
import { can } from "@/lib/acl";
import { PageShell } from "@/components/janmanch/page-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/campaigns/review")({
  head: () => ({ meta: [{ title: "Campaign reviews — janmanch" },
      { name: "description", content: "Review janmanch campaign requests and their supporting documents." },
      { property: "og:title", content: "Campaign reviews \u2014 janmanch" },
      { property: "og:description", content: "Review janmanch campaign requests and their supporting documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: CampaignReview,
});

type Campaign = {
  id: string;
  title: string;
  summary: string;
  ministry_type: string;
  target_amount: number;
  status: string;
  created_by: string;
  pm_approved_at: string | null;
  pm_approved_by: string | null;
  rejection_reason: string | null;
  purpose_doc_url: string | null;
  purpose_doc_name: string | null;
  chapters: { name: string } | null;
};

const COLUMNS =
  "id,title,summary,ministry_type,target_amount,status,created_by,pm_approved_at,pm_approved_by,rejection_reason,purpose_doc_url,purpose_doc_name,chapters(name)";

function CampaignReview() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { user, loading } = useSession();
  const { roles, isLoading: rolesLoading } = useRoles();
  const canReview = can(roles, "campaign.approvePM") || can(roles, "campaign.approveCouncil");
  const canCreate = roles.includes("local_pm") || roles.includes("ministry_head");

  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [loading, user, nav]);

  const pending = useQuery({
    queryKey: ["campaign-reviews"],
    enabled: !!user && canReview,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns").select(COLUMNS)
        .eq("status", "pending_review").order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as Campaign[];
    },
  });

  const stages = useQuery({
    queryKey: ["campaign-reviews", "stages"],
    enabled: !!user && canReview,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("pending_campaign_stages");
      if (error) throw error;
      return new Map((data ?? []).map((s) => [s.id, s.pm_stage_done]));
    },
  });

  const mine = useQuery({
    queryKey: ["my-campaigns", user?.id],
    enabled: !!user && canCreate,
    queryFn: async () => {
      const { data, error } = await supabase.from("campaigns").select(COLUMNS)
        .eq("created_by", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Campaign[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["campaign-reviews"] });
    qc.invalidateQueries({ queryKey: ["my-campaigns"] });
  };

  const review = useMutation({
    mutationFn: async (input: { id: string; approve: boolean; reason?: string }) => {
      const { data, error } = await supabase.rpc("review_campaign", {
        _campaign: input.id,
        _approve: input.approve,
        _reason: input.reason,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (status) => {
      toast.success(
        status === "approved" ? "Campaign approved"
          : status === "rejected" ? "Campaign rejected"
          : "Approved. Sent to City Council.",
      );
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resubmit = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("campaigns").update({ status: "pending_review" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Campaign sent for review"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (loading || rolesLoading) {
    return <PageShell title="Campaign reviews"><div className="py-12 text-sm text-muted-foreground">Loading…</div></PageShell>;
  }

  if (!canReview && !canCreate) {
    return (
      <PageShell title="Campaign reviews">
        <p className="py-12 text-center text-sm text-muted-foreground">
          Only Local PMs, Ministry Heads, City Council and Super Admins can open this page.
        </p>
      </PageShell>
    );
  }

  return (
    <PageShell title="Campaign reviews">
      {canReview && (
        <section>
          <h1 className="text-lg font-bold">Waiting for review</h1>
          <div className="mt-3 space-y-3">
            {pending.isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            {pending.isError && <p className="text-sm text-destructive">{pending.error.message}</p>}
            {pending.data?.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No campaigns are waiting.
              </p>
            )}
            {pending.data?.map((c) => (
              <ReviewCard
                key={c.id}
                campaign={c}
                isOwn={c.created_by === user?.id}
                pmStageDone={stages.data?.get(c.id) ?? !!c.pm_approved_at}
                canPM={can(roles, "campaign.approvePM")}
                canCouncil={can(roles, "campaign.approveCouncil")}
                approvedByMe={c.pm_approved_by === user?.id}
                busy={review.isPending}
                onReview={(approve, reason) => review.mutate({ id: c.id, approve, reason })}
              />
            ))}
          </div>
        </section>
      )}

      {canCreate && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">My campaigns</h2>
          <div className="mt-3 space-y-3">
            {mine.isError && <p className="text-sm text-destructive">{mine.error.message}</p>}
            {mine.data?.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                You have not created a campaign yet.
              </p>
            )}
            {mine.data?.map((c) => (
              <div key={c.id} className="rounded-2xl border border-border bg-surface p-4">
                <CampaignSummary campaign={c} />
                {c.status === "rejected" && (
                  <>
                    <p className="mt-2 text-xs text-destructive">Reason: {c.rejection_reason}</p>
                    <Button size="sm" variant="outline" className="mt-3" disabled={resubmit.isPending} onClick={() => resubmit.mutate(c.id)}>
                      Submit again
                    </Button>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </PageShell>
  );
}

function CampaignSummary({ campaign: c }: { campaign: Campaign }) {
  const openDocument = async () => {
    const { data, error } = await supabase.storage.from("campaign-docs").createSignedUrl(c.purpose_doc_url!, 60);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank", "noopener");
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm font-semibold">{c.title}</div>
        <Badge variant="outline" className="shrink-0 text-[10px]">{c.status.replace("_", " ")}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{c.summary}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {c.chapters?.name} · {MINISTRY_LABELS[c.ministry_type as MinistryType]} · ₹{Number(c.target_amount).toLocaleString("en-IN")}
      </p>
      {c.purpose_doc_url && (
        <button type="button" onClick={openDocument} className="mt-1 text-xs font-medium text-primary hover:underline">
          View document{c.purpose_doc_name ? `: ${c.purpose_doc_name}` : ""}
        </button>
      )}
    </>
  );
}

function ReviewCard({
  campaign, isOwn, pmStageDone, canPM, canCouncil, approvedByMe, busy, onReview,
}: {
  campaign: Campaign;
  isOwn: boolean;
  pmStageDone: boolean;
  canPM: boolean;
  canCouncil: boolean;
  approvedByMe: boolean;
  busy: boolean;
  onReview: (approve: boolean, reason?: string) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const myTurn = pmStageDone ? canCouncil && !approvedByMe : canPM;

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <CampaignSummary campaign={campaign} />
      <p className="mt-2 text-[11px] font-medium">
        {campaign.pm_approved_at
          ? "PM approved. Waiting for City Council."
          : pmStageDone
            ? "Created by the Local PM. Waiting for City Council."
            : "Waiting for the Local PM."}
      </p>
      {isOwn ? (
        <p className="mt-3 text-xs text-muted-foreground">You created this campaign, so someone else must review it.</p>
      ) : !myTurn ? null : rejecting ? (
        <div className="mt-3 space-y-2">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="Why is this being rejected?" />
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>Cancel</Button>
            <Button size="sm" variant="destructive" disabled={busy || !reason.trim()} onClick={() => onReview(false, reason)}>
              Confirm rejection
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <Button size="sm" disabled={busy} onClick={() => onReview(true)}>Approve</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting(true)}>Reject</Button>
        </div>
      )}
    </div>
  );
}
