export type MinistryType =
  | "education" | "water" | "electricity" | "health"
  | "security" | "governance" | "environment" | "infrastructure";

// Exact coordinates are not readable by clients. See get_issue_coordinates().
export const ISSUE_PUBLIC_COLUMNS =
  "id,chapter_id,ministry_id,ministry_type,raised_by,title,description,photo_url,location_text,status,xp_awarded,resolution_photo_url,resolved_at,created_at,updated_at,priority,original_title,ai_rewritten,authority_tag,cluster_id,upvotes_count";

export type UserTier = "saathi" | "prahari" | "sevak" | "nagrik_ratna" | "jan_neta";

export const MINISTRY_COLORS: Record<MinistryType, string> = {
  education: "#3B8BD4",
  water: "#1D9E75",
  electricity: "#EF9F27",
  health: "#D85A30",
  security: "#7F77DD",
  governance: "#D4537E",
  environment: "#639922",
  infrastructure: "#888780",
};

export const MINISTRY_LABELS: Record<MinistryType, string> = {
  education: "Education",
  water: "Water",
  electricity: "Electricity",
  health: "Health",
  security: "Security",
  governance: "Governance",
  environment: "Environment",
  infrastructure: "Infrastructure",
};

export const TIERS: { key: UserTier; label: string; min: number; max: number }[] = [
  { key: "saathi", label: "Saathi", min: 0, max: 500 },
  { key: "prahari", label: "Prahari", min: 500, max: 2000 },
  { key: "sevak", label: "Sevak", min: 2000, max: 5000 },
  { key: "nagrik_ratna", label: "Nagrik Ratna", min: 5000, max: 10000 },
  { key: "jan_neta", label: "Jan Neta", min: 10000, max: 25000 },
];

export function tierInfo(xp: number) {
  const current = TIERS.find((t) => xp < t.max) ?? TIERS[TIERS.length - 1];
  const next = TIERS[TIERS.indexOf(current) + 1];
  const pct = Math.min(100, Math.round(((xp - current.min) / (current.max - current.min)) * 100));
  return { current, next, pct };
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  city_council: "City Council",
  local_pm: "Local PM",
  ministry_head: "Ministry Head",
  citizen: "Citizen",
  volunteer: "Volunteer",
  student_reporter: "Student Reporter",
};

export const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  escalated: "Escalated",
  resolved: "Resolved",
};

export const STATUS_COLORS: Record<string, string> = {
  open: "#BA7517",
  assigned: "#185FA5",
  in_progress: "#3B8BD4",
  escalated: "#A32D2D",
  resolved: "#1D9E75",
};
