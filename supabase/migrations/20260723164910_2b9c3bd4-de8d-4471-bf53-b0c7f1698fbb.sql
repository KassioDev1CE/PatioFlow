
-- 1) Snapshot de versões da OS
CREATE TABLE IF NOT EXISTS public.os_versoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL,
  os_id uuid NOT NULL REFERENCES public.ordens_servico(id) ON DELETE CASCADE,
  versao integer NOT NULL,
  status text NOT NULL,
  sintomas text,
  avarias_texto text,
  itens jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_aprovado numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.os_versoes TO authenticated;
GRANT ALL ON public.os_versoes TO service_role;

ALTER TABLE public.os_versoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "os_versoes_tenant" ON public.os_versoes
  FOR ALL TO authenticated
  USING (oficina_id = public.current_oficina_id())
  WITH CHECK (oficina_id = public.current_oficina_id());

CREATE INDEX IF NOT EXISTS os_versoes_os_id_idx ON public.os_versoes(os_id, versao DESC);

-- 2) Função de snapshot chamada pelo bump
CREATE OR REPLACE FUNCTION public.snapshot_os_versao(_os_id uuid, _versao integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_os public.ordens_servico%ROWTYPE;
  v_itens jsonb;
  v_total numeric;
BEGIN
  SELECT * INTO v_os FROM public.ordens_servico WHERE id = _os_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'nome_item', nome_item, 'valor', valor,
    'quantidade', quantidade, 'status_item', status_item,
    'peca_id', peca_id
  ) ORDER BY created_at), '[]'::jsonb)
  INTO v_itens
  FROM public.itens_orcamento WHERE os_id = _os_id;

  SELECT COALESCE(SUM(valor),0) INTO v_total
  FROM public.itens_orcamento WHERE os_id = _os_id AND status_item = 'Aprovado';

  INSERT INTO public.os_versoes (oficina_id, os_id, versao, status, sintomas, avarias_texto, itens, total_aprovado)
  VALUES (v_os.oficina_id, _os_id, _versao, v_os.status, v_os.sintomas, v_os.avarias_texto, v_itens, v_total);
END;
$$;

-- 3) Atualiza bump para snapshotar após incrementar
CREATE OR REPLACE FUNCTION public.bump_os_versao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_os UUID; v_new INT;
BEGIN
  v_os := COALESCE(NEW.os_id, OLD.os_id);
  IF v_os IS NOT NULL THEN
    UPDATE public.ordens_servico SET versao = versao + 1
      WHERE id = v_os RETURNING versao INTO v_new;
    PERFORM public.snapshot_os_versao(v_os, v_new);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 4) Notificação automática de cliente por evento (status muda)
CREATE OR REPLACE FUNCTION public.notificar_cliente_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cliente uuid;
  v_msg text;
  v_tipo text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  SELECT cliente_id INTO v_cliente FROM public.veiculos WHERE id = NEW.veiculo_id;
  IF v_cliente IS NULL THEN RETURN NEW; END IF;

  v_tipo := 'evento_' || lower(replace(NEW.status, ' ', '_'));
  v_msg := CASE NEW.status
    WHEN 'Aguardando Aprovação' THEN 'Seu orçamento está pronto! Acesse e aprove os itens para iniciarmos o serviço.'
    WHEN 'Em Execução' THEN 'Boa notícia: os serviços aprovados no seu veículo já começaram.'
    WHEN 'Finalizado' THEN 'Serviço finalizado! Seu veículo já pode ser retirado.'
    ELSE 'Atualização no seu serviço: status agora é "' || NEW.status || '".'
  END;

  INSERT INTO public.lembretes (oficina_id, cliente_id, veiculo_id, os_id, tipo, mensagem, agendado_para)
  VALUES (NEW.oficina_id, v_cliente, NEW.veiculo_id, NEW.id, v_tipo, v_msg, CURRENT_DATE);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notificar_cliente_status ON public.ordens_servico;
CREATE TRIGGER trg_notificar_cliente_status
  AFTER UPDATE OF status ON public.ordens_servico
  FOR EACH ROW EXECUTE FUNCTION public.notificar_cliente_status();

-- 5) Snapshot inicial da versão 1 na criação da OS
CREATE OR REPLACE FUNCTION public.snapshot_os_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.snapshot_os_versao(NEW.id, COALESCE(NEW.versao, 1));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_snapshot_os_v1 ON public.ordens_servico;
CREATE TRIGGER trg_snapshot_os_v1
  AFTER INSERT ON public.ordens_servico
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_os_v1();
