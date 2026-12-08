DROP POLICY "Badges public read" ON public.badges;
CREATE POLICY "Chapter members and officers view badges"
ON public.badges FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.profiles AS badge_owner
    WHERE badge_owner.id = badges.user_id
      AND badge_owner.chapter_id = (SELECT public.my_chapter_id())
  )
  OR public.has_role((SELECT auth.uid()), 'city_council'::public.app_role)
  OR public.has_role((SELECT auth.uid()), 'super_admin'::public.app_role)
);
REVOKE SELECT ON public.badges FROM anon;
GRANT SELECT ON public.badges TO authenticated;
GRANT ALL ON public.badges TO service_role;