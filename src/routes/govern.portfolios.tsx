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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/govern/portfolios")({
  head: () => ({ meta: [{ title: "Portfolios — janmanch" },
      { name: "description", content: "Assign janmanch chapter members to ministry portfolios." },
      { property: "og:title", content: "Portfolios \u2014 janmanch" },
      { property: "og:description", content: "Assign janmanch chapter members to ministry portfolios." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: PortfoliosPage,
});

function PortfoliosPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, loading } = useSession();
  const { profile } = useProfile();
  const { roles, isLoading: rolesLoading, isPending: rolesPending } = useRoles();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [loading, user, navigate]);

  const allowed = can(roles, "portfolio.assign");

  const ministries = useQuery({
    queryKey: ["chapter-ministries", profile?.chapter_id],
    enabled: !!profile?.chapter_id && allowed,
    queryFn: async () => {
      const { data } = await supabase.from("ministries").select("id, type").eq("chapter_id", profile!.chapter_id!);
      return data ?? [];
    },
  });

  const candidates = useQuery({
    queryKey: ["ministry-heads", profile?.chapter_id],
    enabled: !!profile?.chapter_id && allowed,
    queryFn: async () => {
      const { data: rows } = await supabase.from("user_roles").select("user_id").eq("role", "ministry_head");
      const ids = (rows ?? []).map((r) => r.user_id);
      if (!ids.length) return [];
      const { data: profiles } = await supabase.from("profiles").select("id, name, chapter_id").in("id", ids).eq("chapter_id", profile!.chapter_id!);
      return profiles ?? [];
    },
  });

  const assignments = useQuery({
    queryKey: ["assignments", profile?.chapter_id],
    enabled: !!profile?.chapter_id && allowed,
    queryFn: async () => {
      const { data } = await (supabase.from as any)("ministry_assignments")
        .select("id, ministry_id, user_id, active")
        .eq("chapter_id", profile!.chapter_id!)
        .eq("active", true);
      return (data ?? []) as { id: string; ministry_id: string; user_id: string; active: boolean }[];
    },
  });

  const assign = useMutation({
    mutationFn: async ({ ministryId, userId }: { ministryId: string; userId: string }) => {
      // deactivate existing active assignments for this ministry
      const { error: deactErr } = await (supabase.from as any)("ministry_assignments")
        .update({ active: false })
        .eq("ministry_id", ministryId)
        .eq("chapter_id", profile!.chapter_id!)
        .eq("active", true);
      if (deactErr) throw deactErr;
      // Upsert so a previous holder can be reassigned.
      const { error } = await (supabase.from as any)("ministry_assignments").upsert(
        { chapter_id: profile!.chapter_id!, ministry_id: ministryId, user_id: userId, active: true },
        { onConflict: "chapter_id,ministry_id,user_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Portfolio assigned"); qc.invalidateQueries({ queryKey: ["assignments"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  if (loading || (!!user && (rolesLoading || rolesPending))) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Portfolios" />
        <main className="mx-auto max-w-3xl px-4 py-12 text-sm text-muted-foreground">Loading…</main>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Portfolios" />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-semibold">Local PM only</h1>
          <Button asChild className="mt-6"><Link to="/auth" search={{ demo: 1, role: "local_pm" } as any}>Sign in</Link></Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar title="Assign portfolios" />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">Ministry portfolios</h1>
            <p className="text-xs text-muted-foreground">Assign a Ministry Head to each ministry in your chapter.</p>
          </div>
          <Button asChild size="sm" variant="ghost"><Link to="/govern">← Govern</Link></Button>
        </div>

        <div className="mt-4 grid gap-3">
          {ministries.data?.map((m) => {
            const current = assignments.data?.find((a) => a.ministry_id === m.id);
            const currentUser = candidates.data?.find((c) => c.id === current?.user_id);
            return (
              <div key={m.id} className="rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="h-8 w-8 rounded-lg" style={{ background: MINISTRY_COLORS[m.type as MinistryType] }} />
                    <div>
                      <div className="text-sm font-semibold">{MINISTRY_LABELS[m.type as MinistryType]}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {currentUser ? `Held by ${currentUser.name}` : "Unassigned"}
                      </div>
                    </div>
                  </div>
                  <Select
                    value={current?.user_id ?? ""}
                    onValueChange={(v) => assign.mutate({ ministryId: m.id, userId: v })}
                  >
                    <SelectTrigger className="h-8 w-[200px] text-xs"><SelectValue placeholder="Assign head…" /></SelectTrigger>
                    <SelectContent>
                      {candidates.data?.length ? candidates.data.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      )) : <div className="px-3 py-2 text-xs text-muted-foreground">No Ministry Heads in chapter yet</div>}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            );
          })}
          {ministries.isSuccess && ministries.data?.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              This chapter has no ministries configured yet.
            </div>
          )}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
