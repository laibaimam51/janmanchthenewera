// Sample content for the school demo. Nothing here is real.
import type { Database } from "@/integrations/supabase/types";

type Enums = Database["public"]["Enums"];
type Ministry = Enums["ministry_type"];

export const DEMO_CHAPTER = "Saket Ward 1";

export const DEMO_CHAPTERS = [
  { name: DEMO_CHAPTER, area_name: "Saket, New Delhi", accent_color: "#185FA5", civic_score: 87.5 },
  { name: "Indiranagar Ward 12", area_name: "Indiranagar, Bengaluru", accent_color: "#1D9E75", civic_score: 79.2 },
  { name: "Andheri West Ward 5", area_name: "Andheri West, Mumbai", accent_color: "#D85A30", civic_score: 71.8 },
  { name: "Salt Lake Sector 3", area_name: "Salt Lake, Kolkata", accent_color: "#7F77DD", civic_score: 64.4 },
];

const [SAKET, INDIRANAGAR, ANDHERI, SALT_LAKE] = DEMO_CHAPTERS.map((c) => c.name);

const CITIZEN = "citizen@demo.janmanch.in";
const PM = "pm@demo.janmanch.in";
const HEAD = "minister@demo.janmanch.in";
const REPORTER = "reporter@demo.janmanch.in";
const ASHA = "asha.resident@demo.janmanch.in";
const IMRAN = "imran.resident@demo.janmanch.in";
const POOJA = "pooja.resident@demo.janmanch.in";
const KARTHIK = "karthik.resident@demo.janmanch.in";
const DIVYA = "divya.resident@demo.janmanch.in";
const SAMEER = "sameer.resident@demo.janmanch.in";
const ANANYA = "ananya.resident@demo.janmanch.in";

// Residents have no login. They only fill the feed and the leaderboard.
export const DEMO_RESIDENTS = [
  { email: ASHA, name: "Asha Verma", chapter: SAKET, xp: 2350 },
  { email: IMRAN, name: "Imran Qureshi", chapter: SAKET, xp: 1420 },
  { email: POOJA, name: "Pooja Nair", chapter: SAKET, xp: 880 },
  { email: KARTHIK, name: "Karthik Rao", chapter: INDIRANAGAR, xp: 5600 },
  { email: DIVYA, name: "Divya Shetty", chapter: INDIRANAGAR, xp: 1980 },
  { email: SAMEER, name: "Sameer Patil", chapter: ANDHERI, xp: 3100 },
  { email: ANANYA, name: "Ananya Bose", chapter: SALT_LAKE, xp: 1250 },
];

// XP for the accounts people log in with.
export const DEMO_ROLE_XP: Record<string, number> = {
  citizen: 650,
  local_pm: 4200,
  ministry_head: 2600,
  student_reporter: 1100,
  city_council: 700,
  super_admin: 300,
};

export const DEMO_BADGES = [
  { email: ASHA, badge: "first_responder" },
  { email: KARTHIK, badge: "first_responder" },
  { email: SAMEER, badge: "first_responder" },
];

type DemoIssue = {
  chapter: string;
  email: string;
  ministry: Ministry;
  title: string;
  description: string;
  original?: string;
  location: string;
  status: Enums["issue_status"];
  priority: Enums["issue_priority"];
  authority: string;
  hoursAgo: number;
  upvotes: number;
};

export const DEMO_ISSUES: DemoIssue[] = [
  // Four recent water reports from three residents. One more from the citizen forms a cluster live.
  { chapter: SAKET, email: ASHA, ministry: "water", title: "No water supply in Block C for two days", description: "Taps in Block C have been dry since Tuesday morning. Families are buying water from private tankers.", original: "Block C mein 2 din se paani nahi aa raha", location: "Block C, Saket", status: "open", priority: "high", authority: "jal_board", hoursAgo: 30, upvotes: 24 },
  { chapter: SAKET, email: IMRAN, ministry: "water", title: "Very low water pressure on Press Enclave Road", description: "Water reaches only the ground floor, and only for about 20 minutes each morning.", original: "pressure bahut kam hai, upar paani nahi chadhta", location: "Press Enclave Road", status: "assigned", priority: "medium", authority: "jal_board", hoursAgo: 22, upvotes: 15 },
  { chapter: SAKET, email: POOJA, ministry: "water", title: "Muddy water coming from household taps", description: "Water has been brown for two mornings. Elderly residents have reported stomach problems.", original: "nal se ganda matmaila paani aa raha hai", location: "Block D, Saket", status: "open", priority: "high", authority: "jal_board", hoursAgo: 14, upvotes: 31 },
  { chapter: SAKET, email: ASHA, ministry: "water", title: "Main pipeline leaking near the Metro gate", description: "Clean water has been flowing onto the road since last night and the road is flooding.", location: "Saket Metro, Gate 2", status: "in_progress", priority: "high", authority: "jal_board", hoursAgo: 8, upvotes: 19 },
  // The rest of the chapter.
  { chapter: SAKET, email: CITIZEN, ministry: "electricity", title: "Street lights not working in Lane 4", description: "The whole lane has been dark after 7 pm for a week, which feels unsafe for students walking home.", original: "gali 4 ki lights ek hafte se band hain", location: "Lane 4, Block B", status: "in_progress", priority: "medium", authority: "bses", hoursAgo: 96, upvotes: 12 },
  { chapter: SAKET, email: CITIZEN, ministry: "infrastructure", title: "Large pothole outside the primary school", description: "Two-wheelers have slipped here twice. The pothole fills with water when it rains.", original: "school ke bahar bada gaddha hai", location: "MCD Primary School, Block A", status: "resolved", priority: "high", authority: "pwd", hoursAgo: 240, upvotes: 42 },
  { chapter: SAKET, email: IMRAN, ministry: "environment", title: "Garbage not collected for four days", description: "The collection point is overflowing and stray animals are spreading the waste.", location: "Community Centre, Block J", status: "resolved", priority: "medium", authority: "mcd", hoursAgo: 190, upvotes: 27 },
  { chapter: SAKET, email: POOJA, ministry: "health", title: "Stagnant water raising dengue risk in the park", description: "Water has been standing near the park entrance for over a week and mosquitoes are increasing.", location: "District Park, North Gate", status: "escalated", priority: "high", authority: "health_dept", hoursAgo: 72, upvotes: 36 },
  { chapter: SAKET, email: ASHA, ministry: "security", title: "Broken CCTV camera at the market crossing", description: "The camera has been offline since the last storm, and there have been two reports of bag snatching.", location: "Saket Market Crossing", status: "assigned", priority: "medium", authority: "police", hoursAgo: 120, upvotes: 11 },
  { chapter: SAKET, email: IMRAN, ministry: "education", title: "No clean drinking water at the government school", description: "The school water filter has been out of order for three weeks.", location: "Government Girls School, Block M", status: "open", priority: "medium", authority: "education_dept", hoursAgo: 150, upvotes: 21 },
  { chapter: SAKET, email: POOJA, ministry: "environment", title: "Fallen tree branches blocking the footpath", description: "Branches from last week's storm block the footpath, so pedestrians are walking on the road.", location: "Block E Park Road", status: "open", priority: "low", authority: "horticulture", hoursAgo: 60, upvotes: 6 },
  // Other chapters.
  { chapter: INDIRANAGAR, email: KARTHIK, ministry: "infrastructure", title: "Open drain cover on 100 Feet Road", description: "The cover has been missing for days and is a risk to pedestrians at night.", location: "100 Feet Road", status: "resolved", priority: "high", authority: "pwd", hoursAgo: 300, upvotes: 58 },
  { chapter: INDIRANAGAR, email: DIVYA, ministry: "electricity", title: "Frequent power cuts every evening", description: "Power has gone off between 7 and 9 pm for a week.", location: "12th Main", status: "in_progress", priority: "medium", authority: "bses", hoursAgo: 80, upvotes: 22 },
  { chapter: INDIRANAGAR, email: KARTHIK, ministry: "environment", title: "Waste burning near the lake", description: "Plastic is being burned in the open each morning, causing heavy smoke.", location: "Ulsoor Lake side", status: "assigned", priority: "high", authority: "mcd", hoursAgo: 50, upvotes: 33 },
  { chapter: ANDHERI, email: SAMEER, ministry: "infrastructure", title: "Waterlogging under the railway bridge", description: "Even light rain floods the underpass and traffic stops for hours.", location: "Andheri Subway", status: "escalated", priority: "high", authority: "pwd", hoursAgo: 110, upvotes: 64 },
  { chapter: ANDHERI, email: SAMEER, ministry: "security", title: "Dark stretch near the station exit", description: "Women commuters avoid this stretch at night because all the lights are out.", location: "Andheri Station, West Exit", status: "resolved", priority: "medium", authority: "police", hoursAgo: 400, upvotes: 47 },
  { chapter: SALT_LAKE, email: ANANYA, ministry: "health", title: "Health camp needed for senior citizens", description: "The nearest clinic is far away and many seniors have missed check-ups.", location: "Sector 3 Community Hall", status: "open", priority: "low", authority: "health_dept", hoursAgo: 130, upvotes: 18 },
  { chapter: SALT_LAKE, email: ANANYA, ministry: "governance", title: "Ward office timings not displayed", description: "Residents make repeat trips because the office hours are not posted.", location: "Ward Office, Sector 3", status: "resolved", priority: "low", authority: "governance", hoursAgo: 500, upvotes: 9 },
];

type DemoPost = {
  chapter: string;
  email: string;
  type: Enums["post_type"];
  ministry?: Ministry;
  content: string;
  hoursAgo: number;
  likes: number;
};

export const DEMO_POSTS: DemoPost[] = [
  { chapter: SAKET, email: PM, type: "announcement", content: "Chapter meeting this Sunday at 10 am in the Community Centre. Agenda: water supply and the school road.", hoursAgo: 5, likes: 28 },
  { chapter: SAKET, email: HEAD, type: "ministry_update", ministry: "water", content: "Jal Board has confirmed a repair team for the Metro Gate 2 pipeline. Work starts tomorrow morning.", hoursAgo: 3, likes: 34 },
  { chapter: SAKET, email: REPORTER, type: "student_report", ministry: "education", content: "Student report: we visited the Block M school. The filter is broken and 400 girls are bringing water from home.", hoursAgo: 26, likes: 41 },
  { chapter: SAKET, email: PM, type: "fund_milestone", ministry: "environment", content: "Green Saket Tree Drive has crossed 70% of its goal. Thank you to all 186 backers!", hoursAgo: 40, likes: 52 },
  { chapter: SAKET, email: ASHA, type: "badge_earned", content: "Asha Verma earned the First Responder badge for raising 5 civic issues.", hoursAgo: 55, likes: 17 },
  { chapter: INDIRANAGAR, email: KARTHIK, type: "badge_earned", content: "Karthik Rao has reached Nagrik Ratna, the first in this chapter!", hoursAgo: 70, likes: 39 },
];

type DemoCampaign = {
  chapter: string;
  email: string;
  ministry: Ministry;
  title: string;
  summary: string;
  description: string;
  target: number;
  raised: number;
  deadlineDays: number;
  status: Enums["campaign_status"];
  pmApproved?: boolean;
  councilApproved?: boolean;
  rejectionReason?: string;
};

export const DEMO_CAMPAIGNS: DemoCampaign[] = [
  { chapter: SAKET, email: HEAD, ministry: "environment", title: "Green Saket Tree Drive", summary: "Plant 500 native trees along Block A to E with tree guards and two years of care.", description: "Funds cover saplings, guards and watering for two years.", target: 150000, raised: 108500, deadlineDays: 25, status: "active", pmApproved: true, councilApproved: true },
  { chapter: SAKET, email: PM, ministry: "education", title: "Clean Water for Block M School", summary: "Install a new filter and water cooler for 400 students at the government girls school.", description: "Includes a filter, a cooler and one year of servicing.", target: 60000, raised: 60000, deadlineDays: -10, status: "completed", pmApproved: true, councilApproved: true },
  { chapter: INDIRANAGAR, email: KARTHIK, ministry: "security", title: "Solar Lights for Dark Lanes", summary: "Add 40 solar street lights on the unlit lanes around 12th Main.", description: "Lights are chosen with residents after a night safety walk.", target: 240000, raised: 91200, deadlineDays: 45, status: "active", pmApproved: true, councilApproved: true },
  { chapter: ANDHERI, email: SAMEER, ministry: "health", title: "Free Senior Health Camp", summary: "A one-day camp with check-ups, eye tests and free medicines for 300 seniors.", description: "Doctors are volunteering. Funds cover medicines and tests.", target: 80000, raised: 0, deadlineDays: 60, status: "approved", pmApproved: true, councilApproved: true },
  // Waiting for review, so approval can be shown live.
  { chapter: SAKET, email: HEAD, ministry: "water", title: "Rainwater Harvesting for Block C", summary: "Build 6 rainwater recharge pits to reduce Block C's dependence on tankers.", description: "Pits are built with Jal Board guidance at shared community spaces.", target: 200000, raised: 0, deadlineDays: 40, status: "pending_review" },
  { chapter: SAKET, email: HEAD, ministry: "infrastructure", title: "Safe Road Outside the Primary School", summary: "Add speed breakers, zebra crossings and signs outside the Block A school.", description: "The design was prepared after a road safety visit with teachers.", target: 95000, raised: 0, deadlineDays: 30, status: "pending_review", pmApproved: true },
  { chapter: SAKET, email: HEAD, ministry: "governance", title: "Ward Notice Board", summary: "Install one digital notice board at the market.", description: "Shows meeting dates and ward updates.", target: 120000, raised: 0, deadlineDays: 35, status: "rejected", rejectionReason: "The cost looks high. Please attach two vendor quotes." },
];
