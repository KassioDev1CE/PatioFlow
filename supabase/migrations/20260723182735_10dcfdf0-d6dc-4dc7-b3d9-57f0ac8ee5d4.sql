
-- ============ Tabela de visualizações do link de acompanhamento ============
CREATE TABLE IF NOT EXISTS public.rastreio_visualizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid REFERENCES public.oficinas(id) ON DELETE SET NULL,
  veiculo_id uuid REFERENCES public.veiculos(id) ON DELETE SET NULL,
  placa text NOT NULL,
  user_agent text,
  origem text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.rastreio_visualizacoes TO authenticated;
GRANT ALL ON public.rastreio_visualizacoes TO service_role;

ALTER TABLE public.rastreio_visualizacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super admin lê visualizações" ON public.rastreio_visualizacoes;
CREATE POLICY "super admin lê visualizações"
  ON public.rastreio_visualizacoes FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX IF NOT EXISTS idx_rastreio_created ON public.rastreio_visualizacoes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rastreio_placa ON public.rastreio_visualizacoes(placa);
CREATE INDEX IF NOT EXISTS idx_rastreio_oficina ON public.rastreio_visualizacoes(oficina_id);

-- ============ RPCs de administração ============
CREATE OR REPLACE FUNCTION public.admin_listar_usuarios()
RETURNS TABLE(
  user_id uuid,
  email text,
  nome text,
  oficina_id uuid,
  oficina_nome text,
  roles text[],
  criado_em timestamptz,
  ultimo_login timestamptz
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    u.email::text,
    p.nome,
    p.oficina_id,
    o.nome,
    COALESCE((SELECT array_agg(r.role::text ORDER BY r.role) FROM public.user_roles r WHERE r.user_id = p.id), ARRAY[]::text[]),
    u.created_at,
    u.last_sign_in_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.oficinas o ON o.id = p.oficina_id
  WHERE public.has_role(auth.uid(), 'super_admin')
  ORDER BY u.created_at DESC NULLS LAST;
$$;

REVOKE ALL ON FUNCTION public.admin_listar_usuarios() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_listar_usuarios() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_listar_os_recentes(_limit int DEFAULT 50)
RETURNS TABLE(
  id uuid,
  oficina_id uuid,
  oficina_nome text,
  placa text,
  status text,
  created_at timestamptz,
  versao int
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT os.id, os.oficina_id, o.nome, v.placa, os.status, os.created_at, os.versao
  FROM public.ordens_servico os
  LEFT JOIN public.oficinas o ON o.id = os.oficina_id
  LEFT JOIN public.veiculos v ON v.id = os.veiculo_id
  WHERE public.has_role(auth.uid(), 'super_admin')
  ORDER BY os.created_at DESC
  LIMIT COALESCE(_limit, 50);
$$;
REVOKE ALL ON FUNCTION public.admin_listar_os_recentes(int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_listar_os_recentes(int) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_metricas_globais()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  SELECT jsonb_build_object(
    'oficinas', (SELECT count(*) FROM public.oficinas),
    'usuarios', (SELECT count(*) FROM public.profiles),
    'os_total', (SELECT count(*) FROM public.ordens_servico),
    'os_abertas', (SELECT count(*) FROM public.ordens_servico WHERE status <> 'Finalizado'),
    'os_finalizadas', (SELECT count(*) FROM public.ordens_servico WHERE status = 'Finalizado'),
    'faturamento_total', (SELECT COALESCE(SUM(valor_total),0) FROM public.financeiro_receber WHERE status_pagamento = 'Pago'),
    'faturamento_pendente', (SELECT COALESCE(SUM(valor_total),0) FROM public.financeiro_receber WHERE status_pagamento <> 'Pago'),
    'visualizacoes_30d', (SELECT count(*) FROM public.rastreio_visualizacoes WHERE created_at > now() - interval '30 days'),
    'visualizacoes_hoje', (SELECT count(*) FROM public.rastreio_visualizacoes WHERE created_at::date = current_date),
    'pecas_estoque', (SELECT count(*) FROM public.pecas),
    'alertas_estoque_abertos', (SELECT count(*) FROM public.alertas_estoque WHERE resolvido_em IS NULL)
  ) INTO r;
  RETURN r;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_metricas_globais() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_metricas_globais() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_listar_visualizacoes(_limit int DEFAULT 100)
RETURNS TABLE(
  id uuid, placa text, oficina_nome text, created_at timestamptz, user_agent text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rv.id, rv.placa, o.nome, rv.created_at, rv.user_agent
  FROM public.rastreio_visualizacoes rv
  LEFT JOIN public.oficinas o ON o.id = rv.oficina_id
  WHERE public.has_role(auth.uid(), 'super_admin')
  ORDER BY rv.created_at DESC
  LIMIT COALESCE(_limit, 100);
$$;
REVOKE ALL ON FUNCTION public.admin_listar_visualizacoes(int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_listar_visualizacoes(int) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_definir_role(_user_id uuid, _role app_role, _conceder boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_oficina uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  SELECT oficina_id INTO v_oficina FROM public.profiles WHERE id = _user_id;
  IF _conceder THEN
    INSERT INTO public.user_roles (user_id, role, oficina_id)
    VALUES (_user_id, _role, CASE WHEN _role = 'super_admin' THEN NULL ELSE v_oficina END)
    ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id = _user_id AND role = _role;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_definir_role(uuid, app_role, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_definir_role(uuid, app_role, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.registrar_visualizacao_rastreio(_placa text, _user_agent text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_veic uuid; v_ofi uuid; v_placa text;
BEGIN
  v_placa := upper(regexp_replace(coalesce(_placa,''), '[^A-Z0-9]', '', 'g'));
  IF v_placa = '' THEN RETURN; END IF;
  SELECT id, (SELECT oficina_id FROM public.ordens_servico WHERE veiculo_id = veiculos.id ORDER BY created_at DESC LIMIT 1)
    INTO v_veic, v_ofi
  FROM public.veiculos WHERE upper(regexp_replace(placa,'[^A-Z0-9]','','g')) = v_placa LIMIT 1;
  INSERT INTO public.rastreio_visualizacoes (placa, veiculo_id, oficina_id, user_agent, origem)
  VALUES (v_placa, v_veic, v_ofi, left(coalesce(_user_agent,''), 300), 'web');
END;
$$;
REVOKE ALL ON FUNCTION public.registrar_visualizacao_rastreio(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.registrar_visualizacao_rastreio(text, text) TO anon, authenticated, service_role;
