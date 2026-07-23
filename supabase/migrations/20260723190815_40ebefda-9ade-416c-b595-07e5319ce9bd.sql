-- Selfie de aprovação (alternativa jurídica à assinatura desenhada)
ALTER TABLE public.itens_orcamento
  ADD COLUMN IF NOT EXISTS foto_aprovacao_url text,
  ADD COLUMN IF NOT EXISTS foto_aprovacao_em timestamptz,
  ADD COLUMN IF NOT EXISTS foto_aprovacao_ip text;

-- Flag de oficina ativa
ALTER TABLE public.oficinas
  ADD COLUMN IF NOT EXISTS ativa boolean NOT NULL DEFAULT true;

-- Super Admin: criar oficina (opcionalmente com dono)
CREATE OR REPLACE FUNCTION public.admin_criar_oficina(_nome text, _owner_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  INSERT INTO public.oficinas (nome, criada_por) VALUES (_nome, COALESCE(_owner_user_id, auth.uid())) RETURNING id INTO v_id;
  IF _owner_user_id IS NOT NULL THEN
    UPDATE public.profiles SET oficina_id = v_id WHERE id = _owner_user_id;
    INSERT INTO public.user_roles (user_id, role, oficina_id) VALUES (_owner_user_id, 'owner', v_id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN v_id;
END; $$;

-- Super Admin: renomear / ativar / desativar oficina
CREATE OR REPLACE FUNCTION public.admin_atualizar_oficina(_oficina_id uuid, _nome text DEFAULT NULL, _ativa boolean DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  UPDATE public.oficinas
     SET nome  = COALESCE(_nome, nome),
         ativa = COALESCE(_ativa, ativa)
   WHERE id = _oficina_id;
END; $$;

-- Super Admin: excluir oficina (cascata manual em usuários — reatribui)
CREATE OR REPLACE FUNCTION public.admin_excluir_oficina(_oficina_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  DELETE FROM public.oficinas WHERE id = _oficina_id;
END; $$;

-- Super Admin: transferir usuário entre oficinas
CREATE OR REPLACE FUNCTION public.admin_mover_usuario(_user_id uuid, _oficina_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  UPDATE public.profiles SET oficina_id = _oficina_id WHERE id = _user_id;
  UPDATE public.user_roles SET oficina_id = _oficina_id WHERE user_id = _user_id AND role <> 'super_admin';
END; $$;

-- Super Admin: excluir usuário do auth (usa privilégio SECURITY DEFINER sobre auth.users)
CREATE OR REPLACE FUNCTION public.admin_excluir_usuario(_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _user_id = auth.uid() THEN RAISE EXCEPTION 'Você não pode excluir a si mesmo'; END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  DELETE FROM public.profiles WHERE id = _user_id;
  DELETE FROM auth.users WHERE id = _user_id;
END; $$;

GRANT EXECUTE ON FUNCTION public.admin_criar_oficina(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_atualizar_oficina(uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_excluir_oficina(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mover_usuario(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_excluir_usuario(uuid) TO authenticated;