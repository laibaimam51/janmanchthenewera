# Janmanch Connect

Build a full-stack civic community web application called ""janmanch — a 

local governance and social impact platform for urban Indian neighbourhoods. 

The app connects residents, local chapter leaders (called "Local PM"), 

ministry heads, student reporters, and volunteers to collectively solve 

hyperlocal civic problems, run fundraising campaigns, and gamify community 

participation.

---

TECH STACK

- Frontend: React + TypeScript + Tailwind CSS + shadcn/ui

- Backend: Supabase (PostgreSQL + Auth + Storage + Realtime)

- Payments: Razorpay (UPI, cards, escrow)

- Notifications: Supabase Realtime + browser push

- Maps: Google Maps JavaScript API

- PDF: jsPDF (certificates, reports)

- Auth: Supabase Auth with phone OTP (simulate Aadhaar KYC)

---

CORE DATA MODELS

chapters: id, name, area_name, boundary_geojson, pm_user_id, 

  civic_score, created_at

users: id, name, phone, role (super_admin | city_council | local_pm | 

  ministry_head | citizen | volunteer | student_reporter), 

  chapter_id, xp_points, tier, aadhaar_verified, 

  institution_name (for SR), internship_hours

ministries: id, chapter_id, type (education | water | electricity | 

  health | security | governance | environment | infrastructure), 

  head_user_id

issues: id, chapter_id, ministry_id, raised_by, title, description, 

  photo_url, lat, lng, status (open | assigned | in_progress | 

  escalated | resolved), xp_awarded, created_at, resolved_at, 

  resolution_photo_url

campaigns: id, chapter_id, type (medical | education | infrastructure | 

  event | emergency), title, description, purpose_doc_url, 

  beneficiary_proof_url, target_amount, raised_amount, status 

  (pending_approval | active | funded | closed), pm_approved, 

  ministry_approved, created_at

donations: id, campaign_id, donor_user_id, amount, anonymous, 

  receipt_url, created_at

disbursements: id, campaign_id, amount, purpose, proof_url, 

  approved_by_pm, created_at

fund_ledger: id, chapter_id, campaign_id, type (credit|debit), 

  amount, description, created_at (public, amounts visible)

timeline_posts: id, chapter_id, author_id, post_type 

  (issue_update | fund_milestone | badge_earned | student_report | 

  ministry_update | announcement), content, media_url, ref_id, 

  likes_count, created_at

badges: id, user_id, badge_type, earned_at

xp_transactions: id, user_id, action, points, ref_id, created_at

student_reports: id, reporter_id, chapter_id, ministry_id, title, 

  body, media_url, status (draft | submitted | approved | published), 

  internship_hours_credited, created_at

leaderboard_scores: id, chapter_id, education_score, 

  cleanliness_score, security_score, governance_score, 

  infra_score, participation_score, composite_score, 

  week_of, rank

---

USER ROLES & PERMISSIONS

1. Super Admin — full platform control, approve city councils, 

   configure payment gateway keys

2. City Council — approve/reject PM applications, cross-chapter 

   issue escalation, district leaderboard, broadcast to all chapters

3. Local PM — create chapter, appoint ministry heads, 

   approve/reject campaigns and fund disbursements, 

   publish citizen charter, lead chapter, award bonus XP

4. Ministry Head — manage assigned ministry issues, assign to 

   volunteers, upload resolution evidence, request budget, 

   submit spend receipts

5. Citizen — raise issues (photo + GPS), donate, vote in polls, 

   earn XP, view timeline, refer neighbours, verify resolutions

6. Volunteer — accept task assignments, log hours, upload 

   evidence, earn XP

7. Student Reporter — file field reports with photos/video, 

   assigned beats by PM, PM editorial review workflow, 

   earn XP, auto-generate internship certificate PDF

---

PAGES TO BUILD

/auth — Phone OTP login. Role selection on first login. 

  Simulated Aadhaar verification step (enter 12-digit number, 

  show "verified" after 2 seconds).

/dashboard — Role-aware home. 

  For citizen: XP bar, tier badge, 3 recent timeline posts, 

    quick-raise-issue button, active campaigns.

  For PM: chapter health score, open issues count, 

    pending approvals count, fund balance.

  For student reporter: assigned beat, pending reports, 

    internship hours counter.

/timeline — Chapter social feed. Card per post. 

  Filter by ministry tag. Like button. 

  Each card shows author avatar, role badge, timestamp, 

  content, media thumbnail if present, tag pills.

  Real-time updates via Supabase Realtime.

/issues — Issue list with status filter tabs. 

  Raise issue FAB (floating button). Issue detail modal 

  with photo, GPS map pin, status timeline, comments thread.

/campaigns — Active fundraising campaigns grid. 

  Campaign card: photo, title, progress bar (raised/target), 

  donor count, days remaining, Donate button.

  Campaign detail: purpose doc link, beneficiary info, 

  fund ledger table (all transactions public), milestone log.

  Create campaign form (for PM/ministry head).

  Dual approval flow with PM and ministry head sign-off UI.

/leaderboard — Two tabs: 

  Tab 1 "Chapter ranking" — sorted by composite civic score. 

    Each row: rank, chapter name, score bar, 6 sub-index 

    sparkline dots (colour-coded), trend arrow.

  Tab 2 "Citizens" — top citizens in current chapter sorted 

    by XP. Shows tier badge, top 3 earned badges.

/rewards — My XP card showing current tier with progress bar 

  to next tier. Badge collection grid (earned lit up, 

  unearned greyed out with unlock condition). 

  Seasonal challenges section with progress bars. 

  Redeemable rewards list.

/student-reporter — Beat assignment view, report editor 

  (rich text + photo upload), status tracker 

  (draft → submitted → approved → published), 

  internship log table, download certificate button.

/chapter — Chapter overview: map with boundary, 

  ministry tiles (8 tiles, each showing head name, 

  open issue count, health indicator dot), 

  citizen charter (published document), 

  recent announcements.

/admin/pm — PM dashboard: pending issue approvals, 

  campaign approvals, fund disbursement requests, 

  ministry head management, broadcast composer.

/fund-ledger — Public ledger page. Filter by campaign. 

  Table: date, type (Donation/Disbursement), amount, 

  purpose, verified-by. All rows public.

---

KEY UI COMPONENTS

XP progress bar — horizontal bar with tier label, 

  current XP / next tier XP, tier colour changes 

  (gray → green → blue → purple → amber).

Badge card — icon placeholder (coloured square), 

  badge name, earn condition, earned-at date if unlocked.

Campaign progress card — title, photo, circular progress 

  indicator, raised amount, target, donor count, 

  "Donate" primary button, "Share" secondary.

Issue card — ministry colour dot, title, location string, 

  status pill, time ago, thumbnail photo, citizen name.

Timeline post card — avatar with role-colour ring, 

  name + role, timestamp, content text, media if present, 

  tag pills, like count.

Leaderboard row — rank number, chapter name, 

  score bar, composite score, 6 sub-index dots.

Internship certificate — full-page printable layout: 

  Samaj logo, student name, institution, chapter, 

  beat covered, hours completed, PM signature line, 

  QR code with verification URL.

---

GAMIFICATION LOGIC

XP actions (implement as Supabase Edge Function triggered 

by DB inserts):

- Issue raised and accepted: +50 XP

- Issue resolved (citizen raised it): +100 XP

- Volunteer task completed: +80 XP

- Donation made: +30 XP

- Event attendance (QR check-in): +40 XP

- Poll vote: +15 XP

- Neighbour referral (completes KYC): +60 XP

- 30-day streak: +200 XP

- Student report published: +120 XP

Tier thresholds:

- Saathi: 0–499

- Prahari: 500–1999

- Sevak: 2000–4999

- Nagrik Ratna: 5000–9999

- Jan Neta: 10000+

Badge triggers (auto-awarded by Edge Function):

- First Responder: 5 issues raised

- Clean Crusader: 10 hygiene issues resolved via you

- Flood the Fund: donated to 5 campaigns

- Scholar's Friend: supported 2 education campaigns

- 100 Hours Club: 100 volunteer hours

- Street Journalist (SR): 3 approved reports published

Leaderboard scoring (recalculate weekly via cron):

education_score = (enrolled_children  10 + scholarship_drives  20) / max

cleanliness_score = (hygiene_issues_resolved / raised) * 100

security_score = (security_issues_actioned / raised) * 100

governance_score = (rti_filings  5 + voter_drives  10 + pm_response_rate * 30) / max

infra_score = (infra_sla_met_pct  70 + citizen_rating  30) / 100

participation_score = (active_citizen_pct  40 + poll_turnout  30 + volunteer_hours_norm * 30) / 100

composite = edu0.20 + clean0.20 + sec0.15 + gov0.20 + infra0.15 + part0.10

---

FUND FLOW (simulate Razorpay escrow):

1. Campaign created with purpose doc (PDF upload to Supabase Storage)

2. PM approval flag set → ministry head approval flag set

3. Status flips to "active" only when both flags true

4. Donation creates donations row + increments campaigns.raised_amount

5. Disbursement requires: proof_url uploaded + pm_approved = true

6. fund_ledger row created for every donation and disbursement

7. Remaining funds on close → rolled to chapter emergency_fund balance

8. All ledger rows visible on /fund-ledger with no auth required

---

DESIGN SYSTEM

- Tailwind + shadcn/ui components

- Primary action colour: #185FA5 (blue)

- Success: #1D9E75 (teal-green)  

- Warning: #BA7517 (amber)

- Danger: #A32D2D (red)

- Chapter accent: configurable per chapter (stored in chapters table)

- Font: Inter

- Cards: white bg, 1px border (#e5e7eb), 12px radius, 16px padding

- Ministry type → colour mapping: 

    education=#3B8BD4, water=#1D9E75, electricity=#EF9F27, 

    health=#D85A30, security=#7F77DD, governance=#D4537E, 

    environment=#639922, infrastructure=#888780

- Mobile-first. All pages must work at 375px width.

- Bottom navigation bar on mobile: Home, Timeline, Issues, Leaderboard, Profile

---

SEED DATA

Create seed script with:

- 3 chapters: Masjid Moth, Andrews Ganj, Sadat Nagar

- 1 PM per chapter

- 8 ministry heads (all for Masjid Moth)

- 10 citizen users with varied XP

- 2 student reporters (institution: "BJMC Delhi")

- 5 sample issues in various statuses

- 2 active campaigns (1 medical, 1 infrastructure)

- 20 sample timeline posts

- Sample leaderboard scores showing Masjid Moth in #1

---

STUDENT REPORTER SPECIFIC FLOWS

- On signup, SR selects institution from dropdown (or types name)

- PM assigns "beat" = one ministry type

- SR sees beat-filtered issue tracker + ministry update feed

- Report editor: title, body (rich text), photo upload, 

  linked issue (optional)

- Submitted reports enter PM editorial queue

- On approval, report auto-posts to chapter timeline with byline

- internship_hours credited = 2 per published report

- Certificate generation: jsPDF builds PDF with all report 

  titles, dates, hours, PM name, chapter seal

Build this as a production-quality web app. Use Supabase Row Level 

Security for all tables. Show loading skeletons on data fetch. 

Handle empty states gracefully (e.g. "No issues raised yet — 

be the first to report"). Make all public pages (timeline, 

leaderboard, fund ledger) accessible without login.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://janmanch-connect.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a137c1c5-28a3-4ccb-b80d-dadc9efb164f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
