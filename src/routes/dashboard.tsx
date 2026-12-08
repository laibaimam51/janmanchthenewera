import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { PageShell } from "@/components/janmanch/page-shell";
import { XpBar } from "@/components/janmanch/xp";
import { EmptyState } from "@/components/janmanch/empty-state";
import { TimelinePostCard } from "@/components/janmanch/timeline-post-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, MapPin, Sparkles, AlertCircle, Trophy } from "lucide-react";
import { useEffect } from "react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — janmanch" },
      { name: "description", content: "Your janmanch chapter activity, civic issues and earned points." },
      { property: "og:title", content: "Dashboard \u2014 janmanch" },
      { property: "og:description", content: "Your janmanch chapter activity, civic issues and earned points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: Dashboard,
});

function Dashboard() {
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const { profile, isLoading: pl } = useProfile();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  const chapter = useQuery({
    queryKey: ["chapter", profile?.chapter_id],
    enabled: !!profile?.chapter_id,
    queryFn: async () => {
      const { data } = await supabase.from("chapters").select("*").eq("id", profile!.chapter_id!).single();
      return data;
    },
  });

  const recent = useQuery({
    queryKey: ["dashboard-posts", profile?.chapter_id],
    enabled: !!profile?.chapter_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("timeline_posts")
        .select("*")
        .eq("chapter_id", profile!.chapter_id!)
        .order("created_at", { ascending: false })
        .limit(3);
      return data ?? [];
    },
  });

  const openIssues = useQuery({
    queryKey: ["open-count", profile?.chapter_id],
    enabled: !!profile?.chapter_id,
    queryFn: async () => {
      const { count } = await supabase
        .from("issues")
        .select("id", { count: "exact", head: true })
        .eq("chapter_id", profile!.chapter_id!)
        .neq("status", "resolved");
      return count ?? 0;
    },
  });

  if (loading || pl) {
    return (
      <PageShell title="Loading">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="mt-4 h-40 rounded-2xl" />
      </PageShell>
    );
  }

  if (!profile?.chapter_id) {
    return (
      <PageShell title="Dashboard">
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="Pick your chapter"
          description="Join a local chapter to see your feed."
          action={<Button asChild><Link to="/auth">Choose chapter</Link></Button>}
        />
      </PageShell>
    );
  }

  const firstName = (profile.name?.trim() || user?.email?.split("@")[0] || "Neighbour").split(/\s+/)[0];

  return (
    <PageShell title={chapter.data?.name ?? "Dashboard"}>
      <div className="mb-1 flex items-baseline justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Namaste</div>
          <h1 className="text-2xl font-bold tracking-tight">{firstName} 👋</h1>
        </div>
        <Link to="/rewards" className="text-xs text-primary hover:underline">
          <Sparkles className="mr-1 inline h-3.5 w-3.5" /> Rewards
        </Link>
      </div>

      <div className="mt-3">
        <XpBar xp={profile.xp_points ?? 0} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <StatTile
          icon={<AlertCircle className="h-4 w-4" />}
          label="Open in chapter"
          value={openIssues.data ?? "—"}
          to="/issues"
          tint="#BA7517"
        />
        <StatTile
          icon={<Trophy className="h-4 w-4" />}
          label="Chapter score"
          value={chapter.data?.civic_score != null ? Number(chapter.data.civic_score).toFixed(1) : "—"}
          to="/leaderboard"
          tint="#1D9E75"
        />
      </div>

      <div className="mt-5">
        <Button asChild size="lg" className="w-full rounded-2xl">
          <Link to="/issues/new"><Plus className="mr-1 h-5 w-5" /> Raise an issue</Link>
        </Button>
      </div>

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Latest in {chapter.data?.name}</h2>
          <Link to="/timeline" className="text-xs text-primary hover:underline">See all</Link>
        </div>
        {recent.isLoading ? (
          <>
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="mt-2 h-28 rounded-2xl" />
          </>
        ) : (recent.data ?? []).length === 0 ? (
          <EmptyState title="No posts yet" description="Be the first to raise an issue." />
        ) : (
          <div className="space-y-3">
            {recent.data!.map((p) => <TimelinePostCard key={p.id} post={p as any} />)}
          </div>
        )}
      </section>
    </PageShell>
  );
}

function StatTile({ icon, label, value, to, tint }: any) {
  return (
    <Link to={to} className="rounded-2xl border border-border bg-surface p-4 transition hover:border-primary/40">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="grid h-6 w-6 place-items-center rounded-md text-white" style={{ background: tint }}>{icon}</span>
        {label}
      </div>
      <div className="mt-2 text-2xl font-bold">{value}</div>
    </Link>
  );
}
