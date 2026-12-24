-- Módulo Fiscal NF-e (55) / NFC-e (65) integrado ao microserviço nfephp-org/sped-nfe
-- IMPORTANTE: nunca armazene senha ou arquivo .pfx do certificado digital A1 em colunas de texto puro aqui.
-- O certificado A1 deve residir apenas no microserviço PHP sped-nfe (variáveis de ambiente / cofre seguro).

CREATE TABLE IF NOT EXISTS public.oficina_fiscal_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL UNIQUE REFERENCES public.oficinas(id) ON DELETE CASCADE,
  razao_social text NOT NULL DEFAULT '',
  nome_fantasia text,
  cnpj text NOT NULL DEFAULT '',
  inscricao_estadual text DEFAULT 'ISENTO',
  inscricao_municipal text,
  regime_tributario smallint NOT NULL DEFAULT 1 CHECK (regime_tributario IN (1, 2, 3, 4)),
  uf text NOT NULL DEFAULT 'CE',
  codigo_uf_ibge text NOT NULL DEFAULT '23',
  municipio text NOT NULL DEFAULT '',
  codigo_municipio_ibge text NOT NULL DEFAULT '',
  logradouro text NOT NULL DEFAULT '',
  numero text NOT NULL DEFAULT 'S/N',
  complemento text,
  bairro text NOT NULL DEFAULT '',
  cep text NOT NULL DEFAULT '',
  telefone text,
  ambiente text NOT NULL DEFAULT 'homologacao' CHECK (ambiente IN ('homologacao', 'producao')),
  serie_nfe integer NOT NULL DEFAULT 1 CHECK (serie_nfe >= 1),
  proximo_numero_nfe integer NOT NULL DEFAULT 1 CHECK (proximo_numero_nfe >= 1),
  serie_nfce integer NOT NULL DEFAULT 1 CHECK (serie_nfce >= 1),
  proximo_numero_nfce integer NOT NULL DEFAULT 1 CHECK (proximo_numero_nfce >= 1),
  csc_id text,
  natureza_operacao_padrao text NOT NULL DEFAULT 'VENDA DE MERCADORIA',
  cfop_padrao text NOT NULL DEFAULT '5102',
  ncm_padrao text NOT NULL DEFAULT '87089990',
  csosn_padrao text NOT NULL DEFAULT '102',
  cst_padrao text NOT NULL DEFAULT '00',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.oficina_fiscal_config TO authenticated;
GRANT ALL ON public.oficina_fiscal_config TO service_role;
ALTER TABLE public.oficina_fiscal_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "oficina_fiscal_config_select" ON public.oficina_fiscal_config;
CREATE POLICY "oficina_fiscal_config_select" ON public.oficina_fiscal_config
  FOR SELECT TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "oficina_fiscal_config_insert" ON public.oficina_fiscal_config;
CREATE POLICY "oficina_fiscal_config_insert" ON public.oficina_fiscal_config
  FOR INSERT TO authenticated
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND public.has_role(auth.uid(), 'owner')
  );

DROP POLICY IF EXISTS "oficina_fiscal_config_update" ON public.oficina_fiscal_config;
CREATE POLICY "oficina_fiscal_config_update" ON public.oficina_fiscal_config
  FOR UPDATE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND public.has_role(auth.uid(), 'owner')
  )
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND public.has_role(auth.uid(), 'owner')
  );

CREATE TABLE IF NOT EXISTS public.notas_fiscais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  origem_tipo text NOT NULL DEFAULT 'avulsa' CHECK (origem_tipo IN ('os', 'pdv', 'avulsa')),
  origem_id text,
  modelo text NOT NULL DEFAULT '55' CHECK (modelo IN ('55', '65')),
  serie integer NOT NULL DEFAULT 1,
  numero integer NOT NULL DEFAULT 1,
  chave_acesso text NOT NULL,
  protocolo text,
  ambiente text NOT NULL DEFAULT 'homologacao' CHECK (ambiente IN ('homologacao', 'producao')),
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'autorizada', 'rejeitada', 'cancelada')),
  cstat text,
  motivo_status text,
  natureza_operacao text NOT NULL DEFAULT 'VENDA DE MERCADORIA',
  forma_pagamento_sefaz text NOT NULL DEFAULT '17',
  emitente_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  destinatario_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  itens_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  desconto numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0,
  xml_conteudo text NOT NULL,
  xml_autorizado text,
  observacao text,
  justificativa_cancelamento text,
  emitido_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notas_fiscais_oficina_created_idx
  ON public.notas_fiscais (oficina_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notas_fiscais_chave_idx
  ON public.notas_fiscais (chave_acesso);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notas_fiscais TO authenticated;
GRANT ALL ON public.notas_fiscais TO service_role;
ALTER TABLE public.notas_fiscais ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notas_fiscais_select" ON public.notas_fiscais;
CREATE POLICY "notas_fiscais_select" ON public.notas_fiscais
  FOR SELECT TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "notas_fiscais_insert" ON public.notas_fiscais;
CREATE POLICY "notas_fiscais_insert" ON public.notas_fiscais
  FOR INSERT TO authenticated
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "notas_fiscais_update" ON public.notas_fiscais;
CREATE POLICY "notas_fiscais_update" ON public.notas_fiscais
  FOR UPDATE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  )
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "notas_fiscais_delete" ON public.notas_fiscais;
CREATE POLICY "notas_fiscais_delete" ON public.notas_fiscais
  FOR DELETE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND public.has_role(auth.uid(), 'owner')
    AND status IN ('rascunho', 'rejeitada')
  );
