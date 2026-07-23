
-- 1) Trigger: gerar financeiro_receber automaticamente ao finalizar OS
create or replace function public.gerar_financeiro_ao_finalizar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric;
begin
  if new.status = 'Finalizado' and (old.status is distinct from 'Finalizado') then
    -- evita duplicar
    if not exists (select 1 from public.financeiro_receber where os_id = new.id) then
      select coalesce(sum(valor), 0) into v_total
      from public.itens_orcamento
      where os_id = new.id and status_item = 'aprovado';

      insert into public.financeiro_receber (oficina_id, os_id, valor_total, status_pagamento, solicitacao_prazo)
      values (new.oficina_id, new.id, v_total, 'pendente', 'nao_solicitado');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_gerar_financeiro on public.ordens_servico;
create trigger trg_gerar_financeiro
after update on public.ordens_servico
for each row execute function public.gerar_financeiro_ao_finalizar();

-- 2) RPC: aprovar/negar solicitação A Prazo (somente owner)
create or replace function public.decidir_prazo(_financeiro_id uuid, _aprovar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_oficina uuid;
begin
  select oficina_id into v_oficina from public.financeiro_receber where id = _financeiro_id;
  if v_oficina is null then
    raise exception 'Cobrança não encontrada';
  end if;
  if v_oficina <> public.current_oficina_id() then
    raise exception 'Sem permissão para esta oficina';
  end if;
  if not public.has_role(auth.uid(), 'owner') then
    raise exception 'Apenas o owner pode aprovar A Prazo';
  end if;

  update public.financeiro_receber
     set solicitacao_prazo = case when _aprovar then 'aprovado' else 'negado' end,
         status_pagamento  = case when _aprovar then 'a_prazo' else status_pagamento end
   where id = _financeiro_id;
end;
$$;

revoke all on function public.decidir_prazo(uuid, boolean) from public;
grant execute on function public.decidir_prazo(uuid, boolean) to authenticated;

-- 3) RPC: métricas do dashboard da oficina atual
create or replace function public.dashboard_metrics()
returns table (
  status text,
  total  bigint,
  atrasadas bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    os.status,
    count(*)::bigint as total,
    count(*) filter (
      where (extract(epoch from (now() - os.status_updated_at))/60) > os.tempo_limite_minutos
    )::bigint as atrasadas
  from public.ordens_servico os
  where os.oficina_id = public.current_oficina_id()
  group by os.status;
$$;

revoke all on function public.dashboard_metrics() from public;
grant execute on function public.dashboard_metrics() to authenticated;
