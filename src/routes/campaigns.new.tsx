import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { MINISTRY_COLORS, MINISTRY_LABELS, type MinistryType } from "@/lib/janmanch";
import {
  Loader2, FileText, Upload, ArrowLeft, CalendarDays,
  IndianRupee, Target, Eye, CheckCircle2, X,
} from "lucide-react";

export const Route = createFileRoute("/campaigns/new")({
  head: () => ({ meta: [{ title: "Create a campaign — janmanch" },
      { name: "description", content: "Create a janmanch neighbourhood campaign for chapter and council review." },
      { property: "og:title", content: "Create a campaign \u2014 janmanch" },
      { property: "og:description", content: "Create a janmanch neighbourhood campaign for chapter and council review." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: NewCampaign,
});

const schema = z.object({
  title: z.string().trim().min(6, "At least 6 characters").max(120),
  summary: z.string().trim().min(20, "At least 20 characters").max(240),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
  ministry: z.enum([
    "education","water","electricity","health","security","governance","environment","infrastructure",
  ]),
  targetAmount: z.number().positive("Enter a target above ₹0").max(10_000_000),
  deadline: z.string().optional().or(z.literal("")),
  coverImageUrl: z.string().url().optional().or(z.literal("")),
  purposeDocUrl: z.string().min(1, "Please upload a purpose document"),
  purposeDocName: z.string().min(1),
});

type Step = "form" | "preview";
type AllowedRole = "local_pm" | "ministry_head";

function NewCampaign() {
  const nav = useNavigate();
  const { user, loading } = useSession();
  const { profile } = useProfile();

  const [step, setStep] = useState<Step>("form");
  const [roleChecked, setRoleChecked] = useState(false);
  const [allowedRole, setAllowedRole] = useState<AllowedRole | null>(null);

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [ministry, setMinistry] = useState<MinistryType>("infrastructure");
  const [targetAmount, setTargetAmount] = useState<string>("");
  const [deadline, setDeadline] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");

  const [purposeDocUrl, setPurposeDocUrl] = useState("");
  const [purposeDocName, setPurposeDocName] = useState("");
  const [purposeDocPreview, setPurposeDocPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [loading, user, nav]);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      const roles = (data ?? []).map((r) => r.role);
      const found = (roles as string[]).find((r) => r === "local_pm" || r === "ministry_head");
      setAllowedRole((found as AllowedRole) ?? null);
      setRoleChecked(true);
    })();
  }, [user]);

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const allowed = ["application/pdf", "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!allowed.includes(file.type)) {
      toast.error("Please upload a PDF or Word document");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File must be under 10MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "pdf";
      const path = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("campaign-docs")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data: signed, error: sErr } = await supabase.storage
        .from("campaign-docs")
        .createSignedUrl(path, 60 * 60);
      if (sErr) throw sErr;
      setPurposeDocUrl(path);
      setPurposeDocName(file.name);
      setPurposeDocPreview(signed.signedUrl);
      toast.success("Document uploaded");
    } catch (err: any) {
      toast.error(err.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function removeDoc() {
    if (purposeDocUrl) {
      await supabase.storage.from("campaign-docs").remove([purposeDocUrl]);
    }
    setPurposeDocUrl(""); setPurposeDocName(""); setPurposeDocPreview("");
  }

  const parsed = useMemo(() => schema.safeParse({
    title, summary, description, ministry,
    targetAmount: Number(targetAmount || 0),
    deadline, coverImageUrl, purposeDocUrl, purposeDocName,
  }), [title, summary, description, ministry, targetAmount, deadline, coverImageUrl, purposeDocUrl, purposeDocName]);

  function goPreview(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please complete the form");
      return;
    }
    setStep("preview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    if (!user || !profile?.chapter_id || !parsed.success) return;
    setSubmitting(true);
    try {
      const { data: mins } = await supabase
        .from("ministries")
        .select("id")
        .eq("chapter_id", profile.chapter_id)
        .eq("type", ministry)
        .maybeSingle();

      const payload = {
        chapter_id: profile.chapter_id,
        ministry_id: mins?.id ?? null,
        ministry_type: ministry,
        created_by: user.id,
        title: parsed.data.title,
        summary: parsed.data.summary,
        description: parsed.data.description || null,
        target_amount: parsed.data.targetAmount,
        deadline: parsed.data.deadline || null,
        cover_image_url: parsed.data.coverImageUrl || null,
        purpose_doc_url: parsed.data.purposeDocUrl,
        purpose_doc_name: parsed.data.purposeDocName,
        status: "pending_review" as const,
      };
      
      const { data, error } = await supabase.from("campaigns")
        .insert(payload).select("id").single();
      if (error) throw error;
      toast.success("Campaign submitted for review");
      nav({ to: "/dashboard" });
      void data;
    } catch (err: any) {
      toast.error(err.message ?? "Could not submit campaign");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !roleChecked) {
    return <PageShell title="Create campaign"><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div></PageShell>;
  }

  if (!allowedRole) {
    return (
      <PageShell title="Create campaign">
        <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <X className="h-6 w-6 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold">Only PMs and Ministry Heads can create campaigns</h2>
          <p className="text-sm text-muted-foreground">
            Ask your chapter's Local PM to launch a fundraiser, or raise an issue instead.
          </p>
          <Button asChild variant="outline"><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>
      </PageShell>
    );
  }

  if (step === "preview") {
    return (
      <PageShell title="Preview & submit">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Eye className="h-4 w-4" /> Review how citizens will see this campaign
          </div>

          <article className="overflow-hidden rounded-2xl border border-border bg-surface">
            {coverImageUrl ? (
              <img src={coverImageUrl} alt="" className="h-40 w-full object-cover" />
            ) : (
              <div className="h-40 w-full"
                style={{ background: `linear-gradient(135deg, ${MINISTRY_COLORS[ministry]}, #1a1a2e)` }} />
            )}
            <div className="p-4 space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge style={{ background: MINISTRY_COLORS[ministry], color: "#fff" }}>
                  {MINISTRY_LABELS[ministry]}
                </Badge>
                <Badge variant="outline">Pending review</Badge>
              </div>
              <h1 className="text-xl font-bold leading-tight">{title}</h1>
              <p className="text-sm text-muted-foreground">{summary}</p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl border border-border p-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Target className="h-3 w-3" /> Goal
                  </div>
                  <div className="mt-1 flex items-center text-lg font-semibold">
                    <IndianRupee className="h-4 w-4" />
                    {Number(targetAmount).toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarDays className="h-3 w-3" /> Deadline
                  </div>
                  <div className="mt-1 text-lg font-semibold">
                    {deadline ? new Date(deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Open-ended"}
                  </div>
                </div>
              </div>

              {description && (
                <div className="pt-2">
                  <h2 className="text-sm font-semibold mb-1">About this campaign</h2>
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">{description}</p>
                </div>
              )}

              <div className="pt-2">
                <h2 className="text-sm font-semibold mb-2">Purpose document</h2>
                <a href={purposeDocPreview} target="_blank" rel="noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-muted transition">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm font-medium">{purposeDocName}</div>
                    <div className="text-xs text-muted-foreground">Tap to open in new tab</div>
                  </div>
                </a>
              </div>
            </div>
          </article>

          <div className="rounded-2xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
              <div>
                Once you submit, your Local PM reviews the campaign. After PM approval, City Council does a final check. Only then does the campaign go live for donations.
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setStep("form")}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Edit
            </Button>
            <Button type="button" size="lg" className="flex-1" onClick={submit} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit for review
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Create a campaign">
      <form onSubmit={goPreview} className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div>
            <Label htmlFor="title">Campaign title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)}
              required maxLength={120} placeholder="Repair the community park playground" />
            <p className="mt-1 text-xs text-muted-foreground">{title.length}/120</p>
          </div>
          <div>
            <Label htmlFor="summary">One-line summary</Label>
            <Textarea id="summary" value={summary} onChange={(e) => setSummary(e.target.value)}
              rows={2} required maxLength={240}
              placeholder="Shown on the campaign card. Say what you're raising for and why." />
            <p className="mt-1 text-xs text-muted-foreground">{summary.length}/240</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <Label>Ministry</Label>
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

        <div className="rounded-2xl border border-border bg-surface p-4 grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="amount">Target (₹)</Label>
            <Input id="amount" type="number" min={1} step="1" value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)} required placeholder="50000" />
          </div>
          <div>
            <Label htmlFor="deadline">Deadline</Label>
            <Input id="deadline" type="date" value={deadline}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div>
            <Label htmlFor="desc">Full description (optional)</Label>
            <Textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)}
              rows={5} maxLength={4000}
              placeholder="Break down the plan, timeline, and expected impact. Markdown-safe plain text." />
          </div>
          <div>
            <Label htmlFor="cover">Cover image URL (optional)</Label>
            <Input id="cover" type="url" value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)} placeholder="https://…" />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
          <div>
            <Label>Purpose document <span className="text-destructive">*</span></Label>
            <p className="text-xs text-muted-foreground mb-2">
              PDF or Word doc explaining the budget breakdown and plan. Required for approval.
            </p>
          </div>

          {purposeDocUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-border p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="truncate text-sm font-medium">{purposeDocName}</div>
                {purposeDocPreview && (
                  <a href={purposeDocPreview} target="_blank" rel="noreferrer"
                    className="text-xs text-primary hover:underline">Open preview</a>
                )}
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={removeDoc}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-6 text-center hover:bg-muted/40 transition">
              {uploading ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              ) : (
                <Upload className="h-6 w-6 text-muted-foreground" />
              )}
              <div className="text-sm font-medium">
                {uploading ? "Uploading…" : "Tap to upload PDF or Word doc"}
              </div>
              <div className="text-xs text-muted-foreground">Max 10 MB</div>
              <input type="file" className="sr-only" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={onFileChange} disabled={uploading} />
            </label>
          )}
        </div>

        <div className="flex gap-2">
          <Button asChild variant="ghost" type="button" className="flex-1">
            <Link to="/dashboard">Cancel</Link>
          </Button>
          <Button type="submit" size="lg" className="flex-1" disabled={!parsed.success || uploading}>
            <Eye className="mr-2 h-4 w-4" /> Preview
          </Button>
        </div>
      </form>
    </PageShell>
  );
}
