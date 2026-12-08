-- Edição e exclusão de vendas do PDV com estorno e reajuste automático de estoque

GRANT UPDATE ON public.vendas_pdv TO authenticated;
GRANT UPDATE, DELETE ON public.vendas_pdv_itens TO authenticated;

DROP POLICY IF EXISTS "vendas_pdv_update" ON public.vendas_pdv;
CREATE POLICY "vendas_pdv_update" ON public.vendas_pdv
  FOR UPDATE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  )
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "vendas_pdv_delete" ON public.vendas_pdv;
CREATE POLICY "vendas_pdv_delete" ON public.vendas_pdv
  FOR DELETE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "vendas_pdv_itens_update" ON public.vendas_pdv_itens;
CREATE POLICY "vendas_pdv_itens_update" ON public.vendas_pdv_itens
  FOR UPDATE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  )
  WITH CHECK (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

DROP POLICY IF EXISTS "vendas_pdv_itens_delete" ON public.vendas_pdv_itens;
CREATE POLICY "vendas_pdv_itens_delete" ON public.vendas_pdv_itens
  FOR DELETE TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'atendente'))
  );

-- Exclui venda do PDV e devolve todas as peças vendidas ao estoque
CREATE OR REPLACE FUNCTION public.excluir_venda_pdv(_venda_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_oficina_id uuid;
  v_uid uuid := auth.uid();
  v_venda public.vendas_pdv%ROWTYPE;
  v_item record;
  v_novo_estoque integer;
  v_minimo integer;
  v_devolvidas integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  v_oficina_id := public.current_oficina_id();
  IF v_oficina_id IS NULL THEN
    RAISE EXCEPTION 'Oficina não encontrada para o usuário';
  END IF;

  IF NOT (public.has_role(v_uid, 'owner') OR public.has_role(v_uid, 'atendente')) THEN
    RAISE EXCEPTION 'Sem permissão para excluir vendas no PDV';
  END IF;

  SELECT * INTO v_venda
  FROM public.vendas_pdv
  WHERE id = _venda_id AND oficina_id = v_oficina_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venda não encontrada ou sem permissão';
  END IF;

  FOR v_item IN
    SELECT peca_id, quantidade
    FROM public.vendas_pdv_itens
    WHERE venda_id = _venda_id AND oficina_id = v_oficina_id
  LOOP
    IF v_item.peca_id IS NOT NULL THEN
      UPDATE public.pecas
      SET estoque_atual = estoque_atual + v_item.quantidade
      WHERE id = v_item.peca_id AND oficina_id = v_oficina_id
      RETURNING estoque_atual, estoque_minimo INTO v_novo_estoque, v_minimo;

      IF FOUND AND v_novo_estoque > 0 THEN
        IF v_novo_estoque > COALESCE(v_minimo, 0) THEN
          UPDATE public.alertas_estoque
          SET lido = true
          WHERE peca_id = v_item.peca_id AND oficina_id = v_oficina_id AND lido = false;
        ELSE
          UPDATE public.alertas_estoque
          SET lido = true
          WHERE peca_id = v_item.peca_id AND oficina_id = v_oficina_id AND nivel = 'zerado' AND lido = false;
        END IF;
      END IF;
    END IF;
    v_devolvidas := v_devolvidas + COALESCE(v_item.quantidade, 0);
  END LOOP;

  DELETE FROM public.vendas_pdv WHERE id = _venda_id AND oficina_id = v_oficina_id;

  RETURN jsonb_build_object(
    'venda_id', _venda_id,
    'pecas_devolvidas', v_devolvidas
  );
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_venda_pdv(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.excluir_venda_pdv(uuid) TO authenticated;

-- Edita venda do PDV: estorna itens antigos, valida e baixa novos itens, atualiza venda
CREATE OR REPLACE FUNCTION public.editar_venda_pdv(
  _venda_id uuid,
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
  v_venda public.vendas_pdv%ROWTYPE;
  v_old_item record;
  v_item jsonb;
  v_peca public.pecas%ROWTYPE;
  v_qtd integer;
  v_preco numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_desconto numeric(10,2) := GREATEST(0, COALESCE(_desconto, 0));
  v_total numeric(10,2) := 0;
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
    RAISE EXCEPTION 'Sem permissão para editar vendas no PDV';
  END IF;

  IF _itens IS NULL OR jsonb_array_length(_itens) = 0 THEN
    RAISE EXCEPTION 'A venda precisa ter ao menos uma peça';
  END IF;

  SELECT * INTO v_venda
  FROM public.vendas_pdv
  WHERE id = _venda_id AND oficina_id = v_oficina_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Venda não encontrada ou sem permissão';
  END IF;

  -- 1) Estorna itens antigos para o estoque antes de revalidar os novos
  FOR v_old_item IN
    SELECT peca_id, quantidade
    FROM public.vendas_pdv_itens
    WHERE venda_id = _venda_id AND oficina_id = v_oficina_id
  LOOP
    IF v_old_item.peca_id IS NOT NULL THEN
      UPDATE public.pecas
      SET estoque_atual = estoque_atual + v_old_item.quantidade
      WHERE id = v_old_item.peca_id AND oficina_id = v_oficina_id
      RETURNING estoque_atual, estoque_minimo INTO v_peca.estoque_atual, v_peca.estoque_minimo;

      IF FOUND AND v_peca.estoque_atual > 0 THEN
        IF v_peca.estoque_atual > COALESCE(v_peca.estoque_minimo, 0) THEN
          UPDATE public.alertas_estoque
          SET lido = true
          WHERE peca_id = v_old_item.peca_id AND oficina_id = v_oficina_id AND lido = false;
        ELSE
          UPDATE public.alertas_estoque
          SET lido = true
          WHERE peca_id = v_old_item.peca_id AND oficina_id = v_oficina_id AND nivel = 'zerado' AND lido = false;
        END IF;
      END IF;
    END IF;
  END LOOP;

  -- 2) Valida novos itens com o estoque já estornado
  FOR v_item IN SELECT * FROM jsonb_array_elements(_itens)
  LOOP
    v_qtd := GREATEST(0, COALESCE((v_item->>'quantidade')::integer, 0));
    IF v_qtd <= 0 THEN
      RAISE EXCEPTION 'Quantidade inválida para item da venda';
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

  -- 3) Substitui itens e baixa estoque novamente
  DELETE FROM public.vendas_pdv_itens WHERE venda_id = _venda_id AND oficina_id = v_oficina_id;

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
      _venda_id, v_oficina_id, v_peca.id, v_peca.nome, v_peca.sku,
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

  -- 4) Atualiza cabeçalho da venda
  UPDATE public.vendas_pdv
  SET
    cliente_id = _cliente_id,
    cliente_nome = COALESCE(NULLIF(trim(_cliente_nome), ''), 'Consumidor final'),
    forma_pagamento = COALESCE(NULLIF(trim(_forma_pagamento), ''), 'PIX'),
    subtotal = v_subtotal,
    desconto = v_desconto,
    total = v_total,
    observacao = NULLIF(trim(_observacao), '')
  WHERE id = _venda_id AND oficina_id = v_oficina_id;

  RETURN jsonb_build_object(
    'venda_id', _venda_id,
    'subtotal', v_subtotal,
    'desconto', v_desconto,
    'total', v_total,
    'alertas', v_alertas
  );
END;
$$;

REVOKE ALL ON FUNCTION public.editar_venda_pdv(uuid, uuid, text, text, numeric, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.editar_venda_pdv(uuid, uuid, text, text, numeric, text, jsonb) TO authenticated;

-- Exclui Ordem de Serviço e devolve ao estoque as peças já baixadas (baixado_estoque = true)
CREATE OR REPLACE FUNCTION public.excluir_ordem_servico(_os_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_oficina_id uuid;
  v_uid uuid := auth.uid();
  v_item record;
  v_novo_estoque integer;
  v_minimo integer;
  v_devolvidas integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  v_oficina_id := public.current_oficina_id();
  IF v_oficina_id IS NULL THEN
    RAISE EXCEPTION 'Oficina não encontrada para o usuário';
  END IF;

  IF NOT public.has_role(v_uid, 'owner') THEN
    RAISE EXCEPTION 'Apenas o proprietário pode excluir ordens de serviço';
  END IF;

  PERFORM 1 FROM public.ordens_servico
  WHERE id = _os_id AND oficina_id = v_oficina_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ordem de serviço não encontrada ou sem permissão';
  END IF;

  FOR v_item IN
    SELECT peca_id, quantidade
    FROM public.itens_orcamento
    WHERE os_id = _os_id
      AND oficina_id = v_oficina_id
      AND peca_id IS NOT NULL
      AND baixado_estoque = true
  LOOP
    UPDATE public.pecas
    SET estoque_atual = estoque_atual + COALESCE(v_item.quantidade, 1)
    WHERE id = v_item.peca_id AND oficina_id = v_oficina_id
    RETURNING estoque_atual, estoque_minimo INTO v_novo_estoque, v_minimo;

    IF FOUND AND v_novo_estoque > 0 THEN
      IF v_novo_estoque > COALESCE(v_minimo, 0) THEN
        UPDATE public.alertas_estoque
        SET lido = true
        WHERE peca_id = v_item.peca_id AND oficina_id = v_oficina_id AND lido = false;
      ELSE
        UPDATE public.alertas_estoque
        SET lido = true
        WHERE peca_id = v_item.peca_id AND oficina_id = v_oficina_id AND nivel = 'zerado' AND lido = false;
      END IF;
    END IF;

    v_devolvidas := v_devolvidas + COALESCE(v_item.quantidade, 1);
  END LOOP;

  DELETE FROM public.ordens_servico WHERE id = _os_id AND oficina_id = v_oficina_id;

  RETURN jsonb_build_object(
    'os_id', _os_id,
    'pecas_devolvidas', v_devolvidas
  );
END;
$$;

REVOKE ALL ON FUNCTION public.excluir_ordem_servico(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.excluir_ordem_servico(uuid) TO authenticated;
