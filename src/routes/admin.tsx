import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useRoles } from "@/hooks/use-role";
import { can, ROLE_META, type Role } from "@/lib/acl";
import { TopBar } from "@/components/janmanch/top-bar";
import { BottomNav } from "@/components/janmanch/bottom-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  ShieldCheck, Users, Building2, ScrollText, Loader2, Plus, Pencil, Trash2,
  Settings2, Layers, AlertTriangle,
} from "lucide-react";
import { MINISTRY_COLORS, MINISTRY_LABELS, STATUS_LABELS, type MinistryType } from "@/lib/janmanch";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — janmanch" },
      { name: "description", content: "Manage janmanch chapters, member roles, civic issues and campaign oversight." },
      { property: "og:title", content: "Admin \u2014 janmanch" },
      { property: "og:description", content: "Manage janmanch chapters, member roles, civic issues and campaign oversight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] }),
  component: AdminPage,
});

const ALL_ROLES: Role[] = ["super_admin", "city_council", "local_pm", "ministry_head", "citizen", "volunteer", "student_reporter"];
const STATUSES = ["open", "assigned", "in_progress", "escalated", "resolved"] as const;
const MINISTRY_TYPES = Object.keys(MINISTRY_LABELS) as MinistryType[];

const PRIORITY_STYLE: Record<string, { label: string; bg: string }> = {
  high: { label: "HIGH", bg: "#A32D2D" },
  medium: { label: "MED", bg: "#BA7517" },
  low: { label: "LOW", bg: "#888780" },
};

function PriorityBadge({ priority }: { priority?: string | null }) {
  if (!priority) return null;
  const s = PRIORITY_STYLE[priority];
  if (!s) return null;
  return (
    <Badge className="rounded-full text-[10px] font-bold text-white" style={{ background: s.bg }}>
      {s.label}
    </Badge>
  );
}

// ============= PAGE SHELL =============

function AdminPage() {
  const navigate = useNavigate();
  const { user, loading } = useSession();
  const { roles, isLoading: rolesLoading, isPending: rolesPending } = useRoles();
  const isAdmin = can(roles, "admin.access");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  if (loading || (!!user && (rolesLoading || rolesPending))) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Admin" />
        <main className="mx-auto max-w-4xl px-4 py-12 text-sm text-muted-foreground">Loading…</main>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <TopBar title="Admin" />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-semibold">Admins only</h1>
          <p className="mt-2 text-sm text-muted-foreground">You need the Super Admin role to open this page.</p>
          <Button asChild className="mt-6"><Link to="/auth" search={{ demo: 1, role: "super_admin" } as any}>Sign in</Link></Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar title="Admin console" />
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6">
        <Tabs defaultValue="overview">
          <TabsList className="flex w-full justify-start gap-1 overflow-x-auto">
            <TabsTrigger value="overview" className="gap-1.5 whitespace-nowrap text-xs"><ScrollText className="h-3.5 w-3.5" />Overview</TabsTrigger>
            <TabsTrigger value="chapters" className="gap-1.5 whitespace-nowrap text-xs"><Building2 className="h-3.5 w-3.5" />Chapters</TabsTrigger>
            <TabsTrigger value="portfolios" className="gap-1.5 whitespace-nowrap text-xs"><Layers className="h-3.5 w-3.5" />Portfolios</TabsTrigger>
            <TabsTrigger value="issues" className="gap-1.5 whitespace-nowrap text-xs"><AlertTriangle className="h-3.5 w-3.5" />Issues</TabsTrigger>
            <TabsTrigger value="users" className="gap-1.5 whitespace-nowrap text-xs"><Users className="h-3.5 w-3.5" />Users</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-6"><Overview /></TabsContent>
          <TabsContent value="chapters" className="mt-6"><ChaptersPanel /></TabsContent>
          <TabsContent value="portfolios" className="mt-6"><PortfoliosPanel /></TabsContent>
          <TabsContent value="issues" className="mt-6"><IssuesPanel /></TabsContent>
          <TabsContent value="users" className="mt-6"><UsersPanel /></TabsContent>
        </Tabs>
      </main>
      <BottomNav />
    </div>
  );
}

// ============= OVERVIEW =============

function Overview() {
  const q = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const [users, chapters, issuesOpen, issuesHigh, issuesResolved, campaignsPending, assignments] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("chapters").select("*", { count: "exact", head: true }),
        supabase.from("issues").select("id", { count: "exact", head: true }).in("status", ["open", "assigned", "in_progress"]),
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("priority", "high").in("status", ["open", "assigned", "in_progress"]),
        supabase.from("issues").select("id", { count: "exact", head: true }).eq("status", "resolved"),
        supabase.from("campaigns").select("*", { count: "exact", head: true }).eq("status", "pending_review"),
        supabase.from("ministry_assignments").select("*", { count: "exact", head: true }).eq("active", true),
      ]);
      return {
        users: users.count ?? 0,
        chapters: chapters.count ?? 0,
        issuesOpen: issuesOpen.count ?? 0,
        issuesHigh: issuesHigh.count ?? 0,
        issuesResolved: issuesResolved.count ?? 0,
        campaignsPending: campaignsPending.count ?? 0,
        assignments: assignments.count ?? 0,
      };
    },
  });
  const s = q.data;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[
        { label: "Users", value: s?.users },
        { label: "Chapters", value: s?.chapters },
        { label: "Active portfolios", value: s?.assignments },
        { label: "Pending campaigns", value: s?.campaignsPending },
        { label: "Open issues", value: s?.issuesOpen },
        { label: "HIGH priority open", value: s?.issuesHigh, accent: "#A32D2D" },
        { label: "Resolved issues", value: s?.issuesResolved, accent: "#1D9E75" },
      ].map((k) => (
        <div key={k.label} className="rounded-2xl border border-border bg-surface p-5">
          <div className="text-2xl font-bold" style={k.accent ? { color: k.accent } : undefined}>{k.value ?? "—"}</div>
          <div className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k.label}</div>
        </div>
      ))}
    </div>
  );
}

// ============= CHAPTERS (CRUD) =============

interface ChapterRow {
  id: string;
  name: string;
  area_name: string;
  accent_color: string;
  civic_score: number | null;
  pm_user_id: string | null;
}

function ChaptersPanel() {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ChapterRow | null>(null);
  const [deleting, setDeleting] = useState<ChapterRow | null>(null);

  const chapters = useQuery({
    queryKey: ["admin-chapters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters").select("*").order("name");
      if (error) throw error;
      return data as ChapterRow[];
    },
  });

  const pms = useQuery({
    queryKey: ["admin-pms"],
    queryFn: async () => {
      const { data: rows } = await supabase.from("user_roles").select("user_id").eq("role", "local_pm");
      const ids = (rows ?? []).map((r) => r.user_id);
      if (!ids.length) return [];
      const { data: profiles } = await supabase.from("profiles").select("id, name, chapter_id").in("id", ids);
      return profiles ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async (form: { id?: string; name: string; area_name: string; accent_color: string; civic_score: number; pm_user_id: string | null }) => {
      const payload = {
        name: form.name.trim(),
        area_name: form.area_name.trim(),
        accent_color: form.accent_color,
        civic_score: form.civic_score,
        pm_user_id: form.pm_user_id,
      };
      if (form.id) {
        const { error } = await supabase.from("chapters").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("chapters").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editing ? "Chapter updated" : "Chapter created");
      setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["admin-chapters"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("chapters").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Chapter deleted");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["admin-chapters"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const pmName = (id: string | null) => pms.data?.find((p) => p.id === id)?.name;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Chapters</h2>
          <p className="text-xs text-muted-foreground">Create neighbourhood chapters and assign their Local PM.</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="mr-1 h-4 w-4" />New chapter
        </Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {chapters.isLoading && <div className="text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Loading chapters…</div>}
        {chapters.data?.map((c) => (
          <div key={c.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-lg shrink-0" style={{ background: c.accent_color }} />
                <div>
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-[11px] text-muted-foreground">{c.area_name}</div>
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditing(c); setDialogOpen(true); }}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setDeleting(c)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <Badge variant="secondary" className="rounded-full text-[10px]">Civic score {c.civic_score ?? 0}</Badge>
              <span>PM: <span className="font-medium text-foreground">{pmName(c.pm_user_id) ?? "unassigned"}</span></span>
            </div>
          </div>
        ))}
        {chapters.isSuccess && chapters.data?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground md:col-span-2">
            No chapters yet — create the first one.
          </div>
        )}
      </div>

      <ChapterDialog
        open={dialogOpen}
        chapter={editing}
        pms={pms.data ?? []}
        onClose={() => setDialogOpen(false)}
        onSave={(form) => save.mutate(form)}
        saving={save.isPending}
      />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the chapter along with its ministries, issues and assignments. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={() => deleting && remove.mutate(deleting.id)}>
              Delete chapter
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ChapterDialog({
  open, chapter, pms, onClose, onSave, saving,
}: {
  open: boolean;
  chapter: ChapterRow | null;
  pms: { id: string; name: string; chapter_id: string | null }[];
  onClose: () => void;
  onSave: (form: { id?: string; name: string; area_name: string; accent_color: string; civic_score: number; pm_user_id: string | null }) => void;
  saving: boolean;
}) {
  const [name, setName] = useState("");
  const [areaName, setAreaName] = useState("");
  const [accent, setAccent] = useState("#185FA5");
  const [score, setScore] = useState("0");
  const [pmId, setPmId] = useState("none");

  useEffect(() => {
    if (open) {
      setName(chapter?.name ?? "");
      setAreaName(chapter?.area_name ?? "");
      setAccent(chapter?.accent_color ?? "#185FA5");
      setScore(String(chapter?.civic_score ?? 0));
      setPmId(chapter?.pm_user_id ?? "none");
    }
  }, [open, chapter]);

  const submit = () => {
    if (!name.trim() || !areaName.trim()) {
      toast.error("Chapter name and area are required");
      return;
    }
    onSave({
      id: chapter?.id,
      name,
      area_name: areaName,
      accent_color: accent,
      civic_score: Number(score) || 0,
      pm_user_id: pmId === "none" ? null : pmId,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{chapter ? "Edit chapter" : "New chapter"}</DialogTitle>
          <DialogDescription>Chapters group residents of one neighbourhood.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="ch-name">Chapter name</Label>
            <Input id="ch-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Indiranagar Ward 12" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ch-area">Area</Label>
            <Input id="ch-area" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="e.g. Indiranagar, Bengaluru" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ch-color">Accent colour</Label>
              <div className="flex items-center gap-2">
                <input id="ch-color" type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-12 cursor-pointer rounded-md border border-border bg-transparent" />
                <span className="text-xs text-muted-foreground">{accent}</span>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ch-score">Civic score</Label>
              <Input id="ch-score" type="number" value={score} onChange={(e) => setScore(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Local PM</Label>
            <Select value={pmId} onValueChange={setPmId}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— No PM assigned —</SelectItem>
                {pms.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {pms.length === 0 && <p className="text-[11px] text-muted-foreground">Grant the Local PM role in the Users tab first.</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {chapter ? "Save changes" : "Create chapter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============= PORTFOLIOS (ministries + assignments) =============

function PortfoliosPanel() {
  const qc = useQueryClient();
  const [chapterId, setChapterId] = useState<string>("");

  const chapters = useQuery({
    queryKey: ["admin-chapters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters").select("*").order("name");
      if (error) throw error;
      return data as ChapterRow[];
    },
  });

  useEffect(() => {
    if (!chapterId && chapters.data?.length) setChapterId(chapters.data[0].id);
  }, [chapters.data, chapterId]);

  const ministries = useQuery({
    queryKey: ["admin-ministries", chapterId],
    enabled: !!chapterId,
    queryFn: async () => {
      const { data, error } = await supabase.from("ministries").select("id, type").eq("chapter_id", chapterId);
      if (error) throw error;
      return data as { id: string; type: string }[];
    },
  });

  const assignments = useQuery({
    queryKey: ["admin-assignments", chapterId],
    enabled: !!chapterId,
    queryFn: async () => {
      const { data, error } = await supabase.from("ministry_assignments").select("id, ministry_id, user_id").eq("chapter_id", chapterId).eq("active", true);
      if (error) throw error;
      return (data ?? []) as { id: string; ministry_id: string; user_id: string }[];
    },
  });

  const heads = useQuery({
    queryKey: ["admin-heads", chapterId],
    enabled: !!chapterId,
    queryFn: async () => {
      const { data: rows } = await supabase.from("user_roles").select("user_id").eq("role", "ministry_head");
      const ids = (rows ?? []).map((r) => r.user_id);
      if (!ids.length) return [];
      const { data: profiles } = await supabase.from("profiles").select("id, name, chapter_id").in("id", ids);
      return profiles ?? [];
    },
  });

  const assign = useMutation({
    mutationFn: async ({ ministryId, userId }: { ministryId: string; userId: string | null }) => {
      // deactivate previous active assignment for this ministry
      const { error: deactErr } = await supabase.from("ministry_assignments").update({ active: false })
        .eq("ministry_id", ministryId).eq("chapter_id", chapterId).eq("active", true);
      if (deactErr) throw deactErr;
      if (!userId) return;
      // Upsert so a previous holder can be reassigned.
      const { error } = await supabase.from("ministry_assignments").upsert(
        { chapter_id: chapterId, ministry_id: ministryId, user_id: userId, active: true },
        { onConflict: "chapter_id,ministry_id,user_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Portfolio updated");
      qc.invalidateQueries({ queryKey: ["admin-assignments", chapterId] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const ensureMinistries = useMutation({
    mutationFn: async () => {
      const existing = new Set((ministries.data ?? []).map((m) => m.type));
      const missing = MINISTRY_TYPES.filter((t) => !existing.has(t));
      if (!missing.length) return;
      const { error } = await supabase.from("ministries").insert(missing.map((type) => ({ chapter_id: chapterId, type })));
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Missing ministries added");
      qc.invalidateQueries({ queryKey: ["admin-ministries", chapterId] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const chapter = chapters.data?.find((c) => c.id === chapterId);
  const chapterHeads = (heads.data ?? []).filter((h) => h.chapter_id === chapterId);
  const ministryCount = ministries.data?.length ?? 0;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Ministries & portfolios</h2>
          <p className="text-xs text-muted-foreground">Assign a Ministry Head to each portfolio of a chapter.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={chapterId} onValueChange={setChapterId}>
            <SelectTrigger className="h-9 w-[220px] text-sm"><SelectValue placeholder="Pick a chapter" /></SelectTrigger>
            <SelectContent>
              {chapters.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => ensureMinistries.mutate()} disabled={!chapterId || ensureMinistries.isPending}>
            <Plus className="mr-1 h-4 w-4" />Add missing ({8 - ministryCount < 0 ? 0 : 8 - ministryCount})
          </Button>
        </div>
      </div>

      {chapter && (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="h-3 w-3 rounded" style={{ background: chapter.accent_color }} />
          <span>{chapter.area_name} · {ministryCount}/8 portfolios configured</span>
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {ministries.isLoading && <div className="text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Loading…</div>}
        {ministries.data?.map((m) => {
          const current = assignments.data?.find((a) => a.ministry_id === m.id);
          const currentHead = (heads.data ?? []).find((h) => h.id === current?.user_id);
          const type = m.type as MinistryType;
          return (
            <div key={m.id} className="rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-center gap-3">
                <span className="h-8 w-8 shrink-0 rounded-lg" style={{ background: MINISTRY_COLORS[type] }} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{MINISTRY_LABELS[type]}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {currentHead ? `Held by ${currentHead.name}` : "Unassigned"}
                  </div>
                </div>
              </div>
              <Select
                value={current?.user_id ?? "none"}
                onValueChange={(v) => assign.mutate({ ministryId: m.id, userId: v === "none" ? null : v })}
              >
                <SelectTrigger className="mt-3 h-8 text-xs"><SelectValue placeholder="Assign head…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Unassign —</SelectItem>
                  {chapterHeads.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          );
        })}
        {ministries.isSuccess && ministryCount === 0 && chapterId && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground md:col-span-2">
            This chapter has no ministries yet — use “Add missing” to create all 8.
          </div>
        )}
      </div>

      {chapterId && chapterHeads.length === 0 && heads.isSuccess && (
        <p className="mt-4 text-xs text-muted-foreground">
          No Ministry Heads live in this chapter yet. Grant the role in the Users tab, or ask the chapter's Local PM to recruit one.
        </p>
      )}
    </div>
  );
}

// ============= ISSUES (status moderation) =============

interface IssueRow {
  id: string;
  title: string;
  ministry_type: string;
  status: string;
  priority: string | null;
  chapter_id: string;
  raised_by: string;
  created_at: string;
  chapters: { name: string } | { name: string }[] | null;
}

function IssuesPanel() {
  const qc = useQueryClient();
  const [chapterFilter, setChapterFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const chapters = useQuery({
    queryKey: ["admin-chapters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chapters").select("*").order("name");
      if (error) throw error;
      return data as ChapterRow[];
    },
  });

  const issues = useQuery({
    queryKey: ["admin-issues", chapterFilter, statusFilter, priorityFilter],
    queryFn: async () => {
      let q = supabase
        .from("issues")
        .select("id, title, ministry_type, status, priority, chapter_id, raised_by, created_at, chapters(name)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (chapterFilter !== "all") q = q.eq("chapter_id", chapterFilter);
      if (statusFilter !== "all") q = q.eq("status", statusFilter as any);
      if (priorityFilter !== "all") q = q.eq("priority", priorityFilter as any);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as IssueRow[];
    },
  });

  const raisers = useQuery({
    queryKey: ["admin-raiser-names"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, name").limit(500);
      return new Map((data ?? []).map((p) => [p.id, p.name]));
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("issues").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["admin-issues"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const reassign = useMutation({
    mutationFn: async ({ id, ministry }: { id: string; ministry: string }) => {
      const { error } = await supabase.from("issues").update({ ministry_type: ministry as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Ministry reassigned"); qc.invalidateQueries({ queryKey: ["admin-issues"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const chapterName = (row: IssueRow) => {
    const c = row.chapters;
    if (Array.isArray(c)) return c[0]?.name;
    return c?.name;
  };

  return (
    <div>
      <h2 className="text-lg font-bold">Issue statuses</h2>
      <p className="text-xs text-muted-foreground">Moderate issues across every chapter — change status or reassign ministry.</p>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Select value={chapterFilter} onValueChange={setChapterFilter}>
          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All chapters</SelectItem>
            {chapters.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 space-y-2">
        {issues.isLoading && <div className="text-sm text-muted-foreground"><Loader2 className="inline h-4 w-4 animate-spin" /> Loading issues…</div>}
        {issues.data?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No issues match these filters.
          </div>
        )}
        {issues.data?.map((i) => (
          <div key={i.id} className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link to="/issues/$issueId" params={{ issueId: i.id }} className="text-sm font-semibold hover:underline">{i.title}</Link>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge className="text-[10px] text-white" style={{ background: MINISTRY_COLORS[i.ministry_type as MinistryType] }}>
                    {MINISTRY_LABELS[i.ministry_type as MinistryType]}
                  </Badge>
                  <PriorityBadge priority={i.priority} />
                  <span className="text-[10px] text-muted-foreground">
                    {chapterName(i) ?? "—"} · {raisers.data?.get(i.raised_by) ?? "Citizen"} · {new Date(i.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Select value={i.status} onValueChange={(v) => updateStatus.mutate({ id: i.id, status: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={i.ministry_type} onValueChange={(v) => reassign.mutate({ id: i.id, ministry: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MINISTRY_TYPES.map((k) => <SelectItem key={k} value={k}>{MINISTRY_LABELS[k]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============= USERS (role management) =============

function UsersPanel() {
  const qc = useQueryClient();
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data: profiles } = await supabase.from("profiles").select("id, name, chapter_id, xp_points, tier").order("xp_points", { ascending: false }).limit(100);
      const { data: allRoles } = await supabase.from("user_roles").select("user_id, role");
      const byUser: Record<string, string[]> = {};
      (allRoles ?? []).forEach((r) => { (byUser[r.user_id] ??= []).push(r.role); });
      return (profiles ?? []).map((p) => ({ ...p, roles: byUser[p.id] ?? [] }));
    },
  });

  const grant = useMutation({
    mutationFn: async ({ userId, role, grant }: { userId: string; role: Role; grant: boolean }) => {
      const { error } = await supabase.rpc("set_user_role", { _user: userId, _role: role, _grant: grant });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Role updated"); qc.invalidateQueries({ queryKey: ["admin-users"] }); },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  if (users.isLoading) return <div className="text-sm text-muted-foreground">Loading users…</div>;

  return (
    <div>
      <h2 className="text-lg font-bold">Users & roles</h2>
      <p className="text-xs text-muted-foreground">Grant or revoke platform roles. Role changes take effect on the user's next page load.</p>
      <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">XP</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Grant role</th>
            </tr>
          </thead>
          <tbody>
            {users.data?.map((u) => (
              <tr key={u.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <div className="font-medium">{u.name}</div>
                  <div className="text-[10px] text-muted-foreground">{u.id.slice(0, 8)}…</div>
                </td>
                <td className="px-4 py-3">{u.xp_points} <span className="text-[10px] text-muted-foreground">· {u.tier}</span></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <Badge key={r} variant="secondary" className="rounded-full text-[10px]">
                        {ROLE_META[r as Role]?.label ?? r}
                        <button
                          className="ml-1 text-muted-foreground hover:text-destructive"
                          onClick={() => grant.mutate({ userId: u.id, role: r as Role, grant: false })}
                        >×</button>
                      </Badge>
                    ))}
                    {u.roles.length === 0 && <span className="text-[10px] text-muted-foreground">citizen (default)</span>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Select onValueChange={(v) => grant.mutate({ userId: u.id, role: v as Role, grant: true })}>
                    <SelectTrigger className="h-8 w-[160px] text-xs"><SelectValue placeholder="Add role…" /></SelectTrigger>
                    <SelectContent>
                      {ALL_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>{ROLE_META[r].label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
