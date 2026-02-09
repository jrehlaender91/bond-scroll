-- Allow deletion of couples (used by service role in edge function, but adding policy for completeness)
CREATE POLICY "Service can delete couples"
ON public.couples
FOR DELETE
USING (is_couple_member(id));