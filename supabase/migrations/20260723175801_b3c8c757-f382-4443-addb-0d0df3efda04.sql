
-- ============================================================
-- AUDITORIA DE SEGURANÇA — CORREÇÕES CRÍTICAS
-- ============================================================

-- 1. CRÍTICO: Remover exposição pública de codigos_convite
--    A policy USING (true) permitia enumerar TODOS os códigos.
--    handle_new_user() é SECURITY DEFINER e continua lendo normalmente.
DROP POLICY IF EXISTS "Ler convite por codigo (para cadastro)" ON public.codigos_convite;
REVOKE SELECT ON public.codigos_convite FROM anon;

-- 2. Revogar EXECUTE público das funções de trigger
--    (só o motor de trigger precisa executá-las)
REVOKE EXECUTE ON FUNCTION public.agendar_lembrete_pos_venda()        FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.baixar_estoque_item()               FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.bump_os_versao()                    FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.gerar_financeiro_ao_finalizar()     FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.notificar_cliente_status()          FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_atualizado_por()                FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_updated_at()                    FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.snapshot_os_v1()                    FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.snapshot_os_versao(uuid, integer)   FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.touch_status_updated_at()           FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.travar_item_decidido_pelo_cliente() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user()                   FROM PUBLIC;

-- 3. Restringir EXECUTE das RPCs a authenticated apenas
REVOKE EXECUTE ON FUNCTION public.decidir_prazo(uuid, boolean) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.decidir_prazo(uuid, boolean) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.dashboard_metrics() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.dashboard_metrics() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_listar_oficinas() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.admin_listar_oficinas() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.current_oficina_id() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.current_oficina_id() TO authenticated;

-- 4. Reforçar RLS: sem grants públicos em nenhuma tabela sensível
REVOKE ALL ON public.clientes,
              public.veiculos,
              public.ordens_servico,
              public.itens_orcamento,
              public.financeiro_receber,
              public.lembretes,
              public.os_versoes,
              public.pecas,
              public.alertas_estoque,
              public.vistoria_fotos,
              public.user_roles,
              public.profiles,
              public.oficinas,
              public.codigos_convite
FROM anon;

-- 5. Garantir grants explícitos para authenticated (usado pelas RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.clientes, public.veiculos, public.ordens_servico,
  public.itens_orcamento, public.financeiro_receber, public.lembretes,
  public.os_versoes, public.pecas, public.alertas_estoque,
  public.vistoria_fotos, public.codigos_convite
TO authenticated;

GRANT SELECT ON public.oficinas, public.profiles, public.user_roles TO authenticated;
GRANT UPDATE ON public.oficinas, public.profiles TO authenticated;

-- 6. Impedir que usuários criem/alterem seus próprios papéis
--    (só handle_new_user via SECURITY DEFINER pode inserir em user_roles)
--    Sem policy INSERT/UPDATE/DELETE em user_roles = negado por padrão.
--    Confirmando ausência de qualquer policy escrita:
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='user_roles'
      AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
  ) THEN
    RAISE EXCEPTION 'user_roles não pode ter policies de escrita — risco de escalação de privilégios';
  END IF;
END$$;

-- 7. profiles: garantir que ninguém possa alterar oficina_id do próprio perfil
--    (evita "trocar de oficina" via UPDATE direto)
DROP POLICY IF EXISTS "Usuário atualiza próprio perfil" ON public.profiles;
CREATE POLICY "Usuário atualiza próprio perfil"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND oficina_id = (SELECT oficina_id FROM public.profiles WHERE id = auth.uid()));

-- 8. Restringir INSERT em codigos_convite: só owner da oficina cria códigos
--    (já coberto pela policy ALL "Owner gerencia convites da oficina", mas
--    garantir que não haja outro caminho)

-- 9. Restringir INSERT em oficinas: só handle_new_user (SECURITY DEFINER) cria
--    Não existe policy INSERT → negado por padrão. OK.

-- 10. Índices para performance/segurança em colunas críticas de filtragem
CREATE INDEX IF NOT EXISTS idx_ordens_servico_oficina    ON public.ordens_servico(oficina_id);
CREATE INDEX IF NOT EXISTS idx_ordens_servico_mecanico   ON public.ordens_servico(mecanico_id) WHERE mecanico_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ordens_servico_status     ON public.ordens_servico(oficina_id, status);
CREATE INDEX IF NOT EXISTS idx_itens_orcamento_os        ON public.itens_orcamento(os_id);
CREATE INDEX IF NOT EXISTS idx_itens_orcamento_oficina   ON public.itens_orcamento(oficina_id);
CREATE INDEX IF NOT EXISTS idx_veiculos_oficina          ON public.veiculos(oficina_id);
CREATE INDEX IF NOT EXISTS idx_veiculos_placa            ON public.veiculos(upper(placa));
CREATE INDEX IF NOT EXISTS idx_clientes_oficina          ON public.clientes(oficina_id);
CREATE INDEX IF NOT EXISTS idx_financeiro_oficina        ON public.financeiro_receber(oficina_id);
CREATE INDEX IF NOT EXISTS idx_lembretes_oficina         ON public.lembretes(oficina_id, agendado_para);
CREATE INDEX IF NOT EXISTS idx_pecas_oficina             ON public.pecas(oficina_id);
CREATE INDEX IF NOT EXISTS idx_alertas_oficina_lido      ON public.alertas_estoque(oficina_id) WHERE lido = false;
CREATE INDEX IF NOT EXISTS idx_user_roles_user           ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_oficina          ON public.profiles(oficina_id);
CREATE INDEX IF NOT EXISTS idx_codigos_convite_codigo    ON public.codigos_convite(codigo) WHERE usado_por IS NULL;
CREATE INDEX IF NOT EXISTS idx_os_versoes_os             ON public.os_versoes(os_id, versao);
CREATE INDEX IF NOT EXISTS idx_vistoria_fotos_os         ON public.vistoria_fotos(os_id);
