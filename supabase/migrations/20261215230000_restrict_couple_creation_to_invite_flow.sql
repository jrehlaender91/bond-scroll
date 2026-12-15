-- Couples are only created through create_couple_and_invite (SECURITY DEFINER).
DROP POLICY IF EXISTS "Anyone authenticated can create couples" ON public.couples;
