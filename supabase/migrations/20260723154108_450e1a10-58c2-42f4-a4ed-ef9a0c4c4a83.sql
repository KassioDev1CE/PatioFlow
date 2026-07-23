
CREATE OR REPLACE FUNCTION public.gerar_financeiro_ao_finalizar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
declare v_total numeric;
begin
  if new.status = 'Finalizado' and (old.status is distinct from 'Finalizado') then
    if not exists (select 1 from public.financeiro_receber where os_id = new.id) then
      select coalesce(sum(valor), 0) into v_total
      from public.itens_orcamento
      where os_id = new.id and status_item = 'Aprovado';
      insert into public.financeiro_receber (oficina_id, os_id, valor_total, status_pagamento, solicitacao_prazo)
      values (new.oficina_id, new.id, v_total, 'Pendente', 'Nenhuma');
    end if;
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION public.decidir_prazo(_financeiro_id uuid, _aprovar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
declare v_oficina uuid;
begin
  select oficina_id into v_oficina from public.financeiro_receber where id = _financeiro_id;
  if v_oficina is null then raise exception 'Cobrança não encontrada'; end if;
  if v_oficina <> public.current_oficina_id() then raise exception 'Sem permissão para esta oficina'; end if;
  if not public.has_role(auth.uid(), 'owner') then raise exception 'Apenas o owner pode aprovar A Prazo'; end if;
  update public.financeiro_receber
     set solicitacao_prazo = case when _aprovar then 'Aprovada' else 'Recusada' end,
         status_pagamento  = case when _aprovar then 'A Prazo' else status_pagamento end
   where id = _financeiro_id;
end;
$$;
