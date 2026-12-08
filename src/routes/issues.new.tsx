import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { finalizeMockIssue, hasActiveMockDemoSession } from "@/integrations/supabase/mock-client";
import { useSession } from "@/hooks/use-session";
import { useProfile } from "@/hooks/use-profile";
import { PageShell } from "@/components/janmanch/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import { AUTHORITY_META, type AuthorityKey } from "@/lib/authorities";
import { analyzeIssue, applyIssuePriority, type IssueAnalysis } from "@/lib/analyze-issue.functions";
import { clusterIssuesForNew } from "@/lib/cluster-issues.functions";
import { MapPin, Loader2, Sparkles, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/issues/new")({
  head: () => ({ meta: [{ title: "Raise an issue — janmanch" },
      { name: "description", content: "Raise a neighbourhood issue with your janmanch chapter." },
      { property: "og:title", content: "Raise an issue \u2014 janmanch" },
      { property: "og:description", content: "Raise a neighbourhood issue with your janmanch chapter." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: NewIssue,
});

type Step = "compose" | "review";

function NewIssue() {
  const nav = useNavigate();
  const { user, loading } = useSession();
  const { profile } = useProfile();
  const analyze = useServerFn(analyzeIssue);
  const applyPriority = useServerFn(applyIssuePriority);
  const cluster = useServerFn(clusterIssuesForNew);

  const [step, setStep] = useState<Step>("compose");
  const [title, setTitle] = useState("");
  const [ministry, setMinistry] = useState<MinistryType>("infrastructure");
  const [desc, setDesc] = useState("");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<IssueAnalysis | null>(null);
  const [useAi, setUseAi] = useState<"ai" | "original" | "edit">("ai");
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [loading, user, nav]);

  function grabLocation() {
    if (!("geolocation" in navigator)) return toast.error("Geolocation not supported");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.success("Exact location saved. Only officers can see it.");
      },
      () => toast.error("Could not get location"),
    );
  }

  async function runAiReview(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return toast.error("Describe the problem first");
    setAnalyzing(true);
    try {
      const combined = `${title.trim()}${desc.trim() ? `\n\n${desc.trim()}` : ""}`;
      const result = await analyze({ data: { text: combined, ministryHint: ministry } });
      setAnalysis(result);
      setEditTitle(result.rewritten_title);
      setEditDesc(result.rewritten_description);
      setUseAi("ai");
      setStep("review");
    } catch (err) {
      console.error("AI review failed:", err);
      // AI must never block a complaint: continue with the user's own text.
      setAnalysis(null);
      setUseAi("original");
      setStep("review");
      toast.warning("AI is unavailable. You can submit your issue as written.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function submit() {
    if (!user || !profile?.chapter_id) return toast.error("Join a chapter first");
    if (useAi === "edit" && !editTitle.trim()) return toast.error("Title cannot be empty");
    setBusy(true);
    try {
      const finalTitle =
        useAi === "ai" && analysis ? analysis.rewritten_title :
        useAi === "edit" ? editTitle.trim() :
        title.trim();
      const finalDesc =
        useAi === "ai" && analysis ? analysis.rewritten_description :
        useAi === "edit" ? editDesc.trim() :
        desc.trim() || null;
      const finalMinistry = (analysis?.ministry_type as MinistryType) ?? ministry;
      const finalAuthority = analysis?.authority_tag ?? null;

      const { data: mins } = await supabase
        .from("ministries").select("id")
        .eq("chapter_id", profile.chapter_id)
        .eq("type", finalMinistry)
        .maybeSingle();

      const { data, error } = await supabase.from("issues").insert({
        chapter_id: profile.chapter_id,
        ministry_id: mins?.id ?? null,
        ministry_type: finalMinistry,
        raised_by: user.id,
        title: finalTitle,
        description: finalDesc,
        original_title: title.trim(),
        original_description: desc.trim() || null,
        ai_rewritten: useAi !== "original",
        authority_tag: finalAuthority,
        photo_url: photoUrl || null,
        location_text: location || null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      }).select("id").single();
      if (error) throw error;

      if (hasActiveMockDemoSession()) {
        finalizeMockIssue(data.id, analysis?.priority);
      } else {
        // The issue is saved as medium priority if this step fails.
        if (analysis) {
          await applyPriority({
            data: { issueId: data.id, priority: analysis.priority, signature: analysis.signature },
          }).catch(() => void 0);
        }

        // async cluster check — don't block navigation on failure
        cluster({ data: { issueId: data.id } }).catch(() => void 0);
      }

      toast.success("Issue raised");
      nav({ to: "/issues/$issueId", params: { issueId: data.id } });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (step === "review") {
    const auth = analysis && AUTHORITY_META[analysis.authority_tag as AuthorityKey];
    const pMeta = analysis && {
      high:   { label: "URGENT",  cls: "bg-red-600 text-white",     ring: "priority-high-glow" },
      medium: { label: "72 HRS",  cls: "bg-amber-500 text-white",   ring: "priority-medium-ring" },
      low:    { label: "ROUTINE", cls: "bg-emerald-600 text-white", ring: "priority-low-ring" },
    }[analysis.priority];

    return (
      <PageShell title={analysis ? "Review AI rewrite" : "Review your issue"}>
        <button onClick={() => setStep("compose")} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        {analysis && pMeta && auth ? (
        <div className={cn("rounded-2xl border bg-surface p-4 mb-3", pMeta.ring)}>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide", pMeta.cls)}>
              {pMeta.label}
            </span>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: auth.color }}>
              {auth.label}
            </span>
            <span className="ml-auto text-[10px] uppercase tracking-wide text-muted-foreground">{MINISTRY_LABELS[analysis.ministry_type as MinistryType]}</span>
          </div>
          <p className="text-[11px] text-muted-foreground italic">AI reason: {analysis.reason}</p>
        </div>
        ) : (
          <p className="mb-3 rounded-2xl border border-border bg-surface p-4 text-xs text-muted-foreground">
            AI review is unavailable right now. Your issue will go to {MINISTRY_LABELS[ministry]} with medium priority.
          </p>
        )}

        <div className="space-y-3">
          {analysis && (
          <label className={cn("block cursor-pointer rounded-2xl border-2 p-4 transition", useAi === "ai" ? "border-primary bg-primary/5" : "border-border bg-surface")}>
            <div className="mb-1 flex items-center gap-2">
              <input type="radio" checked={useAi === "ai"} onChange={() => setUseAi("ai")} />
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wide">AI Rewritten</span>
            </div>
            <p className="text-sm font-semibold">{analysis.rewritten_title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{analysis.rewritten_description}</p>
          </label>
          )}

          <label className={cn("block cursor-pointer rounded-2xl border-2 p-4 transition", useAi === "original" ? "border-primary bg-primary/5" : "border-border bg-surface")}>
            <div className="mb-1 flex items-center gap-2">
              <input type="radio" checked={useAi === "original"} onChange={() => setUseAi("original")} />
              <span className="text-xs font-bold uppercase tracking-wide">Your Original</span>
            </div>
            <p className="text-sm font-semibold">{title}</p>
            {desc && <p className="mt-1 text-xs text-muted-foreground">{desc}</p>}
          </label>

          {analysis && (
          <div className={cn("rounded-2xl border-2 p-4 transition", useAi === "edit" ? "border-primary bg-primary/5" : "border-border bg-surface")}>
            <div className="mb-2 flex items-center gap-2">
              <input type="radio" checked={useAi === "edit"} onChange={() => setUseAi("edit")} />
              <span className="text-xs font-bold uppercase tracking-wide">Edit AI Version</span>
            </div>
            <Input value={editTitle} onChange={(e) => { setEditTitle(e.target.value); setUseAi("edit"); }} className="mb-2" />
            <Textarea value={editDesc} onChange={(e) => { setEditDesc(e.target.value); setUseAi("edit"); }} rows={3} />
          </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" onClick={() => setStep("compose")} className="flex-1">Back</Button>
          <Button size="lg" disabled={busy} onClick={submit} className="flex-1">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit
          </Button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Raise an issue">
      <form onSubmit={runAiReview} className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <Label htmlFor="t">What's the problem? (Hindi, English, or Hinglish)</Label>
          <Input id="t" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} placeholder="Block C mein paani nahi aa raha 2 din se" />
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <Label>Ministry (AI may adjust)</Label>
          <Select value={ministry} onValueChange={(v) => setMinistry(v as MinistryType)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(MINISTRY_LABELS) as MinistryType[]).map((m) => (
                <SelectItem key={m} value={m}>
                  <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: MINISTRY_COLORS[m] }} />
                  {MINISTRY_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <Label htmlFor="d">Details</Label>
          <Textarea id="d" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} maxLength={1500} placeholder="Optional — kab se, kahaan, kya effect ho raha hai" />
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div>
            <Label htmlFor="loc">Location (public)</Label>
            <div className="flex gap-2">
              <Input id="loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Block C, near park" />
              <Button type="button" variant="outline" aria-label="Share exact location with officers" onClick={grabLocation}><MapPin className="h-4 w-4" /></Button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {coords
                ? "Exact location saved. Only you and chapter officers can see it."
                : "Your name and this text are public. The pin button shares your exact location with chapter officers only."}
            </p>
          </div>
          <div>
            <Label htmlFor="ph">Photo URL (optional)</Label>
            <Input id="ph" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://…" />
          </div>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="ghost" type="button" className="flex-1"><Link to="/issues">Cancel</Link></Button>
          <Button type="submit" size="lg" disabled={analyzing} className="flex-1">
            {analyzing ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Analyzing…</> : <><Sparkles className="mr-2 h-4 w-4" />Preview with AI</>}
          </Button>
        </div>
      </form>
    </PageShell>
  );
}
