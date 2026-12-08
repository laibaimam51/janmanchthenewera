CREATE OR REPLACE FUNCTION public.my_chapter_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT chapter_id FROM public.profiles WHERE id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.my_chapter_id() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_chapter_id() TO authenticated, service_role;

DROP POLICY IF EXISTS "Signed-in users view assignments" ON public.ministry_assignments;
CREATE POLICY "Chapter members view assignments" ON public.ministry_assignments FOR SELECT TO authenticated
USING (auth.uid() = user_id OR chapter_id = public.my_chapter_id() OR public.has_role(auth.uid(), 'city_council'::app_role));

DROP POLICY IF EXISTS "Signed-in users view likes" ON public.post_likes;
CREATE POLICY "Users view own likes" ON public.post_likes FOR SELECT TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Signed-in users view profiles" ON public.profiles;
CREATE POLICY "Chapter members view profiles" ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = id OR chapter_id = public.my_chapter_id() OR public.has_role(auth.uid(), 'super_admin'::app_role) OR public.has_role(auth.uid(), 'city_council'::app_role));

DROP POLICY IF EXISTS "Signed-in users view issues" ON public.issues;
CREATE POLICY "Chapter members view issues" ON public.issues FOR SELECT TO authenticated
USING (auth.uid() = raised_by OR chapter_id = public.my_chapter_id() OR public.has_role(auth.uid(), 'super_admin'::app_role) OR public.has_role(auth.uid(), 'city_council'::app_role));