DROP POLICY IF EXISTS "Anyone can view assignments" ON public.ministry_assignments;
CREATE POLICY "Signed-in users view assignments" ON public.ministry_assignments FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Likes public read" ON public.post_likes;
CREATE POLICY "Signed-in users view likes" ON public.post_likes FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Profiles are public read" ON public.profiles;
CREATE POLICY "Signed-in users view profiles" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Issues are public read" ON public.issues;
CREATE POLICY "Signed-in users view issues" ON public.issues FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Campaign docs readable with their campaign" ON storage.objects;
CREATE POLICY "Campaign docs readable by owner and reviewers" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'campaign-docs' AND (
    (storage.foldername(name))[1] = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.purpose_doc_url = objects.name
        AND (c.created_by)::text = (storage.foldername(objects.name))[1]
        AND (public.is_pm_of(c.chapter_id) OR public.is_ministry_head_of(c.chapter_id)
             OR public.has_role((select auth.uid()), 'city_council') OR public.has_role((select auth.uid()), 'super_admin'))
    )
  )
);