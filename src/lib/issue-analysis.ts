const PRIORITIES = ["high", "medium", "low"] as const;
const MINISTRIES = [
  "water", "infrastructure", "electricity", "environment",
  "security", "health", "education", "governance",
] as const;

type Priority = (typeof PRIORITIES)[number];
type Ministry = (typeof MINISTRIES)[number];

const DEFAULT_AUTHORITY = {
  water: "jal_board",
  infrastructure: "pwd",
  electricity: "bses",
  environment: "mcd",
  security: "police",
  health: "health_dept",
  education: "education_dept",
  governance: "governance",
} as const;

type Authority = (typeof DEFAULT_AUTHORITY)[Ministry] | "horticulture";

const AUTHORITIES: readonly string[] = [...Object.values(DEFAULT_AUTHORITY), "horticulture"];

export type IssueAnalysis = {
  rewritten_title: string;
  rewritten_description: string;
  priority: Priority;
  authority_tag: Authority;
  ministry_type: Ministry;
  reason: string;
};

const clean = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  list.includes(value as T);

/** Makes AI output safe to show and store. Unknown values get a sensible default. */
export function normalizeAnalysis(raw: unknown, text: string, ministryHint?: string): IssueAnalysis {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid response");
  }
  const r = raw as Record<string, unknown>;

  const ministry: Ministry = isOneOf(MINISTRIES, r.ministry_type)
    ? r.ministry_type
    : isOneOf(MINISTRIES, ministryHint)
      ? ministryHint
      : "governance";

  return {
    rewritten_title: (clean(r.rewritten_title) || text.trim().slice(0, 100)).slice(0, 140),
    rewritten_description: clean(r.rewritten_description) || text.trim(),
    priority: isOneOf(PRIORITIES, r.priority) ? r.priority : "medium",
    authority_tag: AUTHORITIES.includes(r.authority_tag as string)
      ? (r.authority_tag as Authority)
      : DEFAULT_AUTHORITY[ministry],
    ministry_type: ministry,
    reason: clean(r.reason) || "auto",
  };
}

const RETRYABLE_STATUSES = [500, 502, 503, 504];

/** Tries each model in turn when the provider is temporarily failing. Timeouts are not retried. */
export async function requestWithRetry(
  models: readonly string[],
  send: (model: string) => Promise<Response>,
  retryDelayMs = 1000,
): Promise<Response> {
  for (let i = 0; ; i++) {
    const isLast = i === models.length - 1;
    try {
      const res = await send(models[i]);
      if (isLast || !RETRYABLE_STATUSES.includes(res.status)) return res;
      await res.body?.cancel();
    } catch (err) {
      const name = (err as Error).name;
      if (isLast || name === "TimeoutError" || name === "AbortError") throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  }
}
