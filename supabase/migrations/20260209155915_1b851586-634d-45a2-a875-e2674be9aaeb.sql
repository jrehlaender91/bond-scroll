-- Allow authenticated users to create a couple (needed for partner invite flow)
CREATE POLICY "Authenticated users can create couples"
ON public.couples
FOR INSERT
TO authenticated
WITH CHECK (true);
