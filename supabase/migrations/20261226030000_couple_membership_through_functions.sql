-- Joining and leaving a couple only happens through the functions below.
-- Signed-in users can edit their display name and nothing else that affects membership.

-- Emails decide who sees an invite, so they must match the verified sign-in email.
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE u.id = p.id AND p.email IS DISTINCT FROM u.email;

-- profiles: rows are created by the signup trigger; users change only their name.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

-- couple_invites and couples: read-only for users.
REVOKE INSERT, UPDATE, DELETE ON public.couple_invites FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Authenticated users can create invites" ON public.couple_invites;
DROP POLICY IF EXISTS "Invitee can update invite status" ON public.couple_invites;

REVOKE INSERT, UPDATE, DELETE ON public.couples FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Authenticated users can create couples" ON public.couples;
DROP POLICY IF EXISTS "Anyone authenticated can create couples" ON public.couples;
DROP POLICY IF EXISTS "Service can delete couples" ON public.couples;

-- Users could edit invites until now. A genuine invite is created in the same transaction as its
-- couple (same created_at), by someone who is still in it. Close pending ones that don't match.
UPDATE public.couple_invites i
SET status = 'expired'
WHERE i.status = 'pending'
  AND NOT EXISTS (
    SELECT 1
    FROM public.couples c
    JOIN public.profiles p ON p.couple_id = c.id
    WHERE c.id = i.couple_id AND c.created_at = i.created_at AND p.id = i.inviter_id
  );

-- Accept a pending invite addressed to the signed-in user.
CREATE OR REPLACE FUNCTION public.accept_couple_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_couple_id uuid;
  v_inviter_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT lower(email) INTO v_email
  FROM public.profiles WHERE id = v_user_id AND couple_id IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'You are already linked to a partner';
  END IF;

  SELECT couple_id, inviter_id INTO v_couple_id, v_inviter_id
  FROM public.couple_invites
  WHERE id = p_invite_id AND status = 'pending' AND lower(invitee_email) = v_email;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invite is no longer available';
  END IF;

  -- One acceptance at a time per couple; then check the invite again.
  PERFORM 1 FROM public.couples WHERE id = v_couple_id FOR UPDATE;
  PERFORM 1 FROM public.couple_invites WHERE id = p_invite_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND
    OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_inviter_id AND couple_id = v_couple_id)
    OR (SELECT count(*) FROM public.profiles WHERE couple_id = v_couple_id) <> 1
  THEN
    RAISE EXCEPTION 'This invite is no longer available';
  END IF;

  UPDATE public.profiles SET couple_id = v_couple_id WHERE id = v_user_id;
  UPDATE public.couple_invites SET status = 'accepted' WHERE id = p_invite_id;
  UPDATE public.couple_invites SET status = 'expired'
  WHERE couple_id = v_couple_id AND status = 'pending';
END;
$$;

-- Leave the current couple. The partner keeps the couple and its moments.
CREATE OR REPLACE FUNCTION public.leave_couple()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_couple_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT couple_id INTO v_couple_id FROM public.profiles WHERE id = auth.uid();
  IF v_couple_id IS NULL THEN
    RETURN;
  END IF;

  PERFORM 1 FROM public.couples WHERE id = v_couple_id FOR UPDATE;
  UPDATE public.couple_invites SET status = 'expired'
  WHERE couple_id = v_couple_id AND status = 'pending';
  UPDATE public.profiles SET couple_id = NULL WHERE id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.accept_couple_invite(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.leave_couple() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_couple_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_couple() TO authenticated;
