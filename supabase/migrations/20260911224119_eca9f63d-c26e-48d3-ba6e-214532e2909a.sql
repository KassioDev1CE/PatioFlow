create or replace function public.validar_convite(_codigo text)
returns table(valido boolean, motivo text, oficina_nome text, role text, nome_convidado text)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v public.codigos_convite%rowtype;
begin
  select * into v from public.codigos_convite where upper(codigo) = upper(trim(_codigo)) limit 1;
  if not found then
    return query select false, 'Código de convite não encontrado.', null::text, null::text, null::text;
    return;
  end if;
  if v.usado_por is not null then
    return query select false, 'Este convite já foi utilizado.', null::text, null::text, null::text;
    return;
  end if;
  if v.expira_em is not null and v.expira_em <= now() then
    return query select false, 'Este convite expirou.', null::text, null::text, null::text;
    return;
  end if;
  return query
    select true, null::text, o.nome, v.role::text, v.nome_convidado
    from public.oficinas o where o.id = v.oficina_id;
end;
$$;

revoke all on function public.validar_convite(text) from public;
grant execute on function public.validar_convite(text) to anon, authenticated;