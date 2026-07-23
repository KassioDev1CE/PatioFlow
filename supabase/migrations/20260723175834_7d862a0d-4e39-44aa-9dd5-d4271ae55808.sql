
-- Revogar acesso direto às funções de trigger para anon e authenticated
DO $$
DECLARE
  fn text;
BEGIN
  FOR fn IN SELECT unnest(ARRAY[
    'agendar_lembrete_pos_venda()',
    'baixar_estoque_item()',
    'bump_os_versao()',
    'gerar_financeiro_ao_finalizar()',
    'notificar_cliente_status()',
    'snapshot_os_v1()',
    'snapshot_os_versao(uuid, integer)'
  ])
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM anon, authenticated, PUBLIC', fn);
  END LOOP;
END$$;
