import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  normalizeAnalysis,
  requestWithRetry,
  type IssueAnalysis as NormalizedAnalysis,
} from "@/lib/issue-analysis";

const Input = z.object({
  text: z.string().min(3).max(2000),
  ministryHint: z.string().optional(),
});

export type IssueAnalysis = NormalizedAnalysis & { signature: string };

const PRIORITY_WINDOW_MS = 10 * 60 * 1000;

/** Binds an AI priority to this user and text, so the client cannot pick its own. */
async function signPriority(userId: string, text: string, priority: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "janmanch-local-mock-secret";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(`${userId}:${priority}:${text}`));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Shared by all attempts, so a citizen never waits longer than this.
const AI_TIMEOUT_MS = 30_000;
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const LOVABLE_MODELS = ["google/gemini-2.5-flash", "google/gemini-2.5-flash"];
const AI_DAILY_LIMIT = 30;

const SYSTEM = `You are a civic-issue analyst for janmanch, a hyperlocal Indian governance app.
Input is a resident complaint in Hindi, English, or Hinglish (mixed).
Return STRICT JSON only, matching this schema:
{
  "rewritten_title": string (<=120 chars, formal English, action-oriented, no emojis),
  "rewritten_description": string (2-4 sentences in clear English),
  "priority": "high" | "medium" | "low",
  "authority_tag": one of ["jal_board","pwd","bses","mcd","police","horticulture","health_dept","education_dept","governance"],
  "ministry_type": one of ["water","infrastructure","electricity","environment","security","health","education","governance"],
  "reason": short one-line justification for the priority
}
Priority rules:
- high: immediate risk to life/safety/health, no water/power for a whole area, sewage overflow, fire, crime in progress, medical emergency, structural collapse
- medium: significant disruption but not life-threatening (potholes, broken streetlight, garbage pile, intermittent supply)
- low: routine maintenance / cosmetic / suggestions
Authority mapping: water->jal_board, roads/potholes/footpath/drainage->pwd, electricity->bses, garbage/waste->mcd, crime/security->police, parks/trees->horticulture, hospital/disease->health_dept, school->education_dept, other->governance.`;

export const analyzeIssue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<IssueAnalysis> => {
    // A Gemini key is used when set (local dev). Lovable deployments keep using the gateway.
    const geminiKey = process.env.GEMINI_API_KEY;
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!geminiKey && !lovableKey) {
      const lower = data.text.toLowerCase();
      const urgent = /no water|paani nahi|leak|burst|sewage|fire|danger|accident|shock|spark|unsafe|crime|snatch|dengue|muddy|ganda/i.test(lower);
      const priority = urgent ? "high" : "medium";
      const detectedMinistry =
        /water|paani|nal|pipe|drain|tanker/i.test(lower) ? "water"
        : /light|bijli|power|electric|wire|transformer/i.test(lower) ? "electricity"
        : /road|gaddha|pothole|footpath|bridge|subway/i.test(lower) ? "infrastructure"
        : /garbage|waste|kachra|tree|park|smoke/i.test(lower) ? "environment"
        : /school|teacher|student|filter/i.test(lower) ? "education"
        : /hospital|clinic|doctor|mosquito|health|dengue/i.test(lower) ? "health"
        : /cctv|police|theft|crime|dark|unsafe/i.test(lower) ? "security"
        : data.ministryHint ?? "governance";
      const analysis = normalizeAnalysis(
        {
          rewritten_title: data.text.split("\n")[0].trim().slice(0, 120),
          rewritten_description: data.text.trim(),
          priority,
          ministry_type: detectedMinistry,
          reason: urgent ? "Potential safety or essential-service disruption" : "Standard service disruption",
        },
        data.text,
        data.ministryHint,
      );
      return { ...analysis, signature: await signPriority(context.userId, data.text, analysis.priority) };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed, error: quotaError } = await supabaseAdmin.rpc("consume_ai_quota", {
      _user: context.userId,
      _limit: AI_DAILY_LIMIT,
    });
    if (quotaError) throw quotaError;
    if (!allowed) throw new Error("Daily AI limit reached");

    const url = geminiKey
      ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
      : "https://ai.gateway.lovable.dev/v1/chat/completions";
    const authHeader: Record<string, string> = geminiKey
      ? { Authorization: `Bearer ${geminiKey}` }
      : { "Lovable-API-Key": lovableKey! };

    const signal = AbortSignal.timeout(AI_TIMEOUT_MS);
    let res: Response;
    try {
      res = await requestWithRetry(geminiKey ? GEMINI_MODELS : LOVABLE_MODELS, (model) =>
        fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeader,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: SYSTEM },
              {
                role: "user",
                content: `Complaint: ${data.text}\nMinistryHint: ${data.ministryHint ?? "unknown"}\nReturn ONLY the JSON object.`,
              },
            ],
            response_format: { type: "json_object" },
          }),
          signal,
        }),
      );
      if (!res.ok) {
        console.error(`AI provider error ${res.status}: ${(await res.text()).slice(0, 200)}`);
        throw new Error("AI service is unavailable");
      }
    } catch (err) {
      // The user got no AI answer, so this attempt should not use up their limit.
      const { error: refundError } = await supabaseAdmin.rpc("refund_ai_quota", { _user: context.userId });
      if (refundError) console.error("AI quota refund failed:", refundError.message);
      throw err;
    }
    const json = await res.json();
    const content = json.choices?.[0]?.message?.content ?? "";
    const analysis = normalizeAnalysis(JSON.parse(content), data.text, data.ministryHint);
    return { ...analysis, signature: await signPriority(context.userId, data.text, analysis.priority) };
  });

export const applyIssuePriority = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      issueId: z.string().uuid(),
      priority: z.enum(["high", "medium", "low"]),
      signature: z.string().min(1),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: issue, error } = await supabaseAdmin
      .from("issues")
      .select("raised_by, created_at, original_title, original_description")
      .eq("id", data.issueId)
      .maybeSingle();
    if (error) throw error;
    if (!issue || issue.raised_by !== context.userId) throw new Error("Issue not found");
    if (Date.now() - new Date(issue.created_at).getTime() > PRIORITY_WINDOW_MS) {
      throw new Error("This AI review has expired");
    }

    const text = `${issue.original_title ?? ""}${issue.original_description ? `\n\n${issue.original_description}` : ""}`;
    const expected = await signPriority(context.userId, text, data.priority);
    if (!sameText(expected, data.signature)) throw new Error("Invalid AI review");

    const { error: updateError } = await supabaseAdmin
      .from("issues").update({ priority: data.priority }).eq("id", data.issueId);
    if (updateError) throw updateError;
  });
