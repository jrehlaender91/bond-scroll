-- Drop and recreate couples INSERT policy
DROP POLICY IF EXISTS "Authenticated users can create couples" ON public.couples;

-- Create a simple permissive policy
CREATE POLICY "Anyone authenticated can create couples"
ON public.couples
FOR INSERT
TO authenticated
WITH CHECK (true);
