import { createServerFn } from "@tanstack/react-start";
import { DEMO_USERS, demoLoginEnabled } from "@/lib/demo-login.functions";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

const tierFor = (xp: number) =>
  xp >= 10000 ? ("jan_neta" as const)
    : xp >= 5000 ? ("nagrik_ratna" as const)
    : xp >= 2000 ? ("sevak" as const)
    : xp >= 500 ? ("prahari" as const)
    : ("saathi" as const);

/** Replaces everything owned by @demo.janmanch.in accounts with fresh sample content. */
export const resetDemoData = createServerFn({ method: "POST" }).handler(async () => {
  if (!demoLoginEnabled()) throw new Error("Demo login is disabled");

  const data = await import("@/lib/demo-data");
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { issues: data.DEMO_ISSUES.length, campaigns: data.DEMO_CAMPAIGNS.length };
  }

  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const check = <T extends { error: { message: string } | null }>(res: T) => {
    if (res.error) throw new Error(res.error.message);
    return res;
  };

  // ---- Chapters ----
  const names = data.DEMO_CHAPTERS.map((c) => c.name);
  const found = check(await db.from("chapters").select("id,name").in("name", names)).data ?? [];
  const missing = data.DEMO_CHAPTERS.filter((c) => !found.some((f) => f.name === c.name));
  if (missing.length) check(await db.from("chapters").insert(missing));
  const chapters = check(await db.from("chapters").select("id,name").in("name", names)).data ?? [];
  const chapterId = (name: string) => chapters.find((c) => c.name === name)!.id;
  const chapterIds = chapters.map((c) => c.id);
  await Promise.all(
    data.DEMO_CHAPTERS.map(async (c) =>
      check(await db.from("chapters").update({ civic_score: c.civic_score }).eq("id", chapterId(c.name))),
    ),
  );

  // ---- People ----
  const roleUsers = Object.entries(DEMO_USERS).map(([role, u]) => ({
    email: u.email,
    name: u.name,
    chapter: data.DEMO_CHAPTER,
    xp: data.DEMO_ROLE_XP[role],
    role: role as keyof typeof DEMO_USERS,
  }));
  const cast = [...roleUsers, ...data.DEMO_RESIDENTS];
  const listed = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw listed.error;
  const ids = new Map<string, string>();
  for (const person of cast) {
    const existing = listed.data.users.find((u) => u.email?.toLowerCase() === person.email);
    if (existing) {
      ids.set(person.email, existing.id);
      continue;
    }
    const created = await db.auth.admin.createUser({
      email: person.email,
      password: `${crypto.randomUUID()}Aa1!`,
      email_confirm: true,
      user_metadata: { name: person.name },
    });
    if (created.error) throw created.error;
    ids.set(person.email, created.data.user.id);
  }
  const userId = (email: string) => ids.get(email)!;
  const castIds = [...ids.values()];

  // ---- Clear old sample content, including anything added during a rehearsal ----
  check(await db.from("issue_clusters").delete().in("chapter_id", chapterIds));
  check(await db.from("issues").delete().in("raised_by", castIds));
  check(await db.from("timeline_posts").delete().in("author_id", castIds));
  check(await db.from("campaigns").delete().in("created_by", castIds));
  check(await db.from("ministry_assignments").delete().in("user_id", castIds));
  check(await db.from("badges").delete().in("user_id", castIds));
  check(await db.from("ai_requests").delete().in("user_id", castIds));

  // ---- Issues. Triggers add XP and timeline posts, which are replaced below. ----
  const ministries =
    check(await db.from("ministries").select("id,chapter_id,type").in("chapter_id", chapterIds)).data ?? [];
  const ministryId = (chapter: string, type: string) =>
    ministries.find((m) => m.chapter_id === chapterId(chapter) && m.type === type)?.id ?? null;
  const issues =
    check(
      await db
        .from("issues")
        .insert(
          data.DEMO_ISSUES.map((i) => ({
            chapter_id: chapterId(i.chapter),
            ministry_id: ministryId(i.chapter, i.ministry),
            ministry_type: i.ministry,
            raised_by: userId(i.email),
            title: i.title,
            description: i.description,
            original_title: i.original ?? null,
            ai_rewritten: !!i.original,
            location_text: i.location,
            status: i.status,
            priority: i.priority,
            authority_tag: i.authority,
            upvotes_count: i.upvotes,
            created_at: hoursAgo(i.hoursAgo),
            resolved_at: i.status === "resolved" ? hoursAgo(i.hoursAgo - 48) : null,
          })),
        )
        .select("id,title"),
    ).data ?? [];
  check(await db.from("timeline_posts").delete().in("ref_id", issues.map((i) => i.id)));

  // ---- Timeline ----
  const issueId = (title: string) => issues.find((i) => i.title === title)!.id;
  check(
    await db.from("timeline_posts").insert([
      ...data.DEMO_ISSUES.map((i) => ({
        chapter_id: chapterId(i.chapter),
        author_id: userId(i.email),
        post_type: "issue_update" as const,
        ministry_type: i.ministry,
        ref_id: issueId(i.title),
        content: `${i.status === "resolved" ? "Issue resolved" : "New issue raised"}: ${i.title}`,
        likes_count: Math.round(i.upvotes / 2),
        created_at: hoursAgo(i.status === "resolved" ? i.hoursAgo - 48 : i.hoursAgo),
      })),
      ...data.DEMO_POSTS.map((p) => ({
        chapter_id: chapterId(p.chapter),
        author_id: userId(p.email),
        post_type: p.type,
        ministry_type: p.ministry ?? null,
        content: p.content,
        likes_count: p.likes,
        created_at: hoursAgo(p.hoursAgo),
      })),
    ]),
  );

  // ---- Campaigns ----
  const pm = userId(DEMO_USERS.local_pm.email);
  const council = userId(DEMO_USERS.city_council.email);
  check(
    await db.from("campaigns").insert(
      data.DEMO_CAMPAIGNS.map((c) => ({
        chapter_id: chapterId(c.chapter),
        ministry_id: ministryId(c.chapter, c.ministry),
        ministry_type: c.ministry,
        created_by: userId(c.email),
        title: c.title,
        summary: c.summary,
        description: c.description,
        target_amount: c.target,
        raised_amount: c.raised,
        deadline: new Date(Date.now() + c.deadlineDays * 86_400_000).toISOString().slice(0, 10),
        status: c.status,
        pm_approved_by: c.pmApproved ? pm : null,
        pm_approved_at: c.pmApproved ? hoursAgo(100) : null,
        council_approved_by: c.councilApproved ? council : null,
        council_approved_at: c.councilApproved ? hoursAgo(90) : null,
        rejection_reason: c.rejectionReason ?? null,
      })),
    ),
  );

  // ---- Profiles, roles and leaders. XP is set last because triggers changed it above. ----
  // Clearing the XP log also lets the citizen earn XP for a new issue during the demo.
  check(await db.from("xp_transactions").delete().in("user_id", castIds));
  check(
    await db.from("profiles").upsert(
      cast.map((p) => ({
        id: userId(p.email),
        name: p.name,
        chapter_id: chapterId(p.chapter),
        aadhaar_verified: true,
        xp_points: p.xp,
        tier: tierFor(p.xp),
      })),
      { onConflict: "id" },
    ),
  );
  check(
    await db.from("user_roles").upsert(
      roleUsers.map((u) => ({ user_id: userId(u.email), role: u.role })),
      { onConflict: "user_id,role" },
    ),
  );
  check(
    await db.from("badges").insert(data.DEMO_BADGES.map((b) => ({ user_id: userId(b.email), badge_type: b.badge }))),
  );
  check(await db.from("chapters").update({ pm_user_id: pm }).eq("id", chapterId(data.DEMO_CHAPTER)));

  const head = userId(DEMO_USERS.ministry_head.email);
  const water = ministryId(data.DEMO_CHAPTER, "water");
  if (water) {
    check(
      await db.from("ministry_assignments").insert({
        chapter_id: chapterId(data.DEMO_CHAPTER),
        ministry_id: water,
        user_id: head,
        assigned_by: pm,
      }),
    );
    check(await db.from("ministries").update({ head_user_id: head }).eq("id", water));
  }

  await Promise.all(
    ministries.map(async (m) => {
      const name = chapters.find((c) => c.id === m.chapter_id)!.name;
      const open = data.DEMO_ISSUES.filter(
        (i) => i.chapter === name && i.ministry === m.type && i.status !== "resolved",
      ).length;
      check(await db.from("ministries").update({ open_issues_count: open }).eq("id", m.id));
    }),
  );

  return { issues: issues.length, campaigns: data.DEMO_CAMPAIGNS.length };
});
