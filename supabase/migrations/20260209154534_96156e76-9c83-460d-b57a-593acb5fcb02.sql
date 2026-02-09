
-- Couples table first (no dependencies)
CREATE TABLE public.couples (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;

-- Profiles table
CREATE TABLE public.profiles (
  id uuid NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  email text,
  couple_id uuid REFERENCES public.couples(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Now create helper functions (profiles exists now)
CREATE OR REPLACE FUNCTION public.get_user_couple_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT couple_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_couple_member(p_couple_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND couple_id = p_couple_id
  );
$$;

-- Couples RLS
CREATE POLICY "Members can view their couple" ON public.couples
  FOR SELECT USING (public.is_couple_member(id));

-- Profiles RLS
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Users can view partner profile" ON public.profiles
  FOR SELECT USING (
    couple_id IS NOT NULL AND couple_id = public.get_user_couple_id()
  );

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'display_name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Couple invites table
CREATE TABLE public.couple_invites (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_email text NOT NULL,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + interval '7 days')
);

ALTER TABLE public.couple_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inviter can view own invites" ON public.couple_invites
  FOR SELECT USING (inviter_id = auth.uid());

CREATE POLICY "Invitee can view invites for their email" ON public.couple_invites
  FOR SELECT USING (
    invitee_email = (SELECT email FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "Authenticated users can create invites" ON public.couple_invites
  FOR INSERT WITH CHECK (inviter_id = auth.uid());

CREATE POLICY "Invitee can update invite status" ON public.couple_invites
  FOR UPDATE USING (
    invitee_email = (SELECT email FROM public.profiles WHERE id = auth.uid())
  );

-- Moments table
CREATE TABLE public.moments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title text NOT NULL,
  moment_date date NOT NULL,
  content text DEFAULT '',
  location text,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.moments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Couple members can view moments" ON public.moments
  FOR SELECT USING (public.is_couple_member(couple_id));

CREATE POLICY "Couple members can create moments" ON public.moments
  FOR INSERT WITH CHECK (
    public.is_couple_member(couple_id) AND created_by = auth.uid()
  );

CREATE POLICY "Couple members can update moments" ON public.moments
  FOR UPDATE USING (public.is_couple_member(couple_id));

CREATE POLICY "Couple members can delete moments" ON public.moments
  FOR DELETE USING (public.is_couple_member(couple_id));

-- Moment images table
CREATE TABLE public.moment_images (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  moment_id uuid NOT NULL REFERENCES public.moments(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.moment_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Couple members can view moment images" ON public.moment_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND public.is_couple_member(m.couple_id))
  );

CREATE POLICY "Couple members can add moment images" ON public.moment_images
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND public.is_couple_member(m.couple_id))
  );

CREATE POLICY "Couple members can delete moment images" ON public.moment_images
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.moments m WHERE m.id = moment_id AND public.is_couple_member(m.couple_id))
  );

-- Updated_at triggers
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_moments_updated_at
  BEFORE UPDATE ON public.moments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage bucket for moment photos
INSERT INTO storage.buckets (id, name, public) VALUES ('moment-photos', 'moment-photos', false);

-- Storage policies
CREATE POLICY "Couple members can view photos" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'moment-photos' AND
    public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members can upload photos" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'moment-photos' AND
    public.is_couple_member((storage.foldername(name))[1]::uuid)
  );

CREATE POLICY "Couple members can delete photos" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'moment-photos' AND
    public.is_couple_member((storage.foldername(name))[1]::uuid)
  );
