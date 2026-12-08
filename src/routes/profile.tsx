import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { PageShell } from "@/components/janmanch/page-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { XpBar } from "@/components/janmanch/xp";
import { LogOut, ShieldCheck, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profile — janmanch" },
      { name: "description", content: "Your janmanch membership, chapter and civic contribution profile." },
      { property: "og:title", content: "Profile \u2014 janmanch" },
      { property: "og:description", content: "Your janmanch membership, chapter and civic contribution profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, loading } = useSession();
  const nav = useNavigate();
  const { profile, isLoading } = useProfile();

  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [loading, user, nav]);

  const chapter = useQuery({
    queryKey: ["profile-chapter", profile?.chapter_id],
    enabled: !!profile?.chapter_id,
    queryFn: async () => (await supabase.from("chapters").select("name,area_name").eq("id", profile!.chapter_id!).single()).data,
  });

  const qc = useQueryClient();

  async function signOut() {
    await supabase.auth.signOut();
    qc.removeQueries({ queryKey: ["profile"] });
    qc.removeQueries({ queryKey: ["roles"] });
    await qc.invalidateQueries();
    toast.success("Signed out");
    nav({ to: "/" });
  }

  if (isLoading || !profile) return <PageShell title="Profile"><Skeleton className="h-32 rounded-2xl" /></PageShell>;

  const displayName = profile.name?.trim() || user?.email?.split("@")[0] || "Citizen";

  return (
    <PageShell title="Profile">
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
            {displayName[0]?.toUpperCase() ?? "C"}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold">{displayName}</h1>
            <div className="mt-0.5 text-xs text-muted-foreground">{user?.email}</div>
            {chapter.data && (
              <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <MapPin className="h-3 w-3" /> {chapter.data.name}
              </div>
            )}
          </div>
        </div>

        {profile.aadhaar_verified && (
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-[10px] font-semibold text-success">
            <ShieldCheck className="h-3 w-3" /> Aadhaar verified
          </div>
        )}
      </div>

      <div className="mt-4"><XpBar xp={profile.xp_points ?? 0} /></div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/rewards" className="rounded-2xl border border-border bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Rewards</div>
          <div className="mt-1 text-sm font-semibold">Badges & tiers →</div>
        </Link>
        <Link to="/chapter" className="rounded-2xl border border-border bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Chapter</div>
          <div className="mt-1 text-sm font-semibold">Explore ministries →</div>
        </Link>
      </div>

      <Button onClick={signOut} variant="outline" className="mt-6 w-full" size="lg">
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>
    </PageShell>
  );
}
