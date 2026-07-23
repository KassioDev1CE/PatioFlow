
-- Hardening: revoke EXECUTE from PUBLIC on internal / trigger / admin-only functions.
-- Keep public/anon access ONLY on functions that must be reachable via Data API.

-- 1) Trigger-only functions — never called via API
REVOKE EXECUTE ON FUNCTION public.touch_status_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_atualizado_por() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gerar_financeiro_ao_finalizar() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.agendar_lembrete_pos_venda() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.snapshot_os_v1() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bump_os_versao() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.travar_item_decidido_pelo_cliente() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notificar_cliente_status() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.baixar_estoque_item() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.snapshot_os_versao(uuid, integer) FROM PUBLIC, anon, authenticated;

-- 2) Admin-only functions — restrict EXECUTE to authenticated (they self-check has_role internally)
REVOKE EXECUTE ON FUNCTION public.admin_definir_role(uuid, app_role, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_listar_visualizacoes(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_mover_usuario(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_excluir_usuario(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_listar_oficinas() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_metricas_globais() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_listar_usuarios() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_criar_oficina(text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_atualizar_oficina(uuid, text, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_excluir_oficina(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_listar_os_recentes(integer) FROM PUBLIC, anon;

-- 3) Authenticated-only business functions — remove anon access
REVOKE EXECUTE ON FUNCTION public.decidir_prazo(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dashboard_metrics() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_oficina_id() FROM PUBLIC, anon;

-- 4) Intentionally public function — keep anon EXECUTE for client tracking pixel
GRANT EXECUTE ON FUNCTION public.registrar_visualizacao_rastreio(text, text) TO anon, authenticated;

-- 5) has_role must remain callable by any signed-in user (used in RLS + client checks)
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, PUBLIC;
