
-- Tabela de lembretes pós-venda
CREATE TABLE public.lembretes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  veiculo_id uuid REFERENCES public.veiculos(id) ON DELETE SET NULL,
  os_id uuid REFERENCES public.ordens_servico(id) ON DELETE SET NULL,
  tipo text NOT NULL DEFAULT 'revisao',
  mensagem text,
  agendado_para date NOT NULL,
  enviado boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lembretes TO authenticated;
GRANT ALL ON public.lembretes TO service_role;

ALTER TABLE public.lembretes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lembretes_por_oficina" ON public.lembretes
  FOR ALL TO authenticated
  USING (oficina_id = public.current_oficina_id())
  WITH CHECK (oficina_id = public.current_oficina_id());

-- Trigger: ao finalizar OS, agenda lembrete de revisão em 90 dias
CREATE OR REPLACE FUNCTION public.agendar_lembrete_pos_venda()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cliente uuid;
BEGIN
  IF NEW.status = 'Finalizado' AND (OLD.status IS DISTINCT FROM 'Finalizado') THEN
    SELECT cliente_id INTO v_cliente FROM public.veiculos WHERE id = NEW.veiculo_id;
    IF v_cliente IS NOT NULL THEN
      INSERT INTO public.lembretes (oficina_id, cliente_id, veiculo_id, os_id, tipo, mensagem, agendado_para)
      VALUES (
        NEW.oficina_id, v_cliente, NEW.veiculo_id, NEW.id,
        'revisao',
        'Passaram-se 90 dias desde seu último serviço. Que tal uma revisão preventiva?',
        (now() + interval '90 days')::date
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_agendar_lembrete ON public.ordens_servico;
CREATE TRIGGER trg_agendar_lembrete
  AFTER UPDATE ON public.ordens_servico
  FOR EACH ROW EXECUTE FUNCTION public.agendar_lembrete_pos_venda();
