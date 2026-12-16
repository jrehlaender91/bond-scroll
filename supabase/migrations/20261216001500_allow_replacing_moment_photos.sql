-- Lets a couple member point a photo row at a smaller copy of the same photo
-- (the app shrinks old full-size uploads so they load on phones).
CREATE POLICY "Couple members can replace moment images"
ON public.moment_images
FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_images.moment_id AND public.is_couple_member(m.couple_id))
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.moments m
    WHERE m.id = moment_images.moment_id
      AND public.is_couple_member(m.couple_id)
      AND moment_images.storage_path LIKE m.couple_id::text || '/%'
  )
);
