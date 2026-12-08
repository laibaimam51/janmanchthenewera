-- One-time database setup for this project's demo. Run once in the SQL editor.
-- It runs as one transaction, so any error leaves the database unchanged.
BEGIN;

-- A remix copies table structure but not storage buckets or realtime settings.
INSERT INTO storage.buckets (id, name, public)
VALUES ('campaign-docs', 'campaign-docs', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'timeline_posts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.timeline_posts;
  END IF;
END $$;


-- ===== 20261104120000_security_lockdown.sql =====
-- Security lockdown.
-- Triggers below treat auth.uid() IS NULL as trusted (service role / migrations).
-- Anonymous callers are still blocked by table grants and RLS.

-- ============= DEMO ACCOUNTS =============
-- These accounts have a publicly known password, so they keep citizen access only.
DELETE FROM public.user_roles ur
USING auth.users u
WHERE ur.user_id = u.id
  AND u.email LIKE '%@demo.janmanch.in'
  AND ur.role <> 'citizen';

-- ============= XP =============
-- Only triggers (running as the function owner) may award XP.
REVOKE EXECUTE ON FUNCTION public.award_xp(uuid, text, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_xp(uuid, text, integer, uuid) TO service_role;

-- ============= PROFILES =============
-- Column grants hide phone and stop users editing XP, tier and verification.
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT (
  id, name, avatar_url, chapter_id, xp_points, tier, aadhaar_verified,
  institution_name, internship_hours, created_at, updated_at
) ON public.profiles TO anon, authenticated;
GRANT UPDATE (name, phone, avatar_url, chapter_id, institution_name)
  ON public.profiles TO authenticated;

-- Profiles are created by the signup trigger, never by the client.
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;

-- is_pm_of() depends on profiles.chapter_id, so office holders cannot move themselves.
CREATE OR REPLACE FUNCTION public.guard_profile_chapter()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.chapter_id IS NOT DISTINCT FROM OLD.chapter_id THEN
    RETURN NEW;
  END IF;
  IF (public.has_role(OLD.id, 'local_pm') OR public.has_role(OLD.id, 'ministry_head'))
     AND NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Local PMs and Ministry Heads cannot change their own chapter';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_profile_chapter ON public.profiles;
CREATE TRIGGER trg_guard_profile_chapter BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_chapter();

-- The Aadhaar step is simulated. Replace this with a real KYC check before launch.
CREATE OR REPLACE FUNCTION public.simulate_aadhaar_verification()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  UPDATE public.profiles SET aadhaar_verified = true WHERE id = auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.simulate_aadhaar_verification() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simulate_aadhaar_verification() TO authenticated;

-- ============= ISSUES =============
CREATE OR REPLACE FUNCTION public.is_ministry_head_of(_chapter uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'ministry_head'
      AND p.chapter_id = _chapter
  );
$$;

DROP POLICY IF EXISTS "Citizens raise issues" ON public.issues;
CREATE POLICY "Citizens raise issues in own chapter" ON public.issues
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = raised_by
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.chapter_id = issues.chapter_id
    )
  );

-- Replaces a policy that let any PM or Ministry Head edit every chapter.
-- "PM can update chapter issues" already covers Local PMs.
DROP POLICY IF EXISTS "Raiser or PM/Ministry updates" ON public.issues;
CREATE POLICY "Raiser updates own issue" ON public.issues
  FOR UPDATE TO authenticated
  USING (auth.uid() = raised_by)
  WITH CHECK (auth.uid() = raised_by);
CREATE POLICY "Ministry head updates chapter issues" ON public.issues
  FOR UPDATE TO authenticated
  USING (public.is_ministry_head_of(chapter_id))
  WITH CHECK (public.is_ministry_head_of(chapter_id));

CREATE OR REPLACE FUNCTION public.guard_issue_insert()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.status := 'open';
    NEW.xp_awarded := 0;
    NEW.cluster_id := NULL;
    NEW.resolved_at := NULL;
    NEW.resolution_photo_url := NULL;
    NEW.upvotes_count := 0;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_issue_guard_insert ON public.issues;
CREATE TRIGGER trg_issue_guard_insert BEFORE INSERT ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.guard_issue_insert();

-- Runs before trg_issue_updated because triggers fire in name order.
-- Depth > 1 means the update came from another trigger, such as on_issue_created.
CREATE OR REPLACE FUNCTION public.guard_issue_update()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF public.is_pm_of(OLD.chapter_id)
     OR public.is_ministry_head_of(OLD.chapter_id)
     OR public.has_role(auth.uid(), 'super_admin') THEN
    IF NEW.raised_by IS DISTINCT FROM OLD.raised_by
       OR NEW.xp_awarded IS DISTINCT FROM OLD.xp_awarded THEN
      RAISE EXCEPTION 'raised_by and xp_awarded cannot be changed';
    END IF;
    RETURN NEW;
  END IF;

  -- A raiser without a moderator role may only mark their issue resolved.
  IF (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'Only the issue status can be changed';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'resolved' THEN
    RAISE EXCEPTION 'You can only mark your issue as resolved';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_issue_guard_update ON public.issues;
CREATE TRIGGER trg_issue_guard_update BEFORE UPDATE ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.guard_issue_update();

-- Resolution XP is paid once per issue, and only when someone else resolves it.
CREATE OR REPLACE FUNCTION public.on_issue_updated()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'resolved' AND OLD.status <> 'resolved' THEN
    NEW.resolved_at := now();
    IF auth.uid() IS DISTINCT FROM NEW.raised_by
       AND NOT EXISTS (
         SELECT 1 FROM public.xp_transactions
         WHERE action = 'issue_resolved' AND ref_id = NEW.id
       ) THEN
      PERFORM public.award_xp(NEW.raised_by, 'issue_resolved', 100, NEW.id);
    END IF;
    IF NEW.ministry_id IS NOT NULL THEN
      UPDATE public.ministries SET open_issues_count = GREATEST(open_issues_count - 1, 0)
        WHERE id = NEW.ministry_id;
    END IF;
    INSERT INTO public.timeline_posts(chapter_id, author_id, post_type, content, ref_id, ministry_type)
    VALUES (NEW.chapter_id, NEW.raised_by, 'issue_update',
            'Issue resolved: ' || NEW.title, NEW.id, NEW.ministry_type);
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ============= CAMPAIGNS =============
DROP POLICY IF EXISTS "PMs and ministry heads can create campaigns" ON public.campaigns;
CREATE POLICY "PMs and ministry heads can create campaigns" ON public.campaigns
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = created_by
    AND (public.is_pm_of(chapter_id) OR public.is_ministry_head_of(chapter_id))
  );

-- Only City Council and Super Admins can approve or fund a campaign for now.
CREATE OR REPLACE FUNCTION public.guard_campaign_write()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'city_council')
     OR public.has_role(auth.uid(), 'super_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      RAISE EXCEPTION 'New campaigns must be draft or pending review';
    END IF;
    NEW.raised_amount := 0;
    NEW.pm_approved_by := NULL;
    NEW.pm_approved_at := NULL;
    NEW.council_approved_by := NULL;
    NEW.council_approved_at := NULL;
    NEW.rejection_reason := NULL;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('draft', 'pending_review') THEN
    RAISE EXCEPTION 'You cannot set this campaign status';
  END IF;
  IF NEW.raised_amount IS DISTINCT FROM OLD.raised_amount
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.chapter_id IS DISTINCT FROM OLD.chapter_id
     OR NEW.pm_approved_by IS DISTINCT FROM OLD.pm_approved_by
     OR NEW.pm_approved_at IS DISTINCT FROM OLD.pm_approved_at
     OR NEW.council_approved_by IS DISTINCT FROM OLD.council_approved_by
     OR NEW.council_approved_at IS DISTINCT FROM OLD.council_approved_at
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    RAISE EXCEPTION 'These campaign fields cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_campaign_guard_write ON public.campaigns;
CREATE TRIGGER trg_campaign_guard_write BEFORE INSERT OR UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.guard_campaign_write();

-- ===== 20261105120000_admin_access.sql =====
-- Admin and PM access. The admin console and portfolio pages depend on these policies.

-- ============= CHAPTERS =============
CREATE POLICY "Super admins insert chapters" ON public.chapters
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "Super admins update chapters" ON public.chapters
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "Super admins delete chapters" ON public.chapters
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

-- ============= MINISTRIES =============
CREATE POLICY "Super admins insert ministries" ON public.ministries
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "Super admins update ministries" ON public.ministries
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Every chapter gets all ministries, so issues can always be routed.
CREATE OR REPLACE FUNCTION public.create_chapter_ministries()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.ministries (chapter_id, type)
  SELECT NEW.id, t FROM unnest(enum_range(NULL::public.ministry_type)) AS t
  ON CONFLICT (chapter_id, type) DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_chapter_ministries ON public.chapters;
CREATE TRIGGER trg_chapter_ministries AFTER INSERT ON public.chapters
  FOR EACH ROW EXECUTE FUNCTION public.create_chapter_ministries();

INSERT INTO public.ministries (chapter_id, type)
SELECT c.id, t
FROM public.chapters c
CROSS JOIN unnest(enum_range(NULL::public.ministry_type)) AS t
ON CONFLICT (chapter_id, type) DO NOTHING;

-- ============= ROLE VISIBILITY =============
CREATE POLICY "Super admins see all roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "PMs see chapter ministry heads" ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    role = 'ministry_head'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = user_roles.user_id AND public.is_pm_of(p.chapter_id)
    )
  );

-- ============= PORTFOLIOS =============
CREATE POLICY "Super admins manage assignments" ON public.ministry_assignments
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.guard_ministry_assignment()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ministries
    WHERE id = NEW.ministry_id AND chapter_id = NEW.chapter_id
  ) THEN
    RAISE EXCEPTION 'This ministry does not belong to this chapter';
  END IF;

  IF NEW.active AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = NEW.user_id
      AND ur.role = 'ministry_head'
      AND p.chapter_id = NEW.chapter_id
  ) THEN
    RAISE EXCEPTION 'Only a Ministry Head from this chapter can hold this portfolio';
  END IF;

  NEW.assigned_by := auth.uid();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_ministry_assignment ON public.ministry_assignments;
CREATE TRIGGER trg_guard_ministry_assignment
  BEFORE INSERT OR UPDATE ON public.ministry_assignments
  FOR EACH ROW EXECUTE FUNCTION public.guard_ministry_assignment();

-- ============= ISSUES =============
-- guard_issue_update still protects raised_by and xp_awarded.
CREATE POLICY "Super admins update issues" ON public.issues
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- ===== 20261105130000_campaign_review.sql =====
-- Campaign approval: PM review, then City Council review.
-- A status change can only happen through review_campaign() or the creator's resubmit.

-- ============= VISIBILITY =============
DROP POLICY IF EXISTS "PMs and council can view chapter campaigns" ON public.campaigns;
CREATE POLICY "Officers can view campaigns they oversee" ON public.campaigns
  FOR SELECT TO authenticated USING (
    public.is_pm_of(chapter_id)
    OR public.is_ministry_head_of(chapter_id)
    OR public.has_role(auth.uid(), 'city_council')
    OR public.has_role(auth.uid(), 'super_admin')
  );

-- Approvals go through review_campaign().
DROP POLICY IF EXISTS "Council can update campaigns" ON public.campaigns;

-- ============= DIRECT WRITES =============
-- current_user differs from 'authenticated' only inside a SECURITY DEFINER function,
-- which is how review_campaign() gets past this check.
CREATE OR REPLACE FUNCTION public.guard_campaign_write()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR current_user <> 'authenticated' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('draft', 'pending_review') THEN
      RAISE EXCEPTION 'New campaigns must be draft or pending review';
    END IF;
    NEW.raised_amount := 0;
    NEW.pm_approved_by := NULL;
    NEW.pm_approved_at := NULL;
    NEW.council_approved_by := NULL;
    NEW.council_approved_at := NULL;
    NEW.rejection_reason := NULL;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('draft', 'pending_review') THEN
    RAISE EXCEPTION 'You cannot set this campaign status';
  END IF;
  IF NEW.raised_amount IS DISTINCT FROM OLD.raised_amount
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.chapter_id IS DISTINCT FROM OLD.chapter_id
     OR NEW.pm_approved_by IS DISTINCT FROM OLD.pm_approved_by
     OR NEW.pm_approved_at IS DISTINCT FROM OLD.pm_approved_at
     OR NEW.council_approved_by IS DISTINCT FROM OLD.council_approved_by
     OR NEW.council_approved_at IS DISTINCT FROM OLD.council_approved_at
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    RAISE EXCEPTION 'These campaign fields cannot be changed';
  END IF;

  -- Any edit by the creator restarts review, so approved text or amounts cannot change.
  NEW.pm_approved_by := NULL;
  NEW.pm_approved_at := NULL;
  IF NEW.status <> 'rejected' THEN
    NEW.rejection_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ============= REVIEW =============
-- A campaign created by a PM skips PM review, because nobody else in the chapter holds that role.
-- Different people must approve each stage.
CREATE OR REPLACE FUNCTION public.review_campaign(
  _campaign uuid,
  _approve boolean,
  _reason text DEFAULT NULL
)
RETURNS public.campaign_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  c public.campaigns%ROWTYPE;
  uid uuid := auth.uid();
  pm_stage_done boolean;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  SELECT * INTO c FROM public.campaigns WHERE id = _campaign FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found';
  END IF;
  IF c.status <> 'pending_review' THEN
    RAISE EXCEPTION 'This campaign is not waiting for review';
  END IF;
  IF c.created_by = uid THEN
    RAISE EXCEPTION 'You cannot review your own campaign';
  END IF;

  pm_stage_done := c.pm_approved_at IS NOT NULL OR public.has_role(c.created_by, 'local_pm');

  IF NOT pm_stage_done THEN
    IF NOT (public.is_pm_of(c.chapter_id) OR public.has_role(uid, 'super_admin')) THEN
      RAISE EXCEPTION 'Only this chapter''s Local PM can review this campaign now';
    END IF;
  ELSE
    IF NOT (public.has_role(uid, 'city_council') OR public.has_role(uid, 'super_admin')) THEN
      RAISE EXCEPTION 'Only City Council can review this campaign now';
    END IF;
    IF c.pm_approved_by = uid THEN
      RAISE EXCEPTION 'A different person must give the final approval';
    END IF;
  END IF;

  IF NOT _approve THEN
    IF coalesce(btrim(_reason), '') = '' THEN
      RAISE EXCEPTION 'A rejection reason is required';
    END IF;
    UPDATE public.campaigns
      SET status = 'rejected', rejection_reason = btrim(_reason)
      WHERE id = _campaign;
    RETURN 'rejected';
  END IF;

  IF NOT pm_stage_done THEN
    UPDATE public.campaigns
      SET pm_approved_by = uid, pm_approved_at = now()
      WHERE id = _campaign;
    RETURN 'pending_review';
  END IF;

  UPDATE public.campaigns
    SET status = 'approved', council_approved_by = uid, council_approved_at = now()
    WHERE id = _campaign;
  RETURN 'approved';
END;
$$;
REVOKE ALL ON FUNCTION public.review_campaign(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_campaign(uuid, boolean, text) TO authenticated;

-- ===== 20261105140000_abuse_limits.sql =====
-- Limits abuse of issues, XP, the timeline and campaign documents.

-- ============= ISSUES =============
-- Priority comes from the server after the AI check, never from the client.
CREATE OR REPLACE FUNCTION public.guard_issue_insert()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF (
      SELECT count(*) FROM public.issues
      WHERE raised_by = auth.uid() AND created_at > now() - interval '1 hour'
    ) >= 10 THEN
      RAISE EXCEPTION 'You have raised too many issues. Please try again later.';
    END IF;
    NEW.status := 'open';
    NEW.priority := 'medium';
    NEW.xp_awarded := 0;
    NEW.cluster_id := NULL;
    NEW.resolved_at := NULL;
    NEW.resolution_photo_url := NULL;
    NEW.upvotes_count := 0;
  END IF;
  RETURN NEW;
END;
$$;

-- XP is paid for the first 5 issues in any 24 hours.
CREATE OR REPLACE FUNCTION public.on_issue_created()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (
    SELECT count(*) FROM public.xp_transactions
    WHERE user_id = NEW.raised_by
      AND action = 'issue_raised'
      AND created_at > now() - interval '24 hours'
  ) < 5 THEN
    PERFORM public.award_xp(NEW.raised_by, 'issue_raised', 50, NEW.id);
    UPDATE public.issues SET xp_awarded = xp_awarded + 50 WHERE id = NEW.id;
  END IF;
  IF NEW.ministry_id IS NOT NULL THEN
    UPDATE public.ministries SET open_issues_count = open_issues_count + 1 WHERE id = NEW.ministry_id;
  END IF;
  INSERT INTO public.timeline_posts(chapter_id, author_id, post_type, content, ref_id, ministry_type)
  VALUES (NEW.chapter_id, NEW.raised_by, 'issue_update',
          'New issue raised: ' || NEW.title, NEW.id, NEW.ministry_type);
  RETURN NEW;
END;
$$;

-- ============= TIMELINE =============
-- Posts are written only by database triggers. The app has no client-side post form.
DROP POLICY IF EXISTS "Authenticated post" ON public.timeline_posts;
REVOKE INSERT, UPDATE ON public.timeline_posts FROM authenticated;

-- ============= CAMPAIGN DOCUMENTS =============
-- Public buckets skip these policies for direct file URLs, so this bucket must be private.
UPDATE storage.buckets SET public = false WHERE id = 'campaign-docs';

-- The campaigns policies decide who can see a document: the row must be visible to the reader.
DROP POLICY IF EXISTS "Campaign docs public read" ON storage.objects;
CREATE POLICY "Campaign docs readable with their campaign" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'campaign-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.campaigns c
        WHERE c.purpose_doc_url = storage.objects.name
      )
    )
  );

-- ===== 20261105150000_ai_rate_limit.sql =====
-- Daily AI usage limit, stored here so it holds across server instances.
CREATE TABLE public.ai_requests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_requests_user_created_idx ON public.ai_requests (user_id, created_at);

-- Only consume_ai_quota() uses this table.
ALTER TABLE public.ai_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_requests FROM anon, authenticated;

-- Returns true and records the request when the user is under the limit.
CREATE OR REPLACE FUNCTION public.consume_ai_quota(_user uuid, _limit integer)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Stops parallel requests from going past the limit together.
  PERFORM pg_advisory_xact_lock(hashtextextended(_user::text, 0));

  DELETE FROM public.ai_requests
    WHERE user_id = _user AND created_at <= now() - interval '24 hours';

  IF (SELECT count(*) FROM public.ai_requests WHERE user_id = _user) >= _limit THEN
    RETURN false;
  END IF;

  INSERT INTO public.ai_requests (user_id) VALUES (_user);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_ai_quota(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(uuid, integer) TO service_role;

-- ===== 20261105160000_ai_quota_refund.sql =====
-- Gives back one AI request when the AI provider could not answer.
CREATE OR REPLACE FUNCTION public.refund_ai_quota(_user uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.ai_requests
  WHERE id = (
    SELECT max(id) FROM public.ai_requests WHERE user_id = _user
  );
$$;
REVOKE ALL ON FUNCTION public.refund_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_quota(uuid) TO service_role;

-- ===== 20261105170000_private_locations_and_docs.sql =====
-- Keeps exact issue locations private and reviewed campaign documents unchangeable.

-- ============= ISSUE LOCATIONS =============
-- Column grants hide exact coordinates and the private complaint details from clients.
REVOKE SELECT ON public.issues FROM anon, authenticated;
GRANT SELECT (
  id, chapter_id, ministry_id, ministry_type, raised_by, title, description, photo_url,
  location_text, status, xp_awarded, resolution_photo_url, resolved_at, created_at, updated_at,
  priority, original_title, ai_rewritten, authority_tag, cluster_id, upvotes_count
) ON public.issues TO anon, authenticated;

-- Older issues copied the coordinates into the public location text.
UPDATE public.issues
SET location_text = NULL
WHERE lat IS NOT NULL
  AND location_text ~ '^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$';

-- Returns no row unless the caller raised the issue or oversees its chapter.
CREATE OR REPLACE FUNCTION public.get_issue_coordinates(_issue uuid)
RETURNS TABLE (lat numeric, lng numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.lat, i.lng
  FROM public.issues i
  WHERE i.id = _issue
    AND i.lat IS NOT NULL
    AND i.lng IS NOT NULL
    AND (
      i.raised_by = auth.uid()
      OR public.is_pm_of(i.chapter_id)
      OR public.is_ministry_head_of(i.chapter_id)
      OR public.has_role(auth.uid(), 'super_admin')
    );
$$;
REVOKE ALL ON FUNCTION public.get_issue_coordinates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_issue_coordinates(uuid) TO authenticated;

-- ============= CAMPAIGN DOCUMENTS =============
-- Only the creator's own file counts, so a campaign cannot point at someone else's document.
DROP POLICY IF EXISTS "Campaign docs readable with their campaign" ON storage.objects;
CREATE POLICY "Campaign docs readable with their campaign" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'campaign-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.campaigns c
        WHERE c.purpose_doc_url = storage.objects.name
          AND c.created_by::text = (storage.foldername(storage.objects.name))[1]
      )
    )
  );

-- A document under review or approved cannot be replaced. Draft and rejected campaigns can
-- change it, and resubmitting those restarts review.
DROP POLICY IF EXISTS "Users can update own campaign docs" ON storage.objects;
CREATE POLICY "Users can update own campaign docs" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'campaign-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.created_by = auth.uid()
        AND c.purpose_doc_url = storage.objects.name
        AND c.status NOT IN ('draft', 'rejected')
    )
  )
  WITH CHECK (
    bucket_id = 'campaign-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own campaign docs" ON storage.objects;
CREATE POLICY "Users can delete own campaign docs" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'campaign-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.created_by = auth.uid()
        AND c.purpose_doc_url = storage.objects.name
        AND c.status NOT IN ('draft', 'rejected')
    )
  );

-- ===== 20261105180000_private_cluster_location.sql =====
-- A cluster's center is averaged from exact pins, so it must stay private too.
UPDATE public.issue_clusters SET center_lat = NULL, center_lng = NULL;

REVOKE SELECT ON public.issue_clusters FROM anon, authenticated;
GRANT SELECT (
  id, chapter_id, ministry_type, authority_tag, title, summary,
  issues_count, priority, created_at, updated_at
) ON public.issue_clusters TO anon, authenticated;

-- ===== 20261105190000_campaign_review_stage.sql =====
-- Tells the review page whose turn it is, using the same rule as review_campaign().
-- Runs as the caller, so campaign visibility rules still apply.
CREATE OR REPLACE FUNCTION public.pending_campaign_stages()
RETURNS TABLE (id uuid, pm_stage_done boolean)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT c.id, c.pm_approved_at IS NOT NULL OR public.has_role(c.created_by, 'local_pm')
  FROM public.campaigns c
  WHERE c.status = 'pending_review';
$$;
REVOKE ALL ON FUNCTION public.pending_campaign_stages() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pending_campaign_stages() TO authenticated;

COMMIT;
