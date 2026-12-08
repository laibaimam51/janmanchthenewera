# Plan — Landing, Admin, Demo Roles & Portfolios

This turn ships three tightly-scoped pieces plus a clear map of what's still outstanding from the original spec.

## 1. Awesome landing page (`/`)

Replace the current placeholder home with a bold, editorial civic-tech landing:

- Sticky top nav with logo (जनमंच), links (How it works, Chapters, Leaderboard, Timeline, Sign in) and a primary "Join your chapter" CTA.
- Hero: two-column split with a strong headline ("Your street. Your ministry. Your janmanch."), sub-copy, dual CTAs (Explore timeline / Sign in). Right side: layered "civic feed" mock cards (issue raised, campaign funded, XP earned) with subtle motion.
- Trust strip: chapter count, issues resolved, funds raised (pulled live from Supabase counts; fallback to seeded numbers).
- "How it works" — 4 steps (Join chapter → Raise issue → Chapter acts → Earn XP & tier).
- Ministries grid — 8 ministry tiles using the existing color tokens.
- Roles section — cards for Citizen, Local PM, Ministry Head, Student Reporter, City Council, Admin, each with one-line responsibility.
- Live "Recent activity" strip pulling latest 3 timeline posts.
- Leaderboard teaser (top 3 chapters).
- Footer with sitemap, robots hint, and a small "Demo logins" block linking to `/auth?demo=1`.
- SEO: real `head()` title/description, og:title/og:description/og:type, twitter card, hero cover image as og:image.

## 2. Demo login + role ACL

- `/auth` gets a "Demo logins" panel (visible when `?demo=1` or always as a collapsed section) with one-click sign-in as each role: Citizen, Local PM, Ministry Head, Student Reporter, City Council, Admin.
- Seed six demo auth users via migration (fixed emails like `citizen@demo.janmanch.in`, password `[removed]`), each pre-assigned the right role in `user_roles` and a profile in a demo chapter. Ministry Head gets a portfolio (see §3).
- Central ACL helper `src/lib/acl.ts` exporting `can(role, action)` and a `useRole()` hook wrapping `user_roles`. Actions: `issue.moderate`, `issue.assignMinistry`, `campaign.approvePM`, `campaign.approveCouncil`, `portfolio.assign`, `admin.access`, `report.publish`.
- `<RoleGate role={...} />` component to conditionally render controls.
- Bottom nav + top bar surface role-specific entries (Admin link for admin, Govern link for PM, Portfolio link for Ministry Head).

## 3. Local PM governance + portfolio assignment

- New table `ministry_assignments` (chapter_id, ministry_id, user_id, assigned_by, assigned_at, active) with RLS: PM of that chapter can insert/update; anyone can read active assignments.
- `/govern` (PM only): lists chapter issues with moderation controls — change status (open → in_progress → resolved / rejected), reassign ministry, pin to timeline. Uses existing `issues` RLS extended so PMs can update issues in their chapter.
- `/govern/portfolios` (PM only): assign a Ministry Head user to each of the 8 ministries in the chapter. Simple picker from chapter members with `ministry_head` role.
- Migration: extend `issues` UPDATE policy to allow PM of chapter; add `is_pm_of(chapter_id)` security-definer helper.

## 4. Admin console (`/admin`)

Admin-only (`has_role(uid, 'admin')`). Tabs:
- **Overview** — counts of users, chapters, issues (by status), campaigns (by status).
- **Users** — list profiles + roles, promote/demote role (calls a `set_user_role` security-definer RPC that only admins can execute).
- **Chapters & Ministries** — CRUD chapters, view ministry rollups.
- **Moderation queue** — pending campaigns awaiting council approval, flagged issues.
- Route gated in `beforeLoad` via router auth context + `has_role`.

## 5. Pending from the original spec (not built this turn)

Tracked so we can pick them off in follow-ups:

- **Campaigns & funds**: campaign list/detail pages, dual approval flow (PM + Council), donations (stubbed), fund ledger public page, disbursements.
- **Student Reporter**: report submission, PM approval, auto internship_hours crediting, jsPDF certificate generator.
- **Payments**: real Razorpay wiring (currently stubbed by decision).
- **Maps**: Google Maps issue pins + chapter boundary polygons (needs your key).
- **Leaderboard cron / civic score math**: nightly recompute of chapter civic score, tier promotions, badge sweeps.
- **Realtime everywhere**: timeline is live; extend to issues + campaigns.
- **Notifications**: in-app + email digests.
- **Search & filters**: global search across issues/campaigns/reports.
- **Accessibility & i18n**: Hindi/English toggle, ARIA pass.
- **Edge functions**: webhook receivers, scheduled jobs.

## Technical notes

- Migration order: create `ministry_assignments` + `set_user_role` RPC + `is_pm_of` helper + extended issues policies + demo users (via `auth.admin` isn't available in migrations — instead seed profiles+roles for existing demo UUIDs and rely on a one-time signup script triggered from `/auth` demo buttons that calls `supabase.auth.signUp` if the account doesn't exist, else `signInWithPassword`).
- Landing page uses existing tokens in `src/styles.css`; adds one hero image via imagegen.
- No business-logic changes to existing citizen flows.

Ready to build on approval.
