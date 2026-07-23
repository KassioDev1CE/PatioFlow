ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_role_oficina_id_key;
ALTER TABLE public.user_roles ALTER COLUMN oficina_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_roles_unique_role ON public.user_roles (user_id, role, COALESCE(oficina_id, '00000000-0000-0000-0000-000000000000'::uuid));
INSERT INTO public.user_roles (user_id, role, oficina_id) VALUES ('4f13cda7-5e9f-4dfa-ad8c-e681158130d3', 'super_admin', NULL);