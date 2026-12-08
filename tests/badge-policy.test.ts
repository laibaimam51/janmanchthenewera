import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../drizzle/migrations/0002_scope_badge_visibility.sql", import.meta.url), "utf8");
describe("badge access configuration", () => {
  test("badge owners retain access", () => {
    expect(migration).toContain("user_id = (SELECT auth.uid())");
  });
  test("chapter access uses the badge owner's chapter", () => {
    expect(migration).toContain("badge_owner.id = badges.user_id");
    expect(migration).toContain("badge_owner.chapter_id = (SELECT public.my_chapter_id())");
  });
  test("council and super admins retain oversight", () => {
    expect(migration).toContain("'city_council'::public.app_role");
    expect(migration).toContain("'super_admin'::public.app_role");
  });
  test("anonymous access is removed", () => {
    expect(migration).toContain("FOR SELECT TO authenticated");
    expect(migration).toContain("REVOKE SELECT ON public.badges FROM anon");
    expect(migration).not.toMatch(/USING\s*\(\s*true\s*\)/i);
  });
});
