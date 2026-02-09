-- Drop all existing RESTRICTIVE policies and recreate as PERMISSIVE

-- couple_invites
DROP POLICY IF EXISTS "Authenticated users can create invites" ON public.couple_invites;
DROP POLICY IF EXISTS "Invitee can update invite status" ON public.couple_invites;
DROP POLICY IF EXISTS "Invitee can view invites for their email" ON public.couple_invites;
DROP POLICY IF EXISTS "Inviter can view own invites" ON public.couple_invites;

CREATE POLICY "Authenticated users can create invites" ON public.couple_invites FOR INSERT TO authenticated WITH CHECK (inviter_id = auth.uid());
CREATE POLICY "Invitee can update invite status" ON public.couple_invites FOR UPDATE TO authenticated USING (invitee_email = (SELECT email FROM profiles WHERE id = auth.uid()));
CREATE POLICY "Invitee can view invites for their email" ON public.couple_invites FOR SELECT TO authenticated USING (invitee_email = (SELECT email FROM profiles WHERE id = auth.uid()));
CREATE POLICY "Inviter can view own invites" ON public.couple_invites FOR SELECT TO authenticated USING (inviter_id = auth.uid());

-- couples
DROP POLICY IF EXISTS "Members can view their couple" ON public.couples;
DROP POLICY IF EXISTS "Authenticated users can create couples" ON public.couples;

CREATE POLICY "Members can view their couple" ON public.couples FOR SELECT TO authenticated USING (is_couple_member(id));
CREATE POLICY "Authenticated users can create couples" ON public.couples FOR INSERT TO authenticated WITH CHECK (true);

-- moment_images
DROP POLICY IF EXISTS "Couple members can add moment images" ON public.moment_images;
DROP POLICY IF EXISTS "Couple members can delete moment images" ON public.moment_images;
DROP POLICY IF EXISTS "Couple members can view moment images" ON public.moment_images;

CREATE POLICY "Couple members can add moment images" ON public.moment_images FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM moments m WHERE m.id = moment_images.moment_id AND is_couple_member(m.couple_id)));
CREATE POLICY "Couple members can delete moment images" ON public.moment_images FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM moments m WHERE m.id = moment_images.moment_id AND is_couple_member(m.couple_id)));
CREATE POLICY "Couple members can view moment images" ON public.moment_images FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM moments m WHERE m.id = moment_images.moment_id AND is_couple_member(m.couple_id)));

-- moments
DROP POLICY IF EXISTS "Couple members can create moments" ON public.moments;
DROP POLICY IF EXISTS "Couple members can delete moments" ON public.moments;
DROP POLICY IF EXISTS "Couple members can update moments" ON public.moments;
DROP POLICY IF EXISTS "Couple members can view moments" ON public.moments;

CREATE POLICY "Couple members can create moments" ON public.moments FOR INSERT TO authenticated WITH CHECK (is_couple_member(couple_id) AND created_by = auth.uid());
CREATE POLICY "Couple members can delete moments" ON public.moments FOR DELETE TO authenticated USING (is_couple_member(couple_id));
CREATE POLICY "Couple members can update moments" ON public.moments FOR UPDATE TO authenticated USING (is_couple_member(couple_id));
CREATE POLICY "Couple members can view moments" ON public.moments FOR SELECT TO authenticated USING (is_couple_member(couple_id));

-- profiles
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view partner profile" ON public.profiles;

CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Users can view partner profile" ON public.profiles FOR SELECT TO authenticated USING (couple_id IS NOT NULL AND couple_id = get_user_couple_id());
