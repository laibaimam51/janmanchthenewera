import type { JwtPayload } from "@supabase/supabase-js";
import {
  DEMO_BADGES,
  DEMO_CAMPAIGNS,
  DEMO_CHAPTER,
  DEMO_CHAPTERS,
  DEMO_ISSUES,
  DEMO_POSTS,
  DEMO_RESIDENTS,
  DEMO_ROLE_XP,
} from "@/lib/demo-data";

const DEMO_ACCOUNTS = {
  citizen: { email: "citizen@demo.janmanch.in", name: "Riya Citizen" },
  local_pm: { email: "pm@demo.janmanch.in", name: "Arjun Local-PM" },
  ministry_head: { email: "minister@demo.janmanch.in", name: "Neha Ministry-Head" },
  student_reporter: { email: "reporter@demo.janmanch.in", name: "Kabir Reporter" },
  city_council: { email: "council@demo.janmanch.in", name: "Meera Council" },
  super_admin: { email: "admin@demo.janmanch.in", name: "Devi Admin" },
} as const;

type Row = Record<string, unknown>;

interface MockAuthUser {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
  created_at: string;
}

interface MockSession {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
  expires_at: number;
  user: MockAuthUser;
}

interface MockStore {
  users: Array<MockAuthUser & { password?: string }>;
  chapters: Row[];
  ministries: Row[];
  profiles: Row[];
  user_roles: Row[];
  issues: Row[];
  issue_clusters: Row[];
  timeline_posts: Row[];
  post_likes: Row[];
  campaigns: Row[];
  ministry_assignments: Row[];
  badges: Row[];
  xp_transactions: Row[];
  ai_requests: Row[];
  storageDocs: Record<string, { name: string; dataUrl: string }>;
}

const DB_STORAGE_KEY = "janmanch_mock_db_v1";
const SESSION_STORAGE_KEY = "janmanch_mock_session_v1";

function deterministicUuid(prefix: string, index: number): string {
  const hex = index.toString(16).padStart(12, "0");
  return `00000000-0000-4000-${prefix}-${hex}`;
}

function randomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function createMockToken(user: MockAuthUser): string {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = toBase64Url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 86400 * 7,
    }),
  );
  return `${header}.${payload}.mock_signature`;
}

export function decodeMockToken(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(parts[1])) as { sub?: unknown; email?: unknown; exp?: unknown };
    if (typeof parsed.sub !== "string" || !parsed.sub) return null;
    const now = Math.floor(Date.now() / 1000);
    return {
      iss: "https://mock.supabase.co/auth/v1",
      sub: parsed.sub,
      aud: "authenticated",
      exp: typeof parsed.exp === "number" ? parsed.exp : now + 86400,
      iat: now,
      role: "authenticated",
      session_id: "mock-session",
      aal: "aal1" as const,
      amr: [{ method: "password", timestamp: now }],
      is_anonymous: false,
      email: typeof parsed.email === "string" ? parsed.email : undefined,
    };
  } catch {
    return null;
  }
}

function tierFor(xp: number) {
  if (xp >= 10000) return "jan_neta";
  if (xp >= 5000) return "nagrik_ratna";
  if (xp >= 2000) return "sevak";
  if (xp >= 500) return "prahari";
  return "saathi";
}

const MINISTRIES = [
  "education",
  "water",
  "electricity",
  "health",
  "security",
  "governance",
  "environment",
  "infrastructure",
] as const;

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

function createInitialStore(): MockStore {
  const now = new Date().toISOString();

  const chapters: Row[] = DEMO_CHAPTERS.map((c, idx) => ({
    id: deterministicUuid("8001", idx + 1),
    name: c.name,
    area_name: c.area_name,
    accent_color: c.accent_color,
    civic_score: c.civic_score,
    boundary_geojson: null,
    pm_user_id: null,
    created_at: now,
  }));

  const chapterByName = (name: string) => chapters.find((c) => c.name === name)!;

  const ministries: Row[] = [];
  let minIdx = 1;
  for (const ch of chapters) {
    for (const mType of MINISTRIES) {
      const openCount = DEMO_ISSUES.filter(
        (i) => i.chapter === ch.name && i.ministry === mType && i.status !== "resolved",
      ).length;
      ministries.push({
        id: deterministicUuid("8002", minIdx++),
        chapter_id: ch.id,
        type: mType,
        head_user_id: null,
        open_issues_count: openCount,
        created_at: now,
      });
    }
  }

  const ministryByChapterAndType = (chapterName: string, mType: string) => {
    const ch = chapterByName(chapterName);
    return ministries.find((m) => m.chapter_id === ch.id && m.type === mType);
  };

  const roleEntries = Object.entries(DEMO_ACCOUNTS).map(([role, u]) => ({
    email: u.email,
    name: u.name,
    chapter: DEMO_CHAPTER,
    xp: DEMO_ROLE_XP[role] ?? 100,
    role,
  }));

  const allPeople = [
    ...roleEntries,
    ...DEMO_RESIDENTS.map((r) => ({ ...r, role: "citizen" as const })),
  ];

  const users: Array<MockAuthUser & { password?: string }> = [];
  const profiles: Row[] = [];
  const user_roles: Row[] = [];

  allPeople.forEach((p, idx) => {
    const uid = deterministicUuid("8003", idx + 1);
    const ch = chapterByName(p.chapter);
    users.push({
      id: uid,
      email: p.email,
      user_metadata: { name: p.name },
      created_at: now,
    });
    profiles.push({
      id: uid,
      name: p.name,
      avatar_url: null,
      chapter_id: ch.id,
      xp_points: p.xp,
      tier: tierFor(p.xp),
      aadhaar_verified: true,
      institution_name: p.role === "student_reporter" ? "Delhi University" : null,
      internship_hours: p.role === "student_reporter" ? 24 : 0,
      phone: null,
      created_at: now,
      updated_at: now,
    });
    user_roles.push({
      id: deterministicUuid("8004", idx + 1),
      user_id: uid,
      role: p.role,
      chapter_id: ch.id,
      created_at: now,
    });
  });

  const userByEmail = (email: string) => users.find((u) => u.email.toLowerCase() === email.toLowerCase())!;

  const pmUser = userByEmail(DEMO_ACCOUNTS.local_pm.email);
  const councilUser = userByEmail(DEMO_ACCOUNTS.city_council.email);
  const headUser = userByEmail(DEMO_ACCOUNTS.ministry_head.email);

  const saket = chapterByName(DEMO_CHAPTER);
  saket.pm_user_id = pmUser.id;

  const saketWater = ministryByChapterAndType(DEMO_CHAPTER, "water");
  const ministry_assignments: Row[] = [];
  if (saketWater) {
    saketWater.head_user_id = headUser.id;
    ministry_assignments.push({
      id: deterministicUuid("8005", 1),
      chapter_id: saket.id,
      ministry_id: saketWater.id,
      user_id: headUser.id,
      assigned_by: pmUser.id,
      active: true,
      created_at: now,
      updated_at: now,
    });
  }

  const issues: Row[] = DEMO_ISSUES.map((i, idx) => {
    const ch = chapterByName(i.chapter);
    const min = ministryByChapterAndType(i.chapter, i.ministry);
    const raiser = userByEmail(i.email);
    const createdAt = hoursAgo(i.hoursAgo);
    return {
      id: deterministicUuid("8006", idx + 1),
      chapter_id: ch.id,
      ministry_id: min?.id ?? null,
      ministry_type: i.ministry,
      raised_by: raiser.id,
      title: i.title,
      description: i.description,
      original_title: i.original ?? null,
      original_description: null,
      ai_rewritten: Boolean(i.original),
      authority_tag: i.authority,
      photo_url: null,
      location_text: i.location,
      lat: 28.5245,
      lng: 77.2066,
      status: i.status,
      priority: i.priority,
      cluster_id: null,
      upvotes_count: i.upvotes,
      xp_awarded: 50,
      resolution_photo_url: null,
      resolved_at: i.status === "resolved" ? hoursAgo(i.hoursAgo - 48) : null,
      created_at: createdAt,
      updated_at: createdAt,
    };
  });

  const timeline_posts: Row[] = [
    ...DEMO_ISSUES.map((i, idx) => {
      const ch = chapterByName(i.chapter);
      const raiser = userByEmail(i.email);
      const issueRow = issues[idx];
      return {
        id: deterministicUuid("8007", idx + 1),
        chapter_id: ch.id,
        author_id: raiser.id,
        post_type: "issue_update",
        ministry_type: i.ministry,
        ref_id: issueRow.id,
        media_url: null,
        content: `${i.status === "resolved" ? "Issue resolved" : "New issue raised"}: ${i.title}`,
        likes_count: Math.round(i.upvotes / 2),
        created_at: hoursAgo(i.status === "resolved" ? i.hoursAgo - 48 : i.hoursAgo),
      };
    }),
    ...DEMO_POSTS.map((p, idx) => {
      const ch = chapterByName(p.chapter);
      const author = userByEmail(p.email);
      return {
        id: deterministicUuid("8008", idx + 1),
        chapter_id: ch.id,
        author_id: author.id,
        post_type: p.type,
        ministry_type: p.ministry ?? null,
        ref_id: null,
        media_url: null,
        content: p.content,
        likes_count: p.likes,
        created_at: hoursAgo(p.hoursAgo),
      };
    }),
  ];

  const campaigns: Row[] = DEMO_CAMPAIGNS.map((c, idx) => {
    const ch = chapterByName(c.chapter);
    const min = ministryByChapterAndType(c.chapter, c.ministry);
    const creator = userByEmail(c.email);
    return {
      id: deterministicUuid("8009", idx + 1),
      chapter_id: ch.id,
      ministry_id: min?.id ?? null,
      ministry_type: c.ministry,
      created_by: creator.id,
      title: c.title,
      summary: c.summary,
      description: c.description,
      target_amount: c.target,
      raised_amount: c.raised,
      deadline: new Date(Date.now() + c.deadlineDays * 86_400_000).toISOString().slice(0, 10),
      cover_image_url: null,
      purpose_doc_url: null,
      purpose_doc_name: null,
      status: c.status,
      pm_approved_by: c.pmApproved ? pmUser.id : null,
      pm_approved_at: c.pmApproved ? hoursAgo(100) : null,
      council_approved_by: c.councilApproved ? councilUser.id : null,
      council_approved_at: c.councilApproved ? hoursAgo(90) : null,
      rejection_reason: c.rejectionReason ?? null,
      created_at: hoursAgo(120 - idx * 5),
      updated_at: hoursAgo(90 - idx * 5),
    };
  });

  const badges: Row[] = DEMO_BADGES.map((b, idx) => ({
    id: deterministicUuid("800a", idx + 1),
    user_id: userByEmail(b.email).id,
    badge_type: b.badge,
    earned_at: now,
  }));

  return {
    users,
    chapters,
    ministries,
    profiles,
    user_roles,
    issues,
    issue_clusters: [],
    timeline_posts,
    post_likes: [],
    campaigns,
    ministry_assignments,
    badges,
    xp_transactions: [],
    ai_requests: [],
    storageDocs: {},
  };
}

let memoryStore: MockStore | null = null;
let memorySession: MockSession | null = null;
const authListeners = new Set<(event: string, session: MockSession | null) => void>();

function stripUndefined(row: Row): Row {
  const clean: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean;
}

function sanitizeStore(store: MockStore): MockStore {
  if (Array.isArray(store.profiles)) {
    for (const prof of store.profiles) {
      if (typeof prof.name !== "string" || !prof.name.trim()) {
        const matchingUser = store.users?.find((u) => u.id === prof.id);
        const metaName = typeof matchingUser?.user_metadata?.name === "string" ? matchingUser.user_metadata.name : "";
        prof.name = metaName.trim() || matchingUser?.email?.split("@")[0] || "Citizen";
      }
      if (typeof prof.xp_points !== "number" || !Number.isFinite(prof.xp_points)) {
        prof.xp_points = 0;
      }
    }
  }
  return store;
}

function loadStore(): MockStore {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockStore;
        if (parsed && Array.isArray(parsed.chapters) && parsed.chapters.length > 0) {
          memoryStore = sanitizeStore(parsed);
          return memoryStore;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (!memoryStore) {
    memoryStore = createInitialStore();
    saveStore(memoryStore);
  }
  return memoryStore;
}

function saveStore(store: MockStore) {
  memoryStore = store;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function hasActiveMockDemoSession(): boolean {
  if (typeof window === "undefined") return false;
  if (memorySession) return true;
  try {
    return Boolean(window.localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function resetMockStore() {
  const fresh = createInitialStore();
  saveStore(fresh);
  return fresh;
}

function loadSession(): MockSession | null {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockSession;
        memorySession = parsed;
        return parsed;
      }
    } catch {
      // ignore
    }
  }
  return memorySession;
}

function saveSession(session: MockSession | null, event: string) {
  memorySession = session;
  if (typeof window !== "undefined") {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }
  for (const listener of authListeners) {
    try {
      listener(event, session);
    } catch {
      // ignore listener errors
    }
  }
}

type TableName = keyof Omit<MockStore, "users" | "storageDocs">;

function getTable(store: MockStore, table: string): Row[] {
  const key = table as TableName;
  if (key in store && Array.isArray(store[key])) {
    return store[key];
  }
  return [];
}

function attachRelations(store: MockStore, rows: Row[], selectStr?: string): Row[] {
  if (!selectStr || !selectStr.includes("chapters(")) return rows.map((r) => ({ ...r }));
  return rows.map((r) => {
    const ch = store.chapters.find((c) => c.id === r.chapter_id);
    return {
      ...r,
      chapters: ch ? { name: ch.name } : null,
    };
  });
}

type FilterFn = (row: Row) => boolean;

class MockQueryBuilder {
  private table: string;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectCols = "*";
  private selectOpts: { count?: string; head?: boolean } = {};
  private wantsReturn = false;
  private payload: unknown = null;
  private upsertConflict?: string;
  private filters: FilterFn[] = [];
  private orderBy: { col: string; ascending: boolean } | null = null;
  private limitCount: number | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(table: string) {
    this.table = table;
  }

  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    if (this.mode === "insert" || this.mode === "update" || this.mode === "upsert") {
      this.wantsReturn = true;
    } else {
      this.mode = "select";
    }
    this.selectCols = columns;
    if (opts) this.selectOpts = opts;
    return this;
  }

  insert(values: Row | Row[]) {
    this.mode = "insert";
    this.payload = values;
    return this;
  }

  update(values: Row) {
    this.mode = "update";
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], opts?: { onConflict?: string }) {
    this.mode = "upsert";
    this.payload = values;
    this.upsertConflict = opts?.onConflict;
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push((row) => row[col] === val);
    return this;
  }

  neq(col: string, val: unknown) {
    this.filters.push((row) => row[col] !== val);
    return this;
  }

  in(col: string, vals: unknown[]) {
    const set = new Set(vals);
    this.filters.push((row) => set.has(row[col]));
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push((row) => String(row[col] ?? "") >= String(val ?? ""));
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: opts?.ascending ?? true };
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private execute() {
    const store = loadStore();
    const rows = getTable(store, this.table);
    const matches = (r: Row) => this.filters.every((fn) => fn(r));
    const now = new Date().toISOString();

    if (this.mode === "select") {
      let out = rows.filter(matches);
      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        out = [...out].sort((a, b) => {
          const av = a[col];
          const bv = b[col];
          if (typeof av === "number" && typeof bv === "number") {
            return ascending ? av - bv : bv - av;
          }
          const as = String(av ?? "");
          const bs = String(bv ?? "");
          return ascending ? as.localeCompare(bs) : bs.localeCompare(as);
        });
      }
      const totalCount = out.length;
      if (this.limitCount !== null) {
        out = out.slice(0, this.limitCount);
      }
      if (this.selectOpts.head) {
        return { data: null, error: null, count: totalCount };
      }
      const hydrated = attachRelations(store, out, this.selectCols);
      if (this.singleMode === "single") {
        if (hydrated.length === 0) {
          return { data: null, error: { message: "Row not found" }, count: totalCount };
        }
        return { data: hydrated[0], error: null, count: totalCount };
      }
      if (this.singleMode === "maybeSingle") {
        return { data: hydrated[0] ?? null, error: null, count: totalCount };
      }
      return { data: hydrated, error: null, count: totalCount };
    }

    if (this.mode === "insert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const inserted: Row[] = [];
      for (const rawItem of list) {
        const item = stripUndefined(rawItem);
        const row: Row = {
          id: item.id ?? randomUuid(),
          created_at: item.created_at ?? now,
          updated_at: item.updated_at ?? now,
          ...item,
        };
        if (this.table === "issues") {
          row.status = row.status ?? "open";
          row.priority = row.priority ?? "medium";
          row.upvotes_count = row.upvotes_count ?? 0;
          row.xp_awarded = row.xp_awarded ?? 50;
          // Award XP + add timeline post just like DB trigger
          const prof = store.profiles.find((p) => p.id === row.raised_by);
          if (prof) {
            const nextXp = Number(prof.xp_points ?? 0) + 50;
            prof.xp_points = nextXp;
            prof.tier = tierFor(nextXp);
          }
          store.timeline_posts.unshift({
            id: randomUuid(),
            chapter_id: row.chapter_id,
            author_id: row.raised_by,
            post_type: "issue_update",
            ministry_type: row.ministry_type,
            ref_id: row.id,
            media_url: null,
            content: `New issue raised: ${String(row.title ?? "")}`,
            likes_count: 0,
            created_at: now,
          });
        }
        if (this.table === "chapters") {
          row.civic_score = row.civic_score ?? 0;
          row.accent_color = row.accent_color ?? "#185FA5";
          for (const mType of MINISTRIES) {
            store.ministries.push({
              id: randomUuid(),
              chapter_id: row.id,
              type: mType,
              head_user_id: null,
              open_issues_count: 0,
              created_at: now,
            });
          }
        }
        if (this.table === "post_likes") {
          const post = store.timeline_posts.find((p) => p.id === row.post_id);
          if (post) post.likes_count = Number(post.likes_count ?? 0) + 1;
        }
        rows.push(row);
        inserted.push(row);
      }
      saveStore(store);
      if (this.singleMode === "single" || this.singleMode === "maybeSingle") {
        return { data: inserted[0] ?? null, error: null };
      }
      return { data: this.wantsReturn ? inserted : inserted, error: null };
    }

    if (this.mode === "update") {
      const patch = stripUndefined(this.payload as Row);
      const updated: Row[] = [];
      for (const row of rows) {
        if (matches(row)) {
          Object.assign(row, patch, { updated_at: now });
          if (this.table === "issues" && patch.status === "resolved" && !row.resolved_at) {
            row.resolved_at = now;
          }
          if (this.table === "ministry_assignments" && patch.active === false && row.ministry_id) {
            const min = store.ministries.find((m) => m.id === row.ministry_id);
            if (min && min.head_user_id === row.user_id) min.head_user_id = null;
          }
          updated.push({ ...row });
        }
      }
      saveStore(store);
      if (this.singleMode === "single" || this.singleMode === "maybeSingle") {
        return { data: updated[0] ?? null, error: null };
      }
      return { data: updated, error: null };
    }

    if (this.mode === "upsert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const conflictCols = (this.upsertConflict ?? "id").split(",").map((s) => s.trim());
      const out: Row[] = [];
      for (const rawItem of list) {
        const item = stripUndefined(rawItem);
        const existing = rows.find((r) => conflictCols.every((c) => r[c] === item[c]));
        if (existing) {
          Object.assign(existing, item, { updated_at: now });
          if (this.table === "ministry_assignments" && existing.active === true && existing.ministry_id) {
            const min = store.ministries.find((m) => m.id === existing.ministry_id);
            if (min) min.head_user_id = existing.user_id ?? null;
          }
          out.push({ ...existing });
        } else {
          const row: Row = {
            id: item.id ?? randomUuid(),
            created_at: item.created_at ?? now,
            updated_at: now,
            ...item,
          };
          if (this.table === "ministry_assignments" && row.active === true && row.ministry_id) {
            const min = store.ministries.find((m) => m.id === row.ministry_id);
            if (min) min.head_user_id = row.user_id ?? null;
          }
          rows.push(row);
          out.push(row);
        }
      }
      saveStore(store);
      return { data: out, error: null };
    }

    if (this.mode === "delete") {
      const kept: Row[] = [];
      const removed: Row[] = [];
      for (const row of rows) {
        if (matches(row)) {
          if (this.table === "post_likes") {
            const post = store.timeline_posts.find((p) => p.id === row.post_id);
            if (post) post.likes_count = Math.max(0, Number(post.likes_count ?? 1) - 1);
          }
          removed.push(row);
        } else {
          kept.push(row);
        }
      }
      const key = this.table as TableName;
      if (key in store) {
        (store[key] as Row[]) = kept;
      }
      saveStore(store);
      return { data: removed, error: null };
    }

    return { data: null, error: null };
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: ReturnType<MockQueryBuilder["execute"]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

function makeSessionForUser(user: MockAuthUser): MockSession {
  return {
    access_token: createMockToken(user),
    refresh_token: "mock_refresh_token",
    token_type: "bearer",
    expires_in: 86400 * 7,
    expires_at: Math.floor(Date.now() / 1000) + 86400 * 7,
    user,
  };
}

export function createMockSupabaseClient(options?: { isServer?: boolean }) {
  return {
    from(table: string) {
      return new MockQueryBuilder(table);
    },

    async rpc(fnName: string, args?: Record<string, unknown>) {
      const store = loadStore();
      const session = loadSession();
      const activeUserId = session?.user?.id ?? store.users[0]?.id;

      switch (fnName) {
        case "simulate_aadhaar_verification": {
          const prof = store.profiles.find((p) => p.id === activeUserId);
          if (prof) {
            prof.aadhaar_verified = true;
            saveStore(store);
          }
          return { data: null, error: null };
        }
        case "get_issue_coordinates": {
          const issue = store.issues.find((i) => i.id === args?._issue);
          if (!issue || issue.lat == null || issue.lng == null) {
            return { data: [], error: null };
          }
          return { data: [{ lat: issue.lat, lng: issue.lng }], error: null };
        }
        case "pending_campaign_stages": {
          const pending = store.campaigns
            .filter((c) => c.status === "pending_review")
            .map((c) => ({
              id: c.id as string,
              pm_stage_done: Boolean(c.pm_approved_at || c.created_by === store.chapters.find((ch) => ch.id === c.chapter_id)?.pm_user_id),
            }));
          return { data: pending, error: null };
        }
        case "review_campaign": {
          const campaign = store.campaigns.find((c) => c.id === args?._campaign);
          if (!campaign) return { data: null, error: { message: "Campaign not found" } };
          const approve = Boolean(args?._approve);
          const now = new Date().toISOString();
          if (!approve) {
            campaign.status = "rejected";
            campaign.rejection_reason = (args?._reason as string) ?? "Rejected";
            saveStore(store);
            return { data: "rejected", error: null };
          }
          const userRoles = store.user_roles.filter((r) => r.user_id === activeUserId).map((r) => r.role);
          const isCouncil = userRoles.includes("city_council") || userRoles.includes("super_admin");
          if (campaign.pm_approved_at || isCouncil) {
            if (!campaign.pm_approved_at) {
              campaign.pm_approved_at = now;
              campaign.pm_approved_by = activeUserId;
            }
            campaign.council_approved_at = now;
            campaign.council_approved_by = activeUserId;
            campaign.status = "approved";
            saveStore(store);
            return { data: "approved", error: null };
          }
          campaign.pm_approved_at = now;
          campaign.pm_approved_by = activeUserId;
          saveStore(store);
          return { data: "pending_review", error: null };
        }
        case "set_user_role": {
          const targetUser = args?._user as string;
          const role = args?._role as string;
          const grant = args?._grant !== false;
          if (grant) {
            const exists = store.user_roles.some((r) => r.user_id === targetUser && r.role === role);
            if (!exists) {
              store.user_roles.push({
                id: randomUuid(),
                user_id: targetUser,
                role,
                chapter_id: null,
                created_at: new Date().toISOString(),
              });
            }
          } else {
            store.user_roles = store.user_roles.filter((r) => !(r.user_id === targetUser && r.role === role));
          }
          saveStore(store);
          return { data: null, error: null };
        }
        case "consume_ai_quota": {
          return { data: true, error: null };
        }
        case "refund_ai_quota": {
          return { data: null, error: null };
        }
        default:
          return { data: null, error: null };
      }
    },

    storage: {
      from(_bucket: string) {
        return {
          async upload(path: string, file: File) {
            const store = loadStore();
            const dataUrl =
              typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
                ? URL.createObjectURL(file)
                : "";
            store.storageDocs[path] = { name: file.name, dataUrl };
            saveStore(store);
            return { data: { path }, error: null };
          },
          async createSignedUrl(path: string, _expiresIn: number) {
            const store = loadStore();
            const entry = store.storageDocs[path];
            return {
              data: { signedUrl: entry?.dataUrl || `#mock-doc-${encodeURIComponent(path)}` },
              error: null,
            };
          },
          async remove(paths: string[]) {
            const store = loadStore();
            for (const p of paths) delete store.storageDocs[p];
            saveStore(store);
            return { data: paths, error: null };
          },
        };
      },
    },

    channel(_name: string) {
      const ch = {
        on() {
          return ch;
        },
        subscribe() {
          return ch;
        },
      };
      return ch;
    },

    removeChannel(_channel: unknown) {
      return Promise.resolve("ok");
    },

    auth: {
      async getSession() {
        return { data: { session: options?.isServer ? null : loadSession() }, error: null };
      },

      onAuthStateChange(callback: (event: string, session: MockSession | null) => void) {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },

      async signUp({
        email,
        password,
        options: signUpOpts,
      }: {
        email: string;
        password: string;
        options?: { data?: { name?: string } };
      }) {
        const store = loadStore();
        const normalized = email.trim().toLowerCase();
        let user = store.users.find((u) => u.email.toLowerCase() === normalized);
        const now = new Date().toISOString();
        if (!user) {
          const uid = randomUuid();
          const name = signUpOpts?.data?.name ?? normalized.split("@")[0];
          user = {
            id: uid,
            email: normalized,
            password,
            user_metadata: { name },
            created_at: now,
          };
          store.users.push(user);
          store.profiles.push({
            id: uid,
            name,
            avatar_url: null,
            chapter_id: store.chapters[0]?.id ?? null,
            xp_points: 0,
            tier: "saathi",
            aadhaar_verified: false,
            institution_name: null,
            internship_hours: 0,
            phone: null,
            created_at: now,
            updated_at: now,
          });
          store.user_roles.push({
            id: randomUuid(),
            user_id: uid,
            role: "citizen",
            chapter_id: store.chapters[0]?.id ?? null,
            created_at: now,
          });
          saveStore(store);
        }
        const session = makeSessionForUser(user);
        saveSession(session, "SIGNED_IN");
        return { data: { user, session }, error: null };
      },

      async signInWithPassword({ email }: { email: string; password: string }) {
        const store = loadStore();
        const normalized = email.trim().toLowerCase();
        let user = store.users.find((u) => u.email.toLowerCase() === normalized);
        if (!user) {
          const demoRole = Object.entries(DEMO_ACCOUNTS).find(
            ([, meta]) => meta.email.toLowerCase() === normalized,
          );
          if (demoRole) {
            // Re-seed if missing
            const fresh = resetMockStore();
            user = fresh.users.find((u) => u.email.toLowerCase() === normalized);
          }
        }
        if (!user) {
          return { data: { user: null, session: null }, error: { message: "Invalid email or password" } };
        }
        const session = makeSessionForUser(user);
        saveSession(session, "SIGNED_IN");
        return { data: { user, session }, error: null };
      },

      async signOut() {
        saveSession(null, "SIGNED_OUT");
        return { error: null };
      },

      async getClaims(token: string) {
        const decoded = decodeMockToken(token);
        if (!decoded) return { data: null, error: { message: "Invalid token" } };
        return { data: { claims: decoded }, error: null };
      },

      admin: {
        async listUsers() {
          const store = loadStore();
          return { data: { users: store.users }, error: null };
        },
        async createUser({
          email,
          user_metadata,
        }: {
          email: string;
          password?: string;
          email_confirm?: boolean;
          user_metadata?: Record<string, unknown>;
        }) {
          const store = loadStore();
          const now = new Date().toISOString();
          const user: MockAuthUser = {
            id: randomUuid(),
            email: email.toLowerCase(),
            user_metadata: user_metadata ?? {},
            created_at: now,
          };
          store.users.push(user);
          saveStore(store);
          return { data: { user }, error: null };
        },
        async updateUserById(id: string, attrs: { password?: string }) {
          const store = loadStore();
          const user = store.users.find((u) => u.id === id);
          if (user && attrs.password) user.password = attrs.password;
          saveStore(store);
          return { data: { user: user ?? null }, error: null };
        },
      },
    },
  };
}

export function finalizeMockIssue(issueId: string, priority?: "high" | "medium" | "low") {
  const store = loadStore();
  const issue = store.issues.find((i) => i.id === issueId);
  if (!issue) return { clustered: false };
  if (priority) {
    issue.priority = priority;
  }
  const sinceMs = Date.now() - 48 * 3_600_000;
  const siblings = store.issues.filter(
    (s) =>
      s.chapter_id === issue.chapter_id &&
      s.ministry_type === issue.ministry_type &&
      s.status !== "resolved" &&
      new Date(String(s.created_at ?? 0)).getTime() >= sinceMs,
  );
  const residents = new Set(siblings.map((s) => s.raised_by)).size;
  if (siblings.length >= 5 && residents >= 3) {
    const now = new Date().toISOString();
    let clusterId = siblings.find((s) => s.cluster_id)?.cluster_id as string | undefined;
    if (clusterId) {
      const existing = store.issue_clusters.find((c) => c.id === clusterId);
      if (existing) {
        existing.issues_count = siblings.length;
        existing.updated_at = now;
      }
    } else {
      clusterId = randomUuid();
      store.issue_clusters.push({
        id: clusterId,
        chapter_id: issue.chapter_id,
        ministry_type: issue.ministry_type,
        authority_tag: issue.authority_tag ?? null,
        title: `${siblings.length} reports: ${String(issue.title ?? "")}`,
        summary: `Cluster of ${siblings.length} similar reports in the last 48h.`,
        issues_count: siblings.length,
        priority: "high",
        created_at: now,
        updated_at: now,
      });
    }
    for (const s of siblings) {
      s.cluster_id = clusterId;
      s.priority = "high";
    }
    saveStore(store);
    return { clustered: true, clusterId, count: siblings.length };
  }
  saveStore(store);
  return { clustered: false, count: siblings.length };
}
