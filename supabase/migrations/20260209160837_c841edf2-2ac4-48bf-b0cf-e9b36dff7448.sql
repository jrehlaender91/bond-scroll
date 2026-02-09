-- Create function to handle couple creation and invite sending
CREATE OR REPLACE FUNCTION public.create_couple_and_invite(p_invitee_email text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_couple_id uuid;
  v_user_id uuid;
  v_invite_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Create couple
  INSERT INTO public.couples DEFAULT VALUES RETURNING id INTO v_couple_id;

  -- Link user to couple
  UPDATE public.profiles SET couple_id = v_couple_id WHERE id = v_user_id;

  -- Create invite
  INSERT INTO public.couple_invites (inviter_id, invitee_email, couple_id)
  VALUES (v_user_id, lower(trim(p_invitee_email)), v_couple_id)
  RETURNING id INTO v_invite_id;

  RETURN json_build_object('couple_id', v_couple_id, 'invite_id', v_invite_id);
END;
$$;
