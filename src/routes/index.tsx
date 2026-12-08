import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDemoLoginEnabled } from "@/hooks/use-demo-login";
import { isDemoLoginEnabled } from "@/lib/demo-login.functions";
import {
  ArrowRight,
  Sparkles,
  MapPin,
  ShieldCheck,
  Trophy,
  Zap,
  HeartHandshake,
  ScrollText,
  Building2,
  Users2,
  CheckCircle2,
} from "lucide-react";
import heroImg from "@/assets/landing-hero.jpg";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { ROLE_META, type Role } from "@/lib/acl";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "janmanch — Hyperlocal civic action for Indian neighbourhoods" },
      {
        name: "description",
        content:
          "Raise issues, back campaigns, moderate your chapter and earn XP. janmanch turns Indian neighbourhoods into self-governing civic teams.",
      },
      { property: "og:title", content: "janmanch — Your street. Your ministry. Your mandate." },
      {
        property: "og:description",
        content:
          "A hyperlocal governance platform for urban Indian neighbourhoods. Chapters, portfolios, campaigns, public ledgers, XP & badges.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: () => isDemoLoginEnabled(),
  component: Landing,
});

const MINISTRIES: MinistryType[] = [
  "education",
  "water",
  "electricity",
  "health",
  "security",
  "governance",
  "environment",
  "infrastructure",
];

const ROLES_ORDER: Role[] = ["citizen", "local_pm", "ministry_head", "student_reporter", "city_council", "super_admin"];

function Landing() {
  const initialDemoEnabled = Route.useLoaderData();
  const demoEnabled = useDemoLoginEnabled(initialDemoEnabled);
  const stats = useQuery({
    queryKey: ["landing-stats"],
    queryFn: async () => {
      const [chapters, issues, resolved, campaigns] = await Promise.all([
        supabase.from("chapters").select("*", { count: "exact", head: true }),
        supabase.from("issues").select("id", { count: "exact", head: true }),
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("status", "resolved"),
        supabase.from("campaigns").select("raised_amount"),
      ]);
      const raised = (campaigns.data ?? []).reduce((s, r: any) => s + Number(r.raised_amount ?? 0), 0);
      return {
        chapters: chapters.count ?? 0,
        issues: issues.count ?? 0,
        resolved: resolved.count ?? 0,
        raised,
      };
    },
  });

  const recent = useQuery({
    queryKey: ["landing-recent"],
    queryFn: async () => {
      const { data } = await supabase
        .from("timeline_posts")
        .select("id, content, post_type, ministry_type, created_at")
        .order("created_at", { ascending: false })
        .limit(3);
      return data ?? [];
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground font-bold shadow-sm">
              ज
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">janmanch</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                हर मोहल्ला, एक मंच
              </div>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#how" className="hover:text-foreground">
              How it works
            </a>
            <a href="#ministries" className="hover:text-foreground">
              Ministries
            </a>
            <a href="#roles" className="hover:text-foreground">
              Roles
            </a>
            <Link to="/timeline" className="hover:text-foreground">
              Timeline
            </Link>
            <Link to="/campaigns" className="hover:text-foreground">
              Campaigns
            </Link>
            <Link to="/leaderboard" className="hover:text-foreground">
              Leaderboard
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/auth">Sign in</Link>
            </Button>
            {demoEnabled && (
              <Button asChild size="sm" className="rounded-full">
                <Link to="/auth" search={{ demo: 1 } as any}>
                  Try a demo login
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklab,var(--color-primary)_18%,transparent),transparent)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <Badge variant="secondary" className="rounded-full">
              <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Civic tech · India · v1
            </Badge>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
              Your street.
              <br />
              Your ministry.
              <br />
              <span className="bg-gradient-to-r from-primary to-[#D85A30] bg-clip-text text-transparent">
                Your mandate.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground md:text-lg">
              janmanch turns urban Indian neighbourhoods into self-governing chapters — with a Local PM, eight
              ministries, transparent fund ledgers, and XP for showing up.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <Link to="/auth">
                  Join your chapter <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/timeline">Explore public feed</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Aadhaar-verified citizens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ScrollText className="h-3.5 w-3.5 text-primary" /> Public rupee ledger
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-primary" /> 5-tier XP system
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/20 via-transparent to-[#D85A30]/20 blur-2xl" />
            <div className="overflow-hidden rounded-3xl border border-border/60 shadow-2xl">
              <img
                src={heroImg}
                alt="Civic map of an Indian neighbourhood with ministry pins"
                width={1280}
                height={960}
                className="h-auto w-full"
              />
            </div>
            <FloatingCard
              className="absolute -left-4 top-8 md:-left-10"
              tone="water"
              icon={<MapPin className="h-4 w-4" />}
              title="Water · pipe burst"
              sub="Andrews Ganj · in progress"
            />
            <FloatingCard
              className="absolute -right-3 bottom-6 md:-right-8"
              tone="health"
              icon={<HeartHandshake className="h-4 w-4" />}
              title="Health drive funded"
              sub="₹48,200 raised · 214 backers"
            />
            <FloatingCard
              className="absolute right-6 top-4"
              tone="xp"
              icon={<Zap className="h-4 w-4" />}
              title="+50 XP · issue raised"
              sub="You're now Prahari"
            />
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-border/60 bg-surface/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 md:grid-cols-4">
          <Stat label="Active chapters" value={stats.data?.chapters ?? "—"} />
          <Stat label="Issues raised" value={stats.data?.issues ?? "—"} />
          <Stat label="Issues resolved" value={stats.data?.resolved ?? "—"} />
          <Stat label="Rupees raised" value={stats.data ? `₹${stats.data.raised.toLocaleString("en-IN")}` : "—"} />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeader eyebrow="How it works" title="Four steps from complaint to civic score." />
        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {[
            { n: 1, t: "Join a chapter", d: "Aadhaar-verified sign-up locks you to your neighbourhood." },
            { n: 2, t: "Raise an issue", d: "Photo, GPS, ministry — routed to the right desk automatically." },
            { n: 3, t: "Chapter acts", d: "Local PM + Ministry Head triage, assign, resolve, report back." },
            { n: 4, t: "Earn XP & tier up", d: "Saathi → Jan Neta. Your chapter climbs the leaderboard." },
          ].map((s) => (
            <div key={s.n} className="rounded-2xl border border-border bg-surface p-5">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                {s.n}
              </div>
              <div className="mt-3 text-base font-semibold">{s.t}</div>
              <div className="mt-1 text-sm text-muted-foreground">{s.d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Ministries */}
      <section id="ministries" className="border-y border-border/60 bg-surface/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <SectionHeader
            eyebrow="Eight ministries"
            title="Every civic issue has a home."
            subtitle="Each chapter runs on the same eight portfolios, led by a Ministry Head appointed by the Local PM."
          />
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            {MINISTRIES.map((m) => (
              <div
                key={m}
                className="rounded-2xl border border-border bg-background p-4 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="h-8 w-8 rounded-lg" style={{ background: MINISTRY_COLORS[m] }} />
                <div className="mt-3 text-sm font-semibold">{MINISTRY_LABELS[m]}</div>
                <div className="text-[11px] text-muted-foreground">Portfolio · chapter-level</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeader
          eyebrow="Roles & powers"
          title="A team, not a suggestion box."
          subtitle={
            demoEnabled
              ? "Six roles, each with a scoped ACL. Try any of them with a one-click demo login."
              : "Six roles, each with a scoped ACL."
          }
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {ROLES_ORDER.map((r) => (
            <div
              key={r}
              className="group rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <div
                  className="grid h-10 w-10 place-items-center rounded-xl text-white"
                  style={{ background: ROLE_META[r].color }}
                >
                  {r === "super_admin" ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : r === "local_pm" ? (
                    <Building2 className="h-5 w-5" />
                  ) : r === "ministry_head" ? (
                    <ScrollText className="h-5 w-5" />
                  ) : r === "city_council" ? (
                    <Users2 className="h-5 w-5" />
                  ) : r === "student_reporter" ? (
                    <ScrollText className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold">{ROLE_META[r].label}</div>
                  {demoEnabled && <div className="text-[11px] text-muted-foreground">Demo available</div>}
                </div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{ROLE_META[r].blurb}</p>
              {demoEnabled && (
                <Button asChild size="sm" variant="ghost" className="mt-3 h-8 px-2 text-xs">
                  <Link to="/auth" search={{ demo: 1, role: r } as any}>
                    Try as {ROLE_META[r].label} →
                  </Link>
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Recent activity */}
      <section className="border-y border-border/60 bg-surface/40">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="flex items-end justify-between">
            <SectionHeader eyebrow="Live from chapters" title="Recent civic activity" compact />
            <Button asChild variant="ghost" size="sm">
              <Link to="/timeline">Open timeline →</Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-3 md:grid-cols-3">
            {(recent.data ?? []).map((p: any) => (
              <div key={p.id} className="rounded-2xl border border-border bg-background p-4">
                <div className="flex items-center gap-2">
                  {p.ministry_type && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: MINISTRY_COLORS[p.ministry_type as MinistryType] ?? "#888" }}
                    />
                  )}
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {p.post_type.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm">{p.content}</p>
                <div className="mt-3 text-[10px] text-muted-foreground">
                  {new Date(p.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </div>
              </div>
            ))}
            {recent.isSuccess && recent.data?.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
                No activity yet — be the first to raise an issue.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-24">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary via-[#3B8BD4] to-[#D85A30] p-10 text-white shadow-xl md:p-16">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <h2 className="max-w-2xl text-3xl font-bold leading-tight md:text-5xl">
            One chapter is enough to change a street.
          </h2>
          <p className="mt-4 max-w-xl text-white/85">
            Sign up, verify Aadhaar (simulated), and start earning XP for real civic work in your neighbourhood.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary" className="rounded-full">
              <Link to="/auth">Create your account</Link>
            </Button>
            {demoEnabled && (
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="rounded-full text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/auth" search={{ demo: 1 } as any}>
                  Or try a demo login →
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 md:flex-row md:items-center">
          <div>
            <div className="text-sm font-bold">janmanch</div>
            <div className="text-xs text-muted-foreground">Hyperlocal civic action, built in the open.</div>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-muted-foreground">
            <Link to="/timeline" className="hover:text-foreground">
              Timeline
            </Link>
            <Link to="/campaigns" className="hover:text-foreground">
              Campaigns
            </Link>
            <Link to="/leaderboard" className="hover:text-foreground">
              Leaderboard
            </Link>
            <Link to="/chapter" className="hover:text-foreground">
              Chapters
            </Link>
            <Link to="/auth" className="hover:text-foreground">
              Sign in
            </Link>
            <a href="/sitemap.xml" className="hover:text-foreground">
              Sitemap
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-3xl font-extrabold tracking-tight md:text-4xl">{value}</div>
      <div className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  subtitle,
  compact,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "" : "max-w-2xl"}>
      <div className="text-xs font-semibold uppercase tracking-widest text-primary">{eyebrow}</div>
      <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-base text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function FloatingCard({
  className,
  tone,
  icon,
  title,
  sub,
}: {
  className?: string;
  tone: "water" | "health" | "xp";
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  const tint = tone === "water" ? "#1D9E75" : tone === "health" ? "#D85A30" : "#EF9F27";
  return (
    <div
      className={`hidden md:flex items-center gap-2 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur ${className ?? ""}`}
    >
      <span className="grid h-7 w-7 place-items-center rounded-lg text-white" style={{ background: tint }}>
        {icon}
      </span>
      <div>
        <div className="text-[11px] font-semibold">{title}</div>
        <div className="text-[10px] text-muted-foreground">{sub}</div>
      </div>
    </div>
  );
}
