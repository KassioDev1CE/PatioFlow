
-- 1) Novos campos em ordens_servico
ALTER TABLE public.ordens_servico
  ADD COLUMN IF NOT EXISTS mecanico_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS atualizado_por uuid;

CREATE INDEX IF NOT EXISTS ordens_servico_mecanico_idx ON public.ordens_servico(mecanico_id);

-- 2) Novos campos em itens_orcamento
ALTER TABLE public.itens_orcamento
  ADD COLUMN IF NOT EXISTS decidido_por_cliente boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS decidido_em timestamptz,
  ADD COLUMN IF NOT EXISTS atualizado_por uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 3) Tabela codigos_convite
CREATE TABLE IF NOT EXISTS public.codigos_convite (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oficina_id uuid NOT NULL REFERENCES public.oficinas(id) ON DELETE CASCADE,
  codigo text NOT NULL UNIQUE,
  role public.app_role NOT NULL DEFAULT 'mecanico',
  criado_por uuid NOT NULL,
  usado_por uuid,
  usado_em timestamptz,
  expira_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.codigos_convite TO authenticated;
GRANT SELECT ON public.codigos_convite TO anon;
GRANT ALL ON public.codigos_convite TO service_role;

ALTER TABLE public.codigos_convite ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner gerencia convites da oficina"
  ON public.codigos_convite FOR ALL
  TO authenticated
  USING (oficina_id = public.current_oficina_id() AND public.has_role(auth.uid(), 'owner'))
  WITH CHECK (oficina_id = public.current_oficina_id() AND public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Ler convite por codigo (para cadastro)"
  ON public.codigos_convite FOR SELECT
  TO anon, authenticated
  USING (true);

-- 4) handle_new_user aceita codigo_convite
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_codigo text;
  v_convite public.codigos_convite%ROWTYPE;
  v_oficina_id uuid;
  v_role public.app_role;
BEGIN
  v_codigo := NULLIF(new.raw_user_meta_data->>'codigo_convite', '');

  IF v_codigo IS NOT NULL THEN
    SELECT * INTO v_convite FROM public.codigos_convite
      WHERE codigo = v_codigo
        AND usado_por IS NULL
        AND (expira_em IS NULL OR expira_em > now())
      LIMIT 1;
    IF FOUND THEN
      v_oficina_id := v_convite.oficina_id;
      v_role := v_convite.role;
      UPDATE public.codigos_convite
        SET usado_por = new.id, usado_em = now()
        WHERE id = v_convite.id;
    END IF;
  END IF;

  IF v_oficina_id IS NULL THEN
    INSERT INTO public.oficinas (nome, criada_por)
    VALUES (COALESCE(new.raw_user_meta_data->>'oficina_nome','Minha Oficina'), new.id)
    RETURNING id INTO v_oficina_id;
    v_role := 'owner';
  END IF;

  INSERT INTO public.profiles (id, oficina_id, nome)
  VALUES (new.id, v_oficina_id, COALESCE(new.raw_user_meta_data->>'nome', new.email));

  INSERT INTO public.user_roles (user_id, role, oficina_id)
  VALUES (new.id, v_role, v_oficina_id);

  RETURN new;
END;
$$;

-- 5) Trigger para registrar quem atualizou (OS e itens)
CREATE OR REPLACE FUNCTION public.set_atualizado_por()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.atualizado_por := auth.uid();
  END IF;
  IF TG_TABLE_NAME = 'itens_orcamento' THEN
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_atualizado_por_os ON public.ordens_servico;
CREATE TRIGGER trg_atualizado_por_os
  BEFORE INSERT OR UPDATE ON public.ordens_servico
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_por();

DROP TRIGGER IF EXISTS trg_atualizado_por_itens ON public.itens_orcamento;
CREATE TRIGGER trg_atualizado_por_itens
  BEFORE INSERT OR UPDATE ON public.itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_por();

-- 6) Trava: itens decididos pelo cliente não podem ser alterados de status pela oficina
CREATE OR REPLACE FUNCTION public.travar_item_decidido_pelo_cliente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.decidido_por_cliente = true
     AND NEW.status_item IS DISTINCT FROM OLD.status_item
     AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Este item já foi decidido pelo cliente e não pode ser alterado';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_travar_item_cliente ON public.itens_orcamento;
CREATE TRIGGER trg_travar_item_cliente
  BEFORE UPDATE ON public.itens_orcamento
  FOR EACH ROW EXECUTE FUNCTION public.travar_item_decidido_pelo_cliente();

-- 7) Política adicional para mecânico: ver só suas OS
DROP POLICY IF EXISTS "OS por oficina" ON public.ordens_servico;
CREATE POLICY "OS visiveis por papel"
  ON public.ordens_servico FOR SELECT
  TO authenticated
  USING (
    oficina_id = public.current_oficina_id()
    AND (
      NOT public.has_role(auth.uid(), 'mecanico')
      OR mecanico_id = auth.uid()
      OR public.has_role(auth.uid(), 'owner')
      OR public.has_role(auth.uid(), 'atendente')
    )
  );

CREATE POLICY "OS escrita por oficina"
  ON public.ordens_servico FOR INSERT
  TO authenticated
  WITH CHECK (oficina_id = public.current_oficina_id());

CREATE POLICY "OS update por oficina"
  ON public.ordens_servico FOR UPDATE
  TO authenticated
  USING (oficina_id = public.current_oficina_id())
  WITH CHECK (oficina_id = public.current_oficina_id());

CREATE POLICY "OS delete por oficina"
  ON public.ordens_servico FOR DELETE
  TO authenticated
  USING (oficina_id = public.current_oficina_id() AND public.has_role(auth.uid(), 'owner'));
