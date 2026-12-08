export type Role =
  | "super_admin"
  | "city_council"
  | "local_pm"
  | "ministry_head"
  | "citizen"
  | "volunteer"
  | "student_reporter";

export type Action =
  | "admin.access"
  | "govern.access"
  | "portfolio.assign"
  | "issue.moderate"
  | "issue.assignMinistry"
  | "campaign.approvePM"
  | "campaign.approveCouncil"
  | "campaign.create"
  | "report.publish"
  | "report.approve";

const MATRIX: Record<Action, Role[]> = {
  "admin.access": ["super_admin"],
  "govern.access": ["local_pm", "super_admin"],
  "portfolio.assign": ["local_pm", "super_admin"],
  "issue.moderate": ["local_pm", "ministry_head", "super_admin"],
  "issue.assignMinistry": ["local_pm", "super_admin"],
  "campaign.approvePM": ["local_pm", "super_admin"],
  "campaign.approveCouncil": ["city_council", "super_admin"],
  "campaign.create": ["local_pm", "ministry_head", "super_admin"],
  "report.publish": ["student_reporter"],
  "report.approve": ["local_pm", "super_admin"],
};

export function can(roles: Role[] | undefined | null, action: Action): boolean {
  if (!roles?.length) return false;
  const allowed = MATRIX[action] ?? [];
  return roles.some((r) => allowed.includes(r));
}

export const ROLE_META: Record<Role, { label: string; blurb: string; color: string }> = {
  super_admin: { label: "Super Admin", blurb: "Platform-wide moderation & user roles.", color: "#0F172A" },
  city_council: { label: "City Council", blurb: "Second-tier fund approval & oversight.", color: "#7F77DD" },
  local_pm: { label: "Local PM", blurb: "Runs the chapter — assigns portfolios & moderates issues.", color: "#D85A30" },
  ministry_head: { label: "Ministry Head", blurb: "Owns a portfolio (water, health, infra…) in a chapter.", color: "#1D9E75" },
  citizen: { label: "Citizen", blurb: "Raises issues, upvotes, earns XP & badges.", color: "#3B8BD4" },
  volunteer: { label: "Volunteer", blurb: "Picks up chapter tasks & campaigns.", color: "#EF9F27" },
  student_reporter: { label: "Student Reporter", blurb: "Publishes reports; earns internship hours.", color: "#639922" },
};
