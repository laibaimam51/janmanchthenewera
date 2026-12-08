import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/janmanch/page-shell";
import { TimelinePostCard, type TimelinePost } from "@/components/janmanch/timeline-post-card";
import { EmptyState } from "@/components/janmanch/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/timeline")({
  head: () => ({ meta: [{ title: "Timeline — janmanch" }, { name: "description", content: "Live civic updates from janmanch chapters." },
      { property: "og:title", content: "Timeline \u2014 janmanch" },
      { property: "og:description", content: "Live civic updates from janmanch chapters." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: TimelinePage,
});

const MINISTRIES = Object.keys(MINISTRY_LABELS) as MinistryType[];

function TimelinePage() {
  const [filter, setFilter] = useState<MinistryType | "all">("all");
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["timeline", filter],
    queryFn: async () => {
      let q = supabase.from("timeline_posts").select("*").order("created_at", { ascending: false }).limit(50);
      if (filter !== "all") q = q.eq("ministry_type", filter);
      const { data, error } = await q;
      if (error) throw error;
      // fetch authors
      const authorIds = Array.from(new Set((data ?? []).map((p: any) => p.author_id).filter(Boolean)));
      let authors: Record<string, any> = {};
      if (authorIds.length) {
        const { data: profs } = await supabase.from("profiles").select("id,name,avatar_url").in("id", authorIds);
        (profs ?? []).forEach((p: any) => { authors[p.id] = p; });
      }
      return (data ?? []).map((p: any) => ({ ...p, author: p.author_id ? authors[p.author_id] : null })) as TimelinePost[];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel("timeline-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "timeline_posts" }, () => {
        qc.invalidateQueries({ queryKey: ["timeline"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const filters = useMemo(() => ["all" as const, ...MINISTRIES], []);

  return (
    <PageShell title="Timeline">
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "flex-none rounded-full border px-3 py-1.5 text-xs font-medium transition",
              filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:border-primary/40",
            )}
          >
            {f !== "all" && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: MINISTRY_COLORS[f] }} />}
            {f === "all" ? "All" : MINISTRY_LABELS[f]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0,1,2].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState title="No posts yet" description="Nothing here yet — be the first to raise an issue." />
      ) : (
        <div className="space-y-3">
          {data!.map((p) => <TimelinePostCard key={p.id} post={p} />)}
        </div>
      )}
    </PageShell>
  );
}
