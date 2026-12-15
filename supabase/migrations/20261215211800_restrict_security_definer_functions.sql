-- Only signed-in users may call these helpers; the signup trigger is not callable via the API.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_couple_and_invite(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_couple_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_couple_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_couple_and_invite(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_couple_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_couple_member(uuid) TO authenticated;
