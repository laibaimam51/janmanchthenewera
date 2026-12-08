import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase, signInWithMockDemo } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { useDemoLoginEnabled } from "@/hooks/use-demo-login";
import { TopBar } from "@/components/janmanch/top-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ShieldCheck, CheckCircle2, Loader2, Sparkles, LogOut, ArrowRight } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { resetDemoData } from "@/lib/demo-data.functions";
import { DEMO_USERS, ensureDemoUser, isDemoLoginEnabled, type DemoRoleKey } from "@/lib/demo-login.functions";
import { resetMockStore } from "@/integrations/supabase/mock-client";
import { ROLE_META, type Role } from "@/lib/acl";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  demo: z.coerce.number().optional(),
  role: z.string().optional(),
});

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — janmanch" }, { name: "description", content: "Join your local janmanch chapter or try a one-click demo login." },
      { property: "og:title", content: "Sign in \u2014 janmanch" },
      { property: "og:description", content: "Join your local janmanch chapter or try a one-click demo login." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  validateSearch: searchSchema,
  loader: () => isDemoLoginEnabled(),
  component: AuthPage,
});

type Step = "credentials" | "aadhaar" | "chapter";

const DEMO_ROLES: DemoRoleKey[] = ["citizen", "local_pm", "ministry_head", "student_reporter", "city_council", "super_admin"];

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, loading } = useSession();
  const { profile, isLoading: profileLoading } = useProfile();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState<DemoRoleKey | null>(null);
  const requestedRole = DEMO_ROLES.includes(search.role as DemoRoleKey) ? (search.role as DemoRoleKey) : null;
  const [demoOpen, setDemoOpen] = useState(search.demo !== 0 || requestedRole !== null);

  const ensureDemo = useServerFn(ensureDemoUser);
  const resetDemo = useServerFn(resetDemoData);
  const queryClient = useQueryClient();
  const [resetting, setResetting] = useState(false);
  const initialDemoEnabled = Route.useLoaderData();
  const demoEnabled = useDemoLoginEnabled(initialDemoEnabled);

  const chapters = useQuery({
    queryKey: ["chapters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters").select("id,name,area_name,accent_color").order("name");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!loading && user && step === "credentials") {
      setStep("chapter");
    }
    if (!loading && !user && step === "chapter") {
      setStep("credentials");
    }
  }, [loading, user, step]);

  useEffect(() => {
    if (profile?.chapter_id && !chapterId) {
      setChapterId(profile.chapter_id);
    }
  }, [profile?.chapter_id, chapterId]);

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: window.location.origin + "/auth",
            data: { name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Account created");
        setStep("aadhaar");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Signed in");
        setStep("chapter");
      }
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function verifyAadhaar() {
    if (!/^\d{12}$/.test(aadhaar)) return toast.error("Enter a 12-digit number");
    setVerifying(true);
    await new Promise((r) => setTimeout(r, 1800));
    const { data: sess } = await supabase.auth.getSession();
    if (sess.session) {
      const { error } = await supabase.rpc("simulate_aadhaar_verification");
      if (error) {
        setVerifying(false);
        return toast.error(error.message);
      }
    }
    setVerifying(false);
    toast.success("Aadhaar verified");
    setStep("chapter");
  }

  async function pickChapter() {
    if (!chapterId) return toast.error("Pick a chapter");
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) return toast.error("Sign in first");
    const updatePayload: { chapter_id: string; name?: string } = { chapter_id: chapterId };
    if (name.trim()) updatePayload.name = name.trim();
    const { error } = await supabase.from("profiles").update(updatePayload).eq("id", sess.session.user.id);
    if (error) return toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["profile"] });
    toast.success("Welcome to janmanch");
    navigate({ to: "/dashboard" });
  }

  async function loginAsDemo(role: DemoRoleKey) {
    setDemoBusy(role);
    try {
      const creds = await ensureDemo({ data: { role } });
      if (creds.mock) {
        const { error } = await signInWithMockDemo(creds.email);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: creds.email, password: creds.password });
        if (error) throw error;
      }
      queryClient.removeQueries({ queryKey: ["profile"] });
      queryClient.removeQueries({ queryKey: ["roles"] });
      await queryClient.invalidateQueries();
      toast.success(`Signed in as ${DEMO_USERS[role].name} (${ROLE_META[role as Role].label})`);
      if (role === "super_admin") navigate({ to: "/admin" });
      else if (role === "local_pm") navigate({ to: "/govern" });
      else navigate({ to: "/dashboard" });
    } catch (err: any) {
      toast.error(err.message ?? "Demo login failed");
    } finally {
      setDemoBusy(null);
    }
  }

  async function signOutCurrent() {
    await supabase.auth.signOut();
    queryClient.removeQueries({ queryKey: ["profile"] });
    queryClient.removeQueries({ queryKey: ["roles"] });
    await queryClient.invalidateQueries();
    setChapterId(null);
    setStep("credentials");
    toast.success("Signed out");
  }

  async function resetSampleData() {
    setResetting(true);
    try {
      const result = await resetDemo();
      resetMockStore();
      await queryClient.invalidateQueries();
      toast.success(`Demo data is ready: ${result.issues} issues, ${result.campaigns} campaigns`);
    } catch (err: any) {
      toast.error(err.message ?? "Could not reset demo data");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar title="Sign in" />
      <main className="mx-auto max-w-md px-4 pb-20 pt-6 space-y-4">
        {/* Demo login panel */}
        {demoEnabled && <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/5 to-transparent p-5">
          <button onClick={() => setDemoOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <div>
                <div className="text-sm font-semibold">One-click demo logins</div>
                <div className="text-[11px] text-muted-foreground">Explore every role instantly. No email needed.</div>
              </div>
            </div>
            <span className="text-xs text-muted-foreground">{demoOpen ? "Hide" : "Show"}</span>
          </button>
          {demoOpen && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {DEMO_ROLES.map((r) => {
                const isSuggested = requestedRole === r;
                const isCurrent = user?.email?.toLowerCase() === DEMO_USERS[r].email.toLowerCase();
                return (
                  <Button
                    key={r}
                    variant="outline"
                    size="sm"
                    className={cn(
                      "h-auto justify-start py-2 text-left",
                      isSuggested && "border-primary bg-primary/10 ring-2 ring-primary/30",
                      isCurrent && !isSuggested && "border-primary/60 bg-primary/5",
                    )}
                    disabled={demoBusy !== null}
                    onClick={() => loginAsDemo(r)}
                  >
                    {demoBusy === r ? (
                      <Loader2 className="mr-2 h-3.5 w-3.5 shrink-0 animate-spin" />
                    ) : (
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: ROLE_META[r as Role].color }}
                      />
                    )}
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-xs font-semibold">{DEMO_USERS[r].name}</span>
                      <span className="block truncate text-[10px] font-normal text-muted-foreground">
                        {ROLE_META[r as Role].label}
                        {isCurrent ? " · active" : ""}
                      </span>
                    </span>
                  </Button>
                );
              })}
              <Button
                variant="ghost"
                size="sm"
                className="col-span-2 text-xs text-muted-foreground"
                disabled={resetting}
                onClick={resetSampleData}
              >
                {resetting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {resetting ? "Resetting…" : "Reset demo data"}
              </Button>
            </div>
          )}
        </div>}

        {user && !profileLoading && profile?.chapter_id ? (
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Signed in</div>
              <h1 className="mt-1 text-lg font-bold">{profile.name?.trim() || user.email}</h1>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => navigate({ to: "/dashboard" })} className="flex-1">
                Go to dashboard <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={signOutCurrent}>
                <LogOut className="mr-1.5 h-4 w-4" /> Sign out
              </Button>
            </div>
          </div>
        ) : (
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          {step === "credentials" && (
            <form onSubmit={submitCredentials} className="space-y-4">
              <div>
                <h1 className="text-xl font-bold">
                  {mode === "signup" ? "Create your account" : "Welcome back"}
                </h1>
                <p className="mt-1 text-xs text-muted-foreground">
                  {mode === "signup" ? "Simulated Aadhaar KYC. No SMS required." : "Sign in to continue."}
                </p>
              </div>
              {mode === "signup" && (
                <div>
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rohan Sharma" required />
                </div>
              )}
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="pw">Password</Label>
                <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
              </div>
              <Button type="submit" disabled={busy} size="lg" className="w-full">
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {mode === "signup" ? "Continue to Aadhaar" : "Sign in"}
              </Button>
              <button type="button" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
                {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
              </button>
            </form>
          )}

          {step === "aadhaar" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold">Aadhaar verification</h1>
                  <p className="text-[11px] text-muted-foreground">Simulated — no data is sent</p>
                </div>
              </div>
              <div>
                <Label htmlFor="aad">12-digit Aadhaar number</Label>
                <Input id="aad" inputMode="numeric" maxLength={12} value={aadhaar}
                  onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ""))}
                  placeholder="XXXX XXXX XXXX" />
              </div>
              <Button onClick={verifyAadhaar} disabled={verifying} size="lg" className="w-full">
                {verifying ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying…</> : "Verify"}
              </Button>
              <button onClick={() => setStep("chapter")} className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
                Skip for now
              </button>
            </div>
          )}

          {step === "chapter" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-bold">Pick your chapter</h1>
                <p className="text-xs text-muted-foreground">You can change this later.</p>
              </div>
              <div className="grid gap-2">
                {chapters.data?.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setChapterId(c.id)}
                    className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                      chapterId === c.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="h-8 w-8 rounded-lg" style={{ background: c.accent_color }} />
                      <div>
                        <div className="text-sm font-semibold">{c.name}</div>
                        <div className="text-[11px] text-muted-foreground">{c.area_name}</div>
                      </div>
                    </div>
                    {chapterId === c.id && <CheckCircle2 className="h-5 w-5 text-primary" />}
                  </button>
                ))}
              </div>
              <Button onClick={pickChapter} size="lg" className="w-full">Enter janmanch</Button>
            </div>
          )}
        </div>
        )}
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">← Back home</Link>
        </p>
      </main>
    </div>
  );
}
