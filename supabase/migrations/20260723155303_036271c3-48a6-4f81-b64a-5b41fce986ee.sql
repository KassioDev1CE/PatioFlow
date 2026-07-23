
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.pecas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  sku text,
  preco_venda numeric(10,2) NOT NULL DEFAULT 0,
  custo numeric(10,2) NOT NULL DEFAULT 0,
  estoque_atual integer NOT NULL DEFAULT 0,
  estoque_minimo integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pecas_oficina_idx ON public.pecas(oficina_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pecas TO authenticated;
GRANT ALL ON public.pecas TO service_role;
ALTER TABLE public.pecas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pecas_por_oficina" ON public.pecas FOR ALL TO authenticated
  USING (oficina_id = public.current_oficina_id())
  WITH CHECK (oficina_id = public.current_oficina_id());
CREATE TRIGGER trg_pecas_updated BEFORE UPDATE ON public.pecas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.alertas_estoque (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  peca_id uuid NOT NULL REFERENCES public.pecas(id) ON DELETE CASCADE,
  nivel text NOT NULL,
  estoque_atual integer NOT NULL,
  lido boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alertas_estoque_oficina_idx ON public.alertas_estoque(oficina_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alertas_estoque TO authenticated;
GRANT ALL ON public.alertas_estoque TO service_role;
ALTER TABLE public.alertas_estoque ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alertas_por_oficina" ON public.alertas_estoque FOR ALL TO authenticated
  USING (oficina_id = public.current_oficina_id())
  WITH CHECK (oficina_id = public.current_oficina_id());

ALTER TABLE public.itens_orcamento
  ADD COLUMN peca_id uuid REFERENCES public.pecas(id) ON DELETE SET NULL,
  ADD COLUMN quantidade integer NOT NULL DEFAULT 1,
  ADD COLUMN baixado_estoque boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.baixar_estoque_item()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_novo integer; v_min integer;
BEGIN
  IF NEW.peca_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.status_item = 'Aprovado' AND NEW.baixado_estoque = false THEN
    UPDATE public.pecas SET estoque_atual = estoque_atual - NEW.quantidade
     WHERE id = NEW.peca_id
     RETURNING estoque_atual, estoque_minimo INTO v_novo, v_min;
    NEW.baixado_estoque := true;
    IF v_novo <= 0 THEN
      INSERT INTO public.alertas_estoque (oficina_id, peca_id, nivel, estoque_atual)
      VALUES (NEW.oficina_id, NEW.peca_id, 'zerado', v_novo);
    ELSIF v_novo <= v_min THEN
      INSERT INTO public.alertas_estoque (oficina_id, peca_id, nivel, estoque_atual)
      VALUES (NEW.oficina_id, NEW.peca_id, 'baixo', v_novo);
    END IF;
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER trg_baixar_estoque
  BEFORE INSERT OR UPDATE OF status_item ON public.itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.baixar_estoque_item();
