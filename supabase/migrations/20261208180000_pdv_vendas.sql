-- Tabelas de Venda de Balcão (PDV) e baixa atômica de estoque com alertas

CREATE TABLE IF NOT EXISTS public.vendas_pdv (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  cliente_nome text NOT NULL DEFAULT 'Consumidor final',
  forma_pagamento text NOT NULL DEFAULT 'PIX',
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  desconto numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  observacao text,
  vendedor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vendas_pdv_oficina_created_idx
  ON public.vendas_pdv (oficina_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vendas_pdv_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venda_id uuid NOT NULL REFERENCES public.vendas_pdv(id) ON DELETE CASCADE,
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  peca_id uuid REFERENCES public.pecas(id) ON DELETE SET NULL,
  nome_peca text NOT NULL,
  sku text,
  quantidade integer NOT NULL CHECK (quantidade > 0),
  preco_unitario numeric(10,2) NOT NULL DEFAULT 0,
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vendas_pdv_itens_venda_idx
  ON public.vendas_pdv_itens (venda_id);

GRANT SELECT, INSERT, DELETE ON public.vendas_pdv TO authenticated;
GRANT ALL ON public.vendas_pdv TO service_role;
ALTER TABLE public.vendas_pdv ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vendas_pdv_select" ON public.vendas_pdv;
CREATE POLICY "vendas_pdv_select" ON public.vendas_pdv
  FOR SELECT TO authenticated
  USING (oficina_id = public.current_oficina_id());

DROP POLICY IF EXISTS "vendas_pdv_insert" ON public.vendas_pdv;
CREATE POLICY "vendas_pdv_insert" ON public.vendas_pdv
  FOR INSERT TO authenticated
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "vendas_pdv_delete" ON public.vendas_pdv;
CREATE POLICY "vendas_pdv_delete" ON public.vendas_pdv
  FOR DELETE TO authenticated
  USING (oficina_id = public.current_oficina_id() AND public.has_role(auth.uid(), 'owner'));

GRANT SELECT, INSERT ON public.vendas_pdv_itens TO authenticated;
GRANT ALL ON public.vendas_pdv_itens TO service_role;
ALTER TABLE public.vendas_pdv_itens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vendas_pdv_itens_select" ON public.vendas_pdv_itens;
CREATE POLICY "vendas_pdv_itens_select" ON public.vendas_pdv_itens
  FOR SELECT TO authenticated
  USING (oficina_id = public.current_oficina_id());

DROP POLICY IF EXISTS "vendas_pdv_itens_insert" ON public.vendas_pdv_itens;
CREATE POLICY "vendas_pdv_itens_insert" ON public.vendas_pdv_itens
  FOR INSERT TO authenticated
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

-- Registro atômico de venda balcão: trava linhas de peças, dá baixa e gera alertas de estoque baixo/zerado
CREATE OR REPLACE FUNCTION public.registrar_venda_pdv(
  _cliente_id uuid DEFAULT NULL,
  _cliente_nome text DEFAULT 'Consumidor final',
  _forma_pagamento text DEFAULT 'PIX',
  _desconto numeric DEFAULT 0,
  _observacao text DEFAULT NULL,
  _itens jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_oficina_id uuid;
  v_uid uuid := auth.uid();
  v_venda_id uuid;
  v_subtotal numeric(10,2) := 0;
  v_desconto numeric(10,2) := GREATEST(0, COALESCE(_desconto, 0));
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_peca public.pecas%ROWTYPE;
  v_qtd integer;
  v_preco numeric(10,2);
  v_novo_estoque integer;
  v_alertas jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  v_oficina_id := public.current_oficina_id();
  IF v_oficina_id IS NULL THEN
    RAISE EXCEPTION 'Oficina não encontrada para o usuário';
  END IF;

  IF NOT (public.has_role(v_uid, 'owner') OR public.has_role(v_uid, 'atendente')) THEN
    RAISE EXCEPTION 'Sem permissão para realizar vendas no PDV';
  END IF;

  IF _itens IS NULL OR jsonb_array_length(_itens) = 0 THEN
    RAISE EXCEPTION 'Adicione ao menos uma peça ao carrinho';
  END IF;

  -- 1) Validação e cálculo com lock nas peças
  FOR v_item IN SELECT * FROM jsonb_array_elements(_itens)
  LOOP
    v_qtd := GREATEST(0, COALESCE((v_item->>'quantidade')::integer, 0));
    IF v_qtd <= 0 THEN
      RAISE EXCEPTION 'Quantidade inválida para item do carrinho';
    END IF;

    SELECT * INTO v_peca
    FROM public.pecas
    WHERE id = (v_item->>'peca_id')::uuid
      AND oficina_id = v_oficina_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Peça não encontrada no estoque desta oficina';
    END IF;

    IF v_peca.estoque_atual < v_qtd THEN
      RAISE EXCEPTION 'Estoque insuficiente para "%": disponível %, solicitado %',
        v_peca.nome, v_peca.estoque_atual, v_qtd;
    END IF;

    v_preco := COALESCE((v_item->>'preco_unitario')::numeric, v_peca.preco_venda);
    v_subtotal := v_subtotal + (v_preco * v_qtd);
  END LOOP;

  IF v_desconto > v_subtotal THEN
    v_desconto := v_subtotal;
  END IF;
  v_total := GREATEST(0, v_subtotal - v_desconto);

  -- 2) Cria venda
  INSERT INTO public.vendas_pdv (
    oficina_id, cliente_id, cliente_nome, forma_pagamento,
    subtotal, desconto, total, observacao, vendedor_id
  )
  VALUES (
    v_oficina_id,
    _cliente_id,
    COALESCE(NULLIF(trim(_cliente_nome), ''), 'Consumidor final'),
    COALESCE(NULLIF(trim(_forma_pagamento), ''), 'PIX'),
    v_subtotal,
    v_desconto,
    v_total,
    NULLIF(trim(_observacao), ''),
    v_uid
  )
  RETURNING id INTO v_venda_id;

  -- 3) Insere itens, baixa estoque e cria alertas (mesma regra de baixar_estoque_item)
  FOR v_item IN SELECT * FROM jsonb_array_elements(_itens)
  LOOP
    v_qtd := (v_item->>'quantidade')::integer;

    SELECT * INTO v_peca
    FROM public.pecas
    WHERE id = (v_item->>'peca_id')::uuid
      AND oficina_id = v_oficina_id;

    v_preco := COALESCE((v_item->>'preco_unitario')::numeric, v_peca.preco_venda);

    INSERT INTO public.vendas_pdv_itens (
      venda_id, oficina_id, peca_id, nome_peca, sku, quantidade, preco_unitario, subtotal
    )
    VALUES (
      v_venda_id, v_oficina_id, v_peca.id, v_peca.nome, v_peca.sku,
      v_qtd, v_preco, (v_preco * v_qtd)
    );

    UPDATE public.pecas
    SET estoque_atual = estoque_atual - v_qtd
    WHERE id = v_peca.id
    RETURNING estoque_atual INTO v_novo_estoque;

    IF v_novo_estoque <= 0 THEN
      INSERT INTO public.alertas_estoque (oficina_id, peca_id, nivel, estoque_atual)
      VALUES (v_oficina_id, v_peca.id, 'zerado', v_novo_estoque);
      v_alertas := v_alertas || jsonb_build_object(
        'peca_id', v_peca.id, 'nome', v_peca.nome, 'nivel', 'zerado', 'estoque_atual', v_novo_estoque
      );
    ELSIF v_novo_estoque <= v_peca.estoque_minimo THEN
      INSERT INTO public.alertas_estoque (oficina_id, peca_id, nivel, estoque_atual)
      VALUES (v_oficina_id, v_peca.id, 'baixo', v_novo_estoque);
      v_alertas := v_alertas || jsonb_build_object(
        'peca_id', v_peca.id, 'nome', v_peca.nome, 'nivel', 'baixo', 'estoque_atual', v_novo_estoque
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'venda_id', v_venda_id,
    'subtotal', v_subtotal,
    'desconto', v_desconto,
    'total', v_total,
    'alertas', v_alertas
  );
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_venda_pdv(uuid, text, text, numeric, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.registrar_venda_pdv(uuid, text, text, numeric, text, jsonb) TO authenticated;
