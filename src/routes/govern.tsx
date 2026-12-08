import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { useRoles } from "@/hooks/use-role";
import { can } from "@/lib/acl";
import { TopBar } from "@/components/janmanch/top-bar";
import { BottomNav } from "@/components/janmanch/bottom-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MINISTRY_COLORS, MINISTRY_LABELS, STATUS_LABELS, type MinistryType } from "@/lib/janmanch";
import { toast } from "sonner";
import { ShieldCheck, Settings2 } from "lucide-react";

export const Route = createFileRoute("/govern")({
  head: () => ({ meta: [{ title: "Govern — janmanch" },
      { name: "description", content: "Manage janmanch chapter issues and ministry responsibilities." },
      { property: "og:title", content: "Govern \u2014 janmanch" },
      { property: "og:description", content: "Manage janmanch chapter issues and ministry responsibilities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: GovernPage,
});

const STATUSES = ["open", "assigned", "in_progress", "escalated", "resolved"] as const;

function GovernPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, loading } = useSession();
  const { profile } = useProfile();
  const { roles, isLoading: rolesLoading, isPending: rolesPending } = useRoles();

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [loading, user, navigate]);

  const allowed = can(roles, "govern.access");

  const issues = useQuery({
    queryKey: ["govern-issues", profile?.chapter_id],
    enabled: !!profile?.chapter_id && allowed,
    queryFn: async () => {
      const { data } = await supabase.from("issues")
        .select("id, title, ministry_type, status, created_at, raised_by")
        .eq("chapter_id", profile!.chapter_id!)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("issues").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["govern-issues"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const reassign = useMutation({
    mutationFn: async ({ id, ministry }: { id: string; ministry: MinistryType }) => {
      const { error } = await supabase.from("issues").update({ ministry_type: ministry }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Reassigned"); qc.invalidateQueries({ queryKey: ["govern-issues"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  if (loading || (!!user && (rolesLoading || rolesPending))) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Govern" />
        <main className="mx-auto max-w-3xl px-4 py-12 text-sm text-muted-foreground">Loading…</main>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Govern" />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-semibold">Local PM only</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in as the chapter's Local PM to moderate issues.</p>
          <Button asChild className="mt-6"><Link to="/auth" search={{ demo: 1, role: "local_pm" } as any}>Sign in</Link></Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar title="Govern chapter" right={
        <Button asChild size="sm" variant="outline"><Link to="/govern/portfolios"><Settings2 className="mr-1.5 h-4 w-4" />Portfolios</Link></Button>
      } />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
        <h1 className="text-lg font-bold">Chapter issues</h1>
        <p className="text-xs text-muted-foreground">Moderate status and reassign ministries.</p>

        <div className="mt-4 space-y-2">
          {issues.isLoading && <div className="text-sm text-muted-foreground">Loading…</div>}
          {issues.data?.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No issues in your chapter yet.
            </div>
          )}
          {issues.data?.map((i: any) => (
            <div key={i.id} className="rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to="/issues/$issueId" params={{ issueId: i.id }} className="text-sm font-semibold hover:underline">{i.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge className="text-[10px]" style={{ background: MINISTRY_COLORS[i.ministry_type as MinistryType], color: "white" }}>
                      {MINISTRY_LABELS[i.ministry_type as MinistryType]}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">{new Date(i.created_at).toLocaleDateString("en-IN")}</span>
                  </div>
                </div>
                <Badge variant="outline" className="text-[10px]">{STATUS_LABELS[i.status] ?? i.status}</Badge>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Select value={i.status} onValueChange={(v) => updateStatus.mutate({ id: i.id, status: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={i.ministry_type} onValueChange={(v) => reassign.mutate({ id: i.id, ministry: v as MinistryType })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(MINISTRY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
