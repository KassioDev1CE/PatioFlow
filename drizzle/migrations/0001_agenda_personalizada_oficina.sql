ALTER TABLE public.oficinas
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS cidade text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS agenda_descricao text,
  ADD COLUMN IF NOT EXISTS agenda_abertura time NOT NULL DEFAULT '08:00',
  ADD COLUMN IF NOT EXISTS agenda_fechamento time NOT NULL DEFAULT '18:00',
  ADD COLUMN IF NOT EXISTS agenda_capacidade integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS agenda_sabado boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS agenda_auto_confirmar boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS agenda_ativa boolean NOT NULL DEFAULT true;

UPDATE public.oficinas SET slug = trim(both '-' from regexp_replace(lower(translate(nome,'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')),'[^a-z0-9]+','-','g')) || '-' || left(id::text,4) WHERE slug IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS oficinas_slug_key ON public.oficinas(slug);
ALTER TABLE public.oficinas ADD CONSTRAINT oficinas_slug_formato CHECK (slug IS NULL OR slug ~ '^[a-z0-9]([a-z0-9-]{1,48}[a-z0-9])?$');
ALTER TABLE public.oficinas ADD CONSTRAINT oficinas_capacidade_ok CHECK (agenda_capacidade BETWEEN 1 AND 50);

CREATE OR REPLACE FUNCTION public.set_oficina_slug() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := trim(both '-' from regexp_replace(lower(translate(NEW.nome,'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')),'[^a-z0-9]+','-','g')) || '-' || left(NEW.id::text,4);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_set_oficina_slug ON public.oficinas;
CREATE TRIGGER trg_set_oficina_slug BEFORE INSERT ON public.oficinas FOR EACH ROW EXECUTE FUNCTION public.set_oficina_slug();

CREATE OR REPLACE FUNCTION public.listar_oficinas_publicas(_busca text)
RETURNS TABLE(nome text, slug text, cidade text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.nome, o.slug, o.cidade FROM public.oficinas o
  WHERE o.ativa AND o.agenda_ativa AND o.slug IS NOT NULL
    AND (coalesce(_busca,'') = '' OR o.nome ILIKE '%'||_busca||'%' OR o.cidade ILIKE '%'||_busca||'%')
  ORDER BY o.nome LIMIT 30
$$;

CREATE OR REPLACE FUNCTION public.oficina_por_slug(_slug text)
RETURNS TABLE(id uuid, nome text, slug text, cidade text, whatsapp text, descricao text, abertura time, fechamento time, sabado boolean, auto_confirmar boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id, o.nome, o.slug, o.cidade, o.whatsapp, o.agenda_descricao, o.agenda_abertura, o.agenda_fechamento, o.agenda_sabado, o.agenda_auto_confirmar
  FROM public.oficinas o WHERE o.slug = lower(_slug) AND o.ativa AND o.agenda_ativa
$$;

CREATE OR REPLACE FUNCTION public.horarios_disponiveis(_oficina_id uuid, _dia date)
RETURNS TABLE(hora text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE o record; h time;
BEGIN
  SELECT * INTO o FROM public.oficinas WHERE id = _oficina_id AND ativa AND agenda_ativa;
  IF NOT FOUND THEN RETURN; END IF;
  IF extract(dow FROM _dia) = 0 OR (extract(dow FROM _dia) = 6 AND NOT o.agenda_sabado) THEN RETURN; END IF;
  h := o.agenda_abertura;
  WHILE h < o.agenda_fechamento LOOP
    IF ((_dia + h) AT TIME ZONE 'America/Sao_Paulo') > now() + interval '1 hour'
       AND (SELECT count(*) FROM public.agendamentos a WHERE a.oficina_id = _oficina_id
            AND a.status IN ('pendente','confirmado')
            AND a.data_agendamento = ((_dia + h) AT TIME ZONE 'America/Sao_Paulo')) < o.agenda_capacidade THEN
      hora := to_char(h,'HH24:MI'); RETURN NEXT;
    END IF;
    h := h + interval '1 hour';
  END LOOP;
END $$;

DROP FUNCTION IF EXISTS public.criar_agendamento(uuid,text,text,text,text,text,timestamptz);
CREATE FUNCTION public.criar_agendamento(_oficina_id uuid, _nome text, _whatsapp text, _placa text, _modelo text, _servico text, _dia date, _hora text)
RETURNS TABLE(id uuid, status text) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o record; _ts timestamptz; _id uuid; _st text;
BEGIN
  SELECT * INTO o FROM public.oficinas WHERE oficinas.id = _oficina_id AND ativa AND agenda_ativa;
  IF NOT FOUND THEN RAISE EXCEPTION 'Oficina não encontrada'; END IF;
  IF coalesce(trim(_nome),'') = '' OR length(regexp_replace(coalesce(_whatsapp,''),'\D','','g')) < 10 OR coalesce(trim(_placa),'') = '' OR coalesce(trim(_servico),'') = '' THEN
    RAISE EXCEPTION 'Preencha todos os campos obrigatórios';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.horarios_disponiveis(_oficina_id, _dia) d WHERE d.hora = _hora) THEN
    RAISE EXCEPTION 'Este horário acabou de ser preenchido. Escolha outro.';
  END IF;
  _ts := (_dia + _hora::time) AT TIME ZONE 'America/Sao_Paulo';
  _st := CASE WHEN o.agenda_auto_confirmar THEN 'confirmado' ELSE 'pendente' END;
  INSERT INTO public.agendamentos(oficina_id, cliente_nome, cliente_whatsapp, veiculo_placa, veiculo_modelo, servico_descricao, data_agendamento, status, resposta_por, respondido_em)
  VALUES (_oficina_id, left(trim(_nome),120), left(regexp_replace(_whatsapp,'\D','','g'),20), left(upper(trim(_placa)),10), left(_modelo,80), left(_servico,1000), _ts, _st,
          CASE WHEN o.agenda_auto_confirmar THEN 'automatico' END, CASE WHEN o.agenda_auto_confirmar THEN now() END)
  RETURNING agendamentos.id INTO _id;
  id := _id; status := _st; RETURN NEXT;
END $$;

REVOKE ALL ON FUNCTION public.listar_oficinas_publicas(text), public.oficina_por_slug(text), public.horarios_disponiveis(uuid,date), public.criar_agendamento(uuid,text,text,text,text,text,date,text) FROM public;
GRANT EXECUTE ON FUNCTION public.listar_oficinas_publicas(text), public.oficina_por_slug(text), public.horarios_disponiveis(uuid,date), public.criar_agendamento(uuid,text,text,text,text,text,date,text) TO anon, authenticated;