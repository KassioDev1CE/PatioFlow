
ALTER TABLE public.codigos_convite
  ADD COLUMN IF NOT EXISTS nome_convidado text,
  ADD COLUMN IF NOT EXISTS telefone_convidado text,
  ADD COLUMN IF NOT EXISTS email_convidado text;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_codigo text;
  v_convite public.codigos_convite%ROWTYPE;
  v_oficina_id uuid;
  v_role public.app_role;
  v_nome text;
BEGIN
  v_codigo := NULLIF(new.raw_user_meta_data->>'codigo_convite', '');

  IF v_codigo IS NOT NULL THEN
    SELECT * INTO v_convite FROM public.codigos_convite
      WHERE codigo = v_codigo
        AND usado_por IS NULL
        AND (expira_em IS NULL OR expira_em > now())
      LIMIT 1;
    IF FOUND THEN
      v_oficina_id := v_convite.oficina_id;
      v_role := v_convite.role;
      v_nome := COALESCE(v_convite.nome_convidado, new.raw_user_meta_data->>'nome', new.email);
      UPDATE public.codigos_convite
        SET usado_por = new.id, usado_em = now()
        WHERE id = v_convite.id;
    ELSE
      RAISE EXCEPTION 'Código de convite inválido ou expirado';
    END IF;
  END IF;

  IF v_oficina_id IS NULL THEN
    IF COALESCE(new.raw_user_meta_data->>'allow_new_oficina','') <> 'true' THEN
      RAISE EXCEPTION 'Cadastro requer código de convite. Solicite ao dono da oficina.';
    END IF;
    INSERT INTO public.oficinas (nome, criada_por)
    VALUES (COALESCE(new.raw_user_meta_data->>'oficina_nome','Minha Oficina'), new.id)
    RETURNING id INTO v_oficina_id;
    v_role := 'owner';
    v_nome := COALESCE(new.raw_user_meta_data->>'nome', new.email);
  END IF;

  INSERT INTO public.profiles (id, oficina_id, nome)
  VALUES (new.id, v_oficina_id, v_nome);

  INSERT INTO public.user_roles (user_id, role, oficina_id)
  VALUES (new.id, v_role, v_oficina_id);

  RETURN new;
END;
$function$;

CREATE POLICY "Super admin vê todas oficinas"
  ON public.oficinas FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Super admin vê todos perfis"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Super admin vê todos papéis"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.admin_listar_oficinas()
RETURNS TABLE(id uuid, nome text, criada_em timestamptz, total_membros bigint, total_os bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id, o.nome, o.created_at,
    (SELECT count(*) FROM public.profiles p WHERE p.oficina_id = o.id),
    (SELECT count(*) FROM public.ordens_servico os WHERE os.oficina_id = o.id)
  FROM public.oficinas o
  WHERE public.has_role(auth.uid(), 'super_admin')
  ORDER BY o.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.admin_listar_oficinas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_listar_oficinas() TO authenticated;
