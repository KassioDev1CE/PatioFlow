-- Tabela de agendamentos de serviços
CREATE TABLE agendamentos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  oficina_id UUID NOT NULL REFERENCES oficinas(id) ON DELETE CASCADE,
  cliente_nome TEXT NOT NULL,
  cliente_whatsapp TEXT NOT NULL,
  veiculo_placa TEXT NOT NULL,
  veiculo_modelo TEXT,
  servico_descricao TEXT NOT NULL,
  data_agendamento TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'confirmado', 'rejeitado', 'cancelado')),
  observacao TEXT,
  resposta_por TEXT,
  respondido_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_agendamentos_oficina ON agendamentos(oficina_id);
CREATE INDEX idx_agendamentos_status ON agendamentos(status);
CREATE INDEX idx_agendamentos_data ON agendamentos(data_agendamento);

-- RLS
ALTER TABLE agendamentos ENABLE ROW LEVEL SECURITY;

-- Policy: can create (public scheduling form)
CREATE POLICY "Anyone can create agendamento"
  ON agendamentos FOR INSERT
  WITH CHECK (true);

-- Policy: oficina members can view their own
CREATE POLICY "Oficina members can view agendamentos"
  ON agendamentos FOR SELECT
  USING (oficina_id IN (
    SELECT oficina_id FROM profiles WHERE id = auth.uid()
  ));

-- Policy: oficina members can update (confirm/reject)
CREATE POLICY "Oficina members can update agendamentos"
  ON agendamentos FOR UPDATE
  USING (oficina_id IN (
    SELECT oficina_id FROM profiles WHERE id = auth.uid()
  ));
