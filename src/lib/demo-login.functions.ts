import { createServerFn } from "@tanstack/react-start";
import { DEMO_CHAPTER } from "@/lib/demo-data";

export const DEMO_USERS = {
  citizen: { email: "citizen@demo.janmanch.in", name: "Riya Citizen" },
  local_pm: { email: "pm@demo.janmanch.in", name: "Arjun Local-PM" },
  ministry_head: { email: "minister@demo.janmanch.in", name: "Neha Ministry-Head" },
  student_reporter: { email: "reporter@demo.janmanch.in", name: "Kabir Reporter" },
  city_council: { email: "council@demo.janmanch.in", name: "Meera Council" },
  super_admin: { email: "admin@demo.janmanch.in", name: "Devi Admin" },
} as const;

export type DemoRoleKey = keyof typeof DEMO_USERS;

export function demoLoginEnabled() {
  if (process.env.ENABLE_DEMO_LOGIN === "false") return false;
  if (process.env.ENABLE_DEMO_LOGIN === "true") return true;
  return !process.env.SUPABASE_URL;
}

export const isDemoLoginEnabled = createServerFn({ method: "GET" }).handler(async () =>
  demoLoginEnabled(),
);

export const ensureDemoUser = createServerFn({ method: "POST" })
  .inputValidator((input: { role: DemoRoleKey }) => {
    if (!(input.role in DEMO_USERS)) throw new Error("Unknown demo role");
    return input;
  })
  .handler(async ({ data }) => {
    if (!demoLoginEnabled()) throw new Error("Demo login is disabled");

    const meta = DEMO_USERS[data.role];
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { email: meta.email, password: "", mock: true as const };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // New password on every login, so no fixed credential exists.
    const password = `${crypto.randomUUID()}Aa1!`;

    // Find or create the auth user
    let userId: string | null = null;
    const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existing = list.data.users.find((u) => u.email?.toLowerCase() === meta.email);
    if (existing) {
      userId = existing.id;
      const updated = await supabaseAdmin.auth.admin.updateUserById(existing.id, { password });
      if (updated.error) throw updated.error;
    } else {
      const created = await supabaseAdmin.auth.admin.createUser({
        email: meta.email,
        password,
        email_confirm: true,
        user_metadata: { name: meta.name },
      });
      if (created.error) throw created.error;
      userId = created.data.user!.id;
    }

    // Every demo role shares one chapter so they can work on the same issues and campaigns.
    const preferred = await supabaseAdmin.from("chapters").select("id").eq("name", DEMO_CHAPTER).limit(1).maybeSingle();
    const oldest = preferred.data
      ? null
      : await supabaseAdmin.from("chapters").select("id").order("created_at").limit(1).maybeSingle();
    const chapterId = preferred.data?.id ?? oldest?.data?.id ?? null;

    await supabaseAdmin
      .from("profiles")
      .upsert(
        { id: userId, name: meta.name, chapter_id: chapterId, aadhaar_verified: true },
        { onConflict: "id" },
      );

    // Ensure requested role (in addition to default citizen inserted by trigger)
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: data.role }, { onConflict: "user_id,role" });

    return { email: meta.email, password, mock: false as const };
  });
