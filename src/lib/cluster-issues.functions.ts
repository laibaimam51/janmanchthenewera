import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/**
 * If 5+ open issues from 3+ residents of the same chapter + ministry exist within
 * 48h and are not yet clustered, create a cluster row, link them, and upgrade
 * priority to high.
 */
export const clusterIssuesForNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ issueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: issue, error } = await supabaseAdmin
      .from("issues")
      .select("id, raised_by, chapter_id, ministry_type, authority_tag, title, lat, lng, cluster_id")
      .eq("id", data.issueId)
      .maybeSingle();
    if (error || !issue || issue.raised_by !== context.userId || issue.cluster_id) {
      return { clustered: false };
    }

    const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
    const { data: siblings } = await supabaseAdmin
      .from("issues")
      .select("id, raised_by, lat, lng, cluster_id")
      .eq("chapter_id", issue.chapter_id)
      .eq("ministry_type", issue.ministry_type)
      .neq("status", "resolved")
      .gte("created_at", since);

    const all = siblings ?? [];
    const residents = new Set(all.map((s) => s.raised_by)).size;
    if (all.length < 5 || residents < 3) return { clustered: false, count: all.length };

    // reuse existing cluster if any sibling already has one
    const existing = all.find((s) => s.cluster_id)?.cluster_id ?? null;
    let clusterId: string;
    if (existing) {
      clusterId = existing;
      await supabaseAdmin
        .from("issue_clusters")
        .update({ issues_count: all.length, updated_at: new Date().toISOString() })
        .eq("id", clusterId);
    } else {
      const { data: created, error: cErr } = await supabaseAdmin
        .from("issue_clusters")
        .insert({
          chapter_id: issue.chapter_id,
          ministry_type: issue.ministry_type,
          authority_tag: issue.authority_tag,
          title: `${all.length} reports: ${issue.title}`,
          summary: `Cluster of ${all.length} similar reports in the last 48h.`,
          issues_count: all.length,
          priority: "high",
        })
        .select("id")
        .single();
      if (cErr) throw cErr;
      clusterId = created.id;
    }

    await supabaseAdmin
      .from("issues")
      .update({ cluster_id: clusterId, priority: "high" })
      .in("id", all.map((s) => s.id));

    return { clustered: true, clusterId, count: all.length };
  });
