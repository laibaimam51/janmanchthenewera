import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { PageShell } from "@/components/janmanch/page-shell";
import { XpBar } from "@/components/janmanch/xp";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Award, Flame, HeartHandshake, GraduationCap, Clock, Newspaper } from "lucide-react";

const CATALOG = [
  { key: "first_responder", label: "First Responder", desc: "Raise 5 issues", icon: Award },
  { key: "clean_crusader", label: "Clean Crusader", desc: "Resolve 10 hygiene issues", icon: Flame },
  { key: "flood_the_fund", label: "Flood the Fund", desc: "Donate to 5 campaigns", icon: HeartHandshake },
  { key: "scholars_friend", label: "Scholar's Friend", desc: "Support 2 education drives", icon: GraduationCap },
  { key: "100_hours_club", label: "100 Hours Club", desc: "Log 100 volunteer hours", icon: Clock },
  { key: "street_journalist", label: "Street Journalist", desc: "3 approved reports", icon: Newspaper },
];

export const Route = createFileRoute("/rewards")({
  head: () => ({ meta: [{ title: "Rewards — janmanch" },
      { name: "description", content: "View your janmanch earned badges and civic contribution rewards." },
      { property: "og:title", content: "Rewards \u2014 janmanch" },
      { property: "og:description", content: "View your janmanch earned badges and civic contribution rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: Rewards,
});

function Rewards() {
  const { user, loading } = useSession();
  const nav = useNavigate();
  const { profile, isLoading } = useProfile();

  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [loading, user, nav]);

  const { data: badges } = useQuery({
    queryKey: ["my-badges", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("badges").select("*").eq("user_id", user!.id);
      return data ?? [];
    },
  });

  if (isLoading || !profile) return <PageShell title="Rewards"><Skeleton className="h-32 rounded-2xl" /></PageShell>;

  const earned = new Set((badges ?? []).map((b: any) => b.badge_type));

  return (
    <PageShell title="Rewards">
      <XpBar xp={profile.xp_points ?? 0} />

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold">Badge collection</h2>
        <div className="grid grid-cols-3 gap-3">
          {CATALOG.map((b) => {
            const Icon = b.icon;
            const has = earned.has(b.key);
            return (
              <div key={b.key} className={cn(
                "rounded-2xl border p-3 text-center transition",
                has ? "border-primary bg-primary/5" : "border-border bg-surface opacity-60",
              )}>
                <div className={cn(
                  "mx-auto grid h-10 w-10 place-items-center rounded-xl",
                  has ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="mt-2 text-[11px] font-semibold leading-tight">{b.label}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">{b.desc}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-surface p-4">
        <h2 className="text-sm font-semibold">Seasonal challenge</h2>
        <p className="mt-1 text-xs text-muted-foreground">Monsoon Cleanup — resolve 3 water/environment issues this month</p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/3 bg-success" />
        </div>
        <div className="mt-1 text-[10px] text-muted-foreground">1 of 3 · Rewards +300 XP + Green Warrior badge</div>
      </section>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        <Link to="/dashboard" className="hover:text-foreground">← Back to dashboard</Link>
      </p>
    </PageShell>
  );
}
