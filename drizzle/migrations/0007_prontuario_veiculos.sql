-- Prontuário do veículo por placa:
-- 1) Adiciona Marca e Cor em veiculos
-- 2) Registra KM e dono da época em cada OS (histórico preservado mesmo após venda do carro)
-- 3) Cria histórico de transferências de proprietário por placa

ALTER TABLE public.veiculos
  ADD COLUMN IF NOT EXISTS marca text,
  ADD COLUMN IF NOT EXISTS cor text;

ALTER TABLE public.ordens_servico
  ADD COLUMN IF NOT EXISTS quilometragem_os integer,
  ADD COLUMN IF NOT EXISTS cliente_id_na_epoca uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cliente_nome_na_epoca text;

CREATE TABLE IF NOT EXISTS public.veiculo_proprietarios_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  veiculo_id uuid REFERENCES public.veiculos(id) ON DELETE SET NULL,
  placa text NOT NULL,
  cliente_anterior_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  cliente_anterior_nome text,
  cliente_novo_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  cliente_novo_nome text NOT NULL,
  quilometragem_transferencia integer,
  observacao text,
  registrado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS veiculo_prop_hist_oficina_placa_idx
  ON public.veiculo_proprietarios_historico (oficina_id, placa, created_at DESC);

GRANT SELECT, INSERT ON public.veiculo_proprietarios_historico TO authenticated;
GRANT ALL ON public.veiculo_proprietarios_historico TO service_role;
ALTER TABLE public.veiculo_proprietarios_historico ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "veiculo_prop_hist_select" ON public.veiculo_proprietarios_historico;
CREATE POLICY "veiculo_prop_hist_select" ON public.veiculo_proprietarios_historico
  FOR SELECT TO authenticated
  USING (oficina_id = public.current_oficina_id());

DROP POLICY IF EXISTS "veiculo_prop_hist_insert" ON public.veiculo_proprietarios_historico;
CREATE POLICY "veiculo_prop_hist_insert" ON public.veiculo_proprietarios_historico
  FOR INSERT TO authenticated
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );
