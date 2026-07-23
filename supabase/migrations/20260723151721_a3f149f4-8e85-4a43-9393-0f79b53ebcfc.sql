
-- Trigger: criar oficina + profile + role no signup
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: atualizar status_updated_at em ordens_servico
drop trigger if exists trg_touch_status on public.ordens_servico;
create trigger trg_touch_status
  before update on public.ordens_servico
  for each row execute function public.touch_status_updated_at();

-- Políticas de Storage para o bucket privado evidencias-oficina
-- Estrutura de path: <oficina_id>/...
drop policy if exists "Evidencias: leitura por oficina" on storage.objects;
create policy "Evidencias: leitura por oficina"
on storage.objects for select
to authenticated
using (
  bucket_id = 'evidencias-oficina'
  and (storage.foldername(name))[1] = public.current_oficina_id()::text
);

drop policy if exists "Evidencias: insert por oficina" on storage.objects;
create policy "Evidencias: insert por oficina"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'evidencias-oficina'
  and (storage.foldername(name))[1] = public.current_oficina_id()::text
);

drop policy if exists "Evidencias: update por oficina" on storage.objects;
create policy "Evidencias: update por oficina"
on storage.objects for update
to authenticated
using (
  bucket_id = 'evidencias-oficina'
  and (storage.foldername(name))[1] = public.current_oficina_id()::text
);

drop policy if exists "Evidencias: delete por oficina" on storage.objects;
create policy "Evidencias: delete por oficina"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'evidencias-oficina'
  and (storage.foldername(name))[1] = public.current_oficina_id()::text
);
