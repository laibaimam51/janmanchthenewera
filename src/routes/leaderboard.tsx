import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/janmanch/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { TierBadge } from "@/components/janmanch/xp";
import { EmptyState } from "@/components/janmanch/empty-state";
import { cn } from "@/lib/utils";
import { Trophy } from "lucide-react";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard — janmanch" }, { name: "description", content: "Chapter and citizen leaderboards across Indian neighbourhoods." },
      { property: "og:title", content: "Leaderboard \u2014 janmanch" },
      { property: "og:description", content: "Chapter and citizen leaderboards across Indian neighbourhoods." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const [tab, setTab] = useState<"chapters" | "citizens">("chapters");
  return (
    <PageShell title="Leaderboard">
      <LeaderboardTicker />
      <div className="mb-4 grid grid-cols-2 rounded-full border border-border bg-surface p-1">
        {(["chapters","citizens"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition",
              tab === t ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground",
            )}
          >{t}</button>
        ))}
      </div>
      {tab === "chapters" ? <ChaptersBoard /> : <CitizensBoard />}
    </PageShell>
  );
}

function LeaderboardTicker() {
  const { data } = useQuery({
    queryKey: ["ticker"],
    queryFn: async () => {
      const [{ data: top }, { count: resolved }] = await Promise.all([
        supabase.from("chapters").select("name,civic_score").order("civic_score", { ascending: false }).limit(3),
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("status", "resolved"),
      ]);
      return { top: top ?? [], resolved: resolved ?? 0 };
    },
    refetchInterval: 30000,
  });
  const msgs = [
    data?.top[0] && `${data.top[0].name} is leading with civic score ${Number(data.top[0].civic_score).toFixed(1)}`,
    data?.top[1] && `${data.top[1].name} climbing fast`,
    data && `${data.resolved} problems solved nationwide`,
    data?.top[2] && `${data.top[2].name} enters the top 3`,
  ].filter(Boolean) as string[];
  return (
    <div className="mb-3 overflow-hidden rounded-full border border-primary/30 bg-primary/5">
      <div className="ticker-slide whitespace-nowrap py-1.5 text-xs font-semibold text-primary">
        {msgs.length ? msgs.map((m, i) => <span key={i} className="mx-6">🏆 {m}</span>) : <span className="mx-6">Loading live rankings…</span>}
      </div>
    </div>
  );
}

function ChaptersBoard() {
  const { data, isLoading } = useQuery({
    queryKey: ["lb-chapters"],
    queryFn: async () => {
      const { data } = await supabase.from("chapters").select("*").order("civic_score", { ascending: false });
      return data ?? [];
    },
  });
  if (isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  const max = Math.max(...(data ?? []).map((c: any) => Number(c.civic_score ?? 0)), 100);
  return (
    <ol className="space-y-2">
      {data!.map((c: any, i: number) => {
        const score = Number(c.civic_score ?? 0);
        return (
        <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
          <span className={cn(
            "grid h-9 w-9 flex-none place-items-center rounded-full text-sm font-bold",
            i === 0 ? "bg-warning text-warning-foreground" :
            i === 1 ? "bg-muted text-foreground" :
            i === 2 ? "bg-saffron/30 text-foreground" : "bg-muted text-muted-foreground",
          )}>{i+1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <div className="truncate text-sm font-semibold">{c.name}</div>
              <div className="text-sm font-bold" style={{ color: c.accent_color }}>{score.toFixed(1)}</div>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full" style={{ width: `${(score/max)*100}%`, background: c.accent_color }} />
            </div>
            <div className="mt-2 flex gap-1">
              {[0,1,2,3,4,5].map((k) => (
                <span key={k} className="h-1.5 flex-1 rounded-full bg-muted" style={{ background: k <= i ? c.accent_color + "88" : undefined }} />
              ))}
            </div>
          </div>
        </li>
        );
      })}
    </ol>
  );
}

function CitizensBoard() {
  const { data, isLoading } = useQuery({
    queryKey: ["lb-citizens"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles")
        .select("id,name,xp_points,tier,avatar_url,chapter_id")
        .order("xp_points", { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });
  if (isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  if (!data?.length) return <EmptyState icon={<Trophy className="h-5 w-5" />} title="No citizens yet" description="Sign up and start earning XP." />;
  return (
    <ol className="space-y-2">
      {data.map((p: any, i: number) => (
        <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <span className="w-6 text-center text-sm font-bold text-muted-foreground">{i+1}</span>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {p.name?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{p.name ?? "Citizen"}</div>
            <div className="mt-0.5"><TierBadge tier={p.tier ?? "saathi"} /></div>
          </div>
          <div className="text-right text-sm font-bold">{Number(p.xp_points ?? 0).toLocaleString()}<span className="ml-1 text-[10px] font-normal text-muted-foreground">XP</span></div>
        </li>
      ))}
    </ol>
  );
}
