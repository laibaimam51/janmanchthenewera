import type { MinistryType } from "./janmanch";

export type AuthorityKey =
  | "jal_board"
  | "pwd"
  | "bses"
  | "mcd"
  | "police"
  | "horticulture"
  | "health_dept"
  | "education_dept"
  | "governance";

export const AUTHORITY_META: Record<AuthorityKey, { label: string; color: string; ministry: MinistryType }> = {
  jal_board:      { label: "Jal Board",       color: "#2563EB", ministry: "water" },
  pwd:            { label: "PWD",             color: "#F59E0B", ministry: "infrastructure" },
  bses:           { label: "BSES / Tata Power", color: "#EAB308", ministry: "electricity" },
  mcd:            { label: "MCD",             color: "#78350F", ministry: "environment" },
  police:         { label: "Local Police",    color: "#DC2626", ministry: "security" },
  horticulture:   { label: "Horticulture Dept", color: "#16A34A", ministry: "environment" },
  health_dept:    { label: "Health Dept",     color: "#DB2777", ministry: "health" },
  education_dept: { label: "Education Dept",  color: "#3B82F6", ministry: "education" },
  governance:     { label: "Governance Cell", color: "#7F77DD", ministry: "governance" },
};

export function authorityForMinistry(m: MinistryType): AuthorityKey {
  const found = (Object.entries(AUTHORITY_META) as [AuthorityKey, typeof AUTHORITY_META[AuthorityKey]][])
    .find(([, meta]) => meta.ministry === m);
  return found ? found[0] : "governance";
}
