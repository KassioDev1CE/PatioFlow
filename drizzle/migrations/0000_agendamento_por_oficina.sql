DROP POLICY IF EXISTS "Anyone can create agendamento" ON public.agendamentos;

CREATE OR REPLACE FUNCTION public.oficina_publica(_id uuid)
RETURNS TABLE(id uuid, nome text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.id, o.nome FROM public.oficinas o WHERE o.id = _id AND o.ativa = true
$$;

CREATE OR REPLACE FUNCTION public.criar_agendamento(_oficina_id uuid, _nome text, _whatsapp text, _placa text, _modelo text, _servico text, _data timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.oficinas WHERE id = _oficina_id AND ativa = true) THEN
    RAISE EXCEPTION 'Oficina não encontrada ou inativa';
  END IF;
  IF coalesce(trim(_nome),'') = '' OR coalesce(trim(_whatsapp),'') = '' OR coalesce(trim(_placa),'') = '' OR coalesce(trim(_servico),'') = '' THEN
    RAISE EXCEPTION 'Preencha todos os campos obrigatórios';
  END IF;
  IF _data < now() THEN RAISE EXCEPTION 'Escolha uma data futura'; END IF;
  INSERT INTO public.agendamentos(oficina_id, cliente_nome, cliente_whatsapp, veiculo_placa, veiculo_modelo, servico_descricao, data_agendamento)
  VALUES (_oficina_id, left(trim(_nome),120), left(regexp_replace(_whatsapp,'\D','','g'),20), left(upper(trim(_placa)),10), left(_modelo,80), left(_servico,1000), _data)
  RETURNING id INTO _id;
  RETURN _id;
END $$;

GRANT EXECUTE ON FUNCTION public.oficina_publica(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.criar_agendamento(uuid,text,text,text,text,text,timestamptz) TO anon, authenticated;