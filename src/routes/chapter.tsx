import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { PageShell } from "@/components/janmanch/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "@/components/ui/select";

export const Route = createFileRoute("/chapter")({
  head: () => ({ meta: [{ title: "Chapter — janmanch" }, { name: "description", content: "Chapter overview: ministries, health, announcements." },
      { property: "og:title", content: "Chapter \u2014 janmanch" },
      { property: "og:description", content: "Chapter overview: ministries, health, announcements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: ChapterPage,
});

function ChapterPage() {
  const { profile } = useProfile();
  const chapters = useQuery({
    queryKey: ["all-chapters"],
    queryFn: async () => (await supabase.from("chapters").select("*").order("name")).data ?? [],
  });
  const [selected, setSelected] = useState<string | undefined>();
  const currentId = selected ?? profile?.chapter_id ?? chapters.data?.[0]?.id;
  const chapter = chapters.data?.find((c: any) => c.id === currentId);

  const ministries = useQuery({
    queryKey: ["ministries", currentId],
    enabled: !!currentId,
    queryFn: async () => {
      const { data } = await supabase.from("ministries").select("*").eq("chapter_id", currentId!);
      return data ?? [];
    },
  });

  if (!chapters.data) return <PageShell title="Chapter"><Skeleton className="h-48 rounded-2xl" /></PageShell>;

  return (
    <PageShell title="Chapter">
      <div className="mb-4">
        <Select value={currentId} onValueChange={setSelected}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {chapters.data.map((c: any) => (
              <SelectItem key={c.id} value={c.id}>{c.name} — {c.area_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {chapter && (
        <div className="rounded-3xl border border-border p-5 text-white shadow-sm"
          style={{ background: `linear-gradient(135deg, ${chapter.accent_color}, ${chapter.accent_color}cc)` }}>
          <div className="text-[11px] font-semibold uppercase tracking-widest opacity-80">{chapter.area_name}</div>
          <h1 className="mt-1 text-2xl font-bold">{chapter.name}</h1>
          <div className="mt-3 flex items-center gap-3">
            <div className="rounded-xl bg-white/15 px-3 py-1.5">
              <div className="text-[10px] uppercase opacity-80">Civic score</div>
              <div className="text-lg font-bold">{Number(chapter.civic_score).toFixed(1)}</div>
            </div>
          </div>
        </div>
      )}

      <h2 className="mt-6 mb-3 text-sm font-semibold">Ministries</h2>
      {ministries.isLoading ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {(ministries.data ?? []).map((m: any) => {
            const c = MINISTRY_COLORS[m.type as MinistryType];
            return (
              <div key={m.id} className="rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
                  <span className="text-sm font-semibold">{MINISTRY_LABELS[m.type as MinistryType]}</span>
                </div>
                <div className="mt-2 text-[11px] text-muted-foreground">
                  {m.open_issues_count} open · {m.head_user_id ? "Head assigned" : "No head yet"}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
