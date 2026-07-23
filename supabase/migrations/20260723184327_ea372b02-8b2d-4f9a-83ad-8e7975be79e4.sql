
-- 1) AUDIT LOG
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid,
  user_id uuid,
  actor_nome text,
  actor_role text,
  entidade text NOT NULL,
  entidade_id uuid,
  acao text NOT NULL,
  detalhes jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_ver_oficina" ON public.audit_log;
CREATE POLICY "audit_ver_oficina" ON public.audit_log FOR SELECT
  USING (
    has_role(auth.uid(),'super_admin')
    OR (oficina_id = current_oficina_id() AND has_role(auth.uid(),'owner'))
  );

CREATE INDEX IF NOT EXISTS idx_audit_oficina_created ON public.audit_log(oficina_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.log_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_ofi uuid;
  v_nome text;
  v_role text;
BEGIN
  v_ofi := COALESCE(NEW.oficina_id, OLD.oficina_id);
  SELECT nome INTO v_nome FROM public.profiles WHERE id = auth.uid();
  SELECT role::text INTO v_role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
  INSERT INTO public.audit_log(oficina_id, user_id, actor_nome, actor_role, entidade, entidade_id, acao, detalhes)
  VALUES (
    v_ofi, auth.uid(), v_nome, v_role,
    TG_TABLE_NAME, COALESCE(NEW.id, OLD.id), TG_OP,
    jsonb_build_object(
      'antes', CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(OLD) END,
      'depois', CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(NEW) END
    )
  );
  RETURN COALESCE(NEW, OLD);
END; $$;

DROP TRIGGER IF EXISTS trg_audit_os ON public.ordens_servico;
CREATE TRIGGER trg_audit_os AFTER INSERT OR UPDATE OR DELETE ON public.ordens_servico
  FOR EACH ROW EXECUTE FUNCTION public.log_change();

DROP TRIGGER IF EXISTS trg_audit_itens ON public.itens_orcamento;
CREATE TRIGGER trg_audit_itens AFTER INSERT OR UPDATE OR DELETE ON public.itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.log_change();

DROP TRIGGER IF EXISTS trg_audit_pecas ON public.pecas;
CREATE TRIGGER trg_audit_pecas AFTER INSERT OR UPDATE OR DELETE ON public.pecas
  FOR EACH ROW EXECUTE FUNCTION public.log_change();

-- 2) ASSINATURA POR ITEM
ALTER TABLE public.itens_orcamento
  ADD COLUMN IF NOT EXISTS assinatura_url text,
  ADD COLUMN IF NOT EXISTS assinatura_em timestamptz;

-- 3) ESTOQUE: mecânico só lê
DROP POLICY IF EXISTS pecas_por_oficina ON public.pecas;
CREATE POLICY "pecas_select" ON public.pecas FOR SELECT
  USING (oficina_id = current_oficina_id());
CREATE POLICY "pecas_insert" ON public.pecas FOR INSERT
  WITH CHECK (oficina_id = current_oficina_id() AND (has_role(auth.uid(),'owner') OR has_role(auth.uid(),'atendente')));
CREATE POLICY "pecas_update" ON public.pecas FOR UPDATE
  USING (oficina_id = current_oficina_id() AND (has_role(auth.uid(),'owner') OR has_role(auth.uid(),'atendente')))
  WITH CHECK (oficina_id = current_oficina_id() AND (has_role(auth.uid(),'owner') OR has_role(auth.uid(),'atendente')));
CREATE POLICY "pecas_delete" ON public.pecas FOR DELETE
  USING (oficina_id = current_oficina_id() AND has_role(auth.uid(),'owner'));
