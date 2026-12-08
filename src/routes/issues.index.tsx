import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageShell } from "@/components/janmanch/page-shell";
import { IssueCard, type IssueRow } from "@/components/janmanch/issue-card";
import { EmptyState } from "@/components/janmanch/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Plus, AlertCircle } from "lucide-react";
import { STATUS_LABELS, ISSUE_PUBLIC_COLUMNS } from "@/lib/janmanch";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/issues/")({
  head: () => ({ meta: [{ title: "Issues — janmanch" }, { name: "description", content: "Civic issues raised by residents." },
      { property: "og:title", content: "Issues \u2014 janmanch" },
      { property: "og:description", content: "Civic issues raised by residents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: IssuesList,
});

const TABS = ["all", "open", "in_progress", "resolved"] as const;

function IssuesList() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["issues", tab],
    queryFn: async () => {
      let q = supabase.from("issues").select(ISSUE_PUBLIC_COLUMNS).limit(100);
      if (tab !== "all") q = q.eq("status", tab);
      const { data, error } = await q;
      if (error) throw error;
      const order = { high: 0, medium: 1, low: 2 } as const;
      return ((data ?? []) as IssueRow[]).sort((a, b) => {
        const pa = order[(a.priority ?? "medium") as keyof typeof order];
        const pb = order[(b.priority ?? "medium") as keyof typeof order];
        if (pa !== pb) return pa - pb;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    },
  });

  return (
    <PageShell title="Issues">
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-none rounded-full border px-3 py-1.5 text-xs font-medium transition",
              tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:border-primary/40",
            )}
          >
            {t === "all" ? "All" : STATUS_LABELS[t]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[0,1,2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5" />}
          title="No issues raised yet"
          description="Be the first to report something in your neighbourhood."
          action={<Button asChild><Link to="/issues/new">Raise an issue</Link></Button>}
        />
      ) : (
        <div className="space-y-3">
          {data!.map((i) => <IssueCard key={i.id} issue={i} />)}
        </div>
      )}

      <Link
        to="/issues/new"
        className="fixed bottom-20 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105"
        aria-label="Raise issue"
      >
        <Plus className="h-6 w-6" />
      </Link>
    </PageShell>
  );
}
