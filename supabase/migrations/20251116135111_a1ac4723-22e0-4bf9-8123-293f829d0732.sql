-- Create user roles system
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- RLS policies for user_roles table
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Only admins can manage roles"
ON public.user_roles
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Fix beta_users_32sec RLS policies
DROP POLICY IF EXISTS "Admins can manage beta users" ON public.beta_users_32sec;
DROP POLICY IF EXISTS "Users can check their own beta access" ON public.beta_users_32sec;

CREATE POLICY "Admins can manage beta users"
ON public.beta_users_32sec
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can check their own beta access"
ON public.beta_users_32sec
FOR SELECT
USING (auth.uid() IS NOT NULL AND email = get_current_user_email());

-- Fix beta_users_1min RLS policies
DROP POLICY IF EXISTS "Admins can manage beta users" ON public.beta_users_1min;
DROP POLICY IF EXISTS "Users can check their own beta access" ON public.beta_users_1min;

CREATE POLICY "Admins can manage beta users"
ON public.beta_users_1min
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can check their own beta access"
ON public.beta_users_1min
FOR SELECT
USING (auth.uid() IS NOT NULL AND email = get_current_user_email());