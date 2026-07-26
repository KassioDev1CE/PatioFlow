
-- Allow super admin to manage all invites
DROP POLICY IF EXISTS "Super admin gerencia todos convites" ON public.codigos_convite;
CREATE POLICY "Super admin gerencia todos convites"
  ON public.codigos_convite
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Create invite (super admin, any oficina)
CREATE OR REPLACE FUNCTION public.admin_criar_convite(
  _oficina_id uuid,
  _role app_role,
  _nome text DEFAULT NULL,
  _email text DEFAULT NULL,
  _telefone text DEFAULT NULL,
  _expira_em timestamptz DEFAULT NULL
) RETURNS TABLE(id uuid, codigo text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_codigo text;
  v_id uuid;
  v_prefix text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  IF _role = 'super_admin' THEN
    RAISE EXCEPTION 'Convites não podem conceder papel super_admin';
  END IF;
  IF _oficina_id IS NULL THEN
    RAISE EXCEPTION 'Oficina obrigatória';
  END IF;

  v_prefix := CASE _role
    WHEN 'owner' THEN 'OWN'
    WHEN 'atendente' THEN 'ATD'
    ELSE 'MEC'
  END;
  v_codigo := v_prefix || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO public.codigos_convite (oficina_id, codigo, role, criado_por, nome_convidado, email_convidado, telefone_convidado, expira_em)
  VALUES (_oficina_id, v_codigo, _role, auth.uid(), NULLIF(_nome,''), NULLIF(_email,''), NULLIF(_telefone,''),
          COALESCE(_expira_em, now() + interval '30 days'))
  RETURNING codigos_convite.id INTO v_id;

  RETURN QUERY SELECT v_id, v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_listar_convites()
RETURNS TABLE(
  id uuid, codigo text, role text, oficina_id uuid, oficina_nome text,
  nome_convidado text, email_convidado text, telefone_convidado text,
  criado_por_nome text, usado_por_nome text, usado_em timestamptz,
  expira_em timestamptz, created_at timestamptz, status text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.id, c.codigo, c.role::text, c.oficina_id, o.nome,
    c.nome_convidado, c.email_convidado, c.telefone_convidado,
    pc.nome, pu.nome, c.usado_em, c.expira_em, c.created_at,
    CASE
      WHEN c.usado_por IS NOT NULL THEN 'Usado'
      WHEN c.expira_em IS NOT NULL AND c.expira_em < now() THEN 'Expirado'
      ELSE 'Pendente'
    END
  FROM public.codigos_convite c
  LEFT JOIN public.oficinas o ON o.id = c.oficina_id
  LEFT JOIN public.profiles pc ON pc.id = c.criado_por
  LEFT JOIN public.profiles pu ON pu.id = c.usado_por
  WHERE public.has_role(auth.uid(), 'super_admin')
  ORDER BY c.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.admin_revogar_convite(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  DELETE FROM public.codigos_convite WHERE id = _id AND usado_por IS NULL;
END;
$$;

-- Replace user's role (keeps super_admin untouched)
CREATE OR REPLACE FUNCTION public.admin_definir_role_v2(_user_id uuid, _role app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_oficina uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _role = 'super_admin' THEN RAISE EXCEPTION 'Use admin_definir_role para conceder super_admin'; END IF;
  SELECT oficina_id INTO v_oficina FROM public.profiles WHERE id = _user_id;
  IF v_oficina IS NULL THEN RAISE EXCEPTION 'Usuário sem oficina vinculada'; END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id AND role <> 'super_admin';
  INSERT INTO public.user_roles (user_id, role, oficina_id)
  VALUES (_user_id, _role, v_oficina)
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_criar_convite(uuid, app_role, text, text, text, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_listar_convites() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_revogar_convite(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_definir_role_v2(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_criar_convite(uuid, app_role, text, text, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_listar_convites() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revogar_convite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_definir_role_v2(uuid, app_role) TO authenticated;
