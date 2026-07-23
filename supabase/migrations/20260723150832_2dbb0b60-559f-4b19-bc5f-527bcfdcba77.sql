
-- ==== ENUMS ====
create type public.app_role as enum ('owner', 'atendente', 'mecanico');

-- ==== OFICINAS (tenant) ====
create table public.oficinas (
  id uuid primary key default gen_random_uuid(),
  nome text not null default 'Minha Oficina',
  criada_por uuid not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.oficinas to authenticated;
grant all on public.oficinas to service_role;
alter table public.oficinas enable row level security;

-- ==== PROFILES ====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  nome text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- ==== USER ROLES ====
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  unique (user_id, role, oficina_id)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- ==== SECURITY DEFINER HELPERS ====
create or replace function public.current_oficina_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select oficina_id from public.profiles where id = auth.uid()
$$;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- ==== POLICIES for oficinas / profiles / user_roles ====
create policy "Usuários veem sua própria oficina" on public.oficinas
  for select to authenticated using (id = public.current_oficina_id());
create policy "Owner atualiza a oficina" on public.oficinas
  for update to authenticated using (id = public.current_oficina_id() and public.has_role(auth.uid(),'owner'));

create policy "Usuários veem perfis da própria oficina" on public.profiles
  for select to authenticated using (oficina_id = public.current_oficina_id());
create policy "Usuário atualiza próprio perfil" on public.profiles
  for update to authenticated using (id = auth.uid());

create policy "Usuários veem papéis da própria oficina" on public.user_roles
  for select to authenticated using (oficina_id = public.current_oficina_id());

-- ==== TRIGGER: cria oficina + profile + role no signup ====
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_oficina_id uuid;
begin
  insert into public.oficinas (nome, criada_por)
  values (coalesce(new.raw_user_meta_data->>'oficina_nome','Minha Oficina'), new.id)
  returning id into new_oficina_id;

  insert into public.profiles (id, oficina_id, nome)
  values (new.id, new_oficina_id, coalesce(new.raw_user_meta_data->>'nome', new.email));

  insert into public.user_roles (user_id, role, oficina_id)
  values (new.id, 'owner', new_oficina_id);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ==== CLIENTES ====
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  nome text not null,
  whatsapp text not null,
  status_credito text not null default 'Apenas À Vista',
  inadimplente boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.clientes (oficina_id);
grant select, insert, update, delete on public.clientes to authenticated;
grant all on public.clientes to service_role;
alter table public.clientes enable row level security;
create policy "Clientes por oficina" on public.clientes
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

-- ==== VEICULOS ====
create table public.veiculos (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  placa text not null,
  modelo text not null,
  ano integer,
  quilometragem integer,
  created_at timestamptz not null default now(),
  unique (oficina_id, placa)
);
create index on public.veiculos (oficina_id);
grant select, insert, update, delete on public.veiculos to authenticated;
grant all on public.veiculos to service_role;
alter table public.veiculos enable row level security;
create policy "Veiculos por oficina" on public.veiculos
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

-- ==== ORDENS DE SERVIÇO ====
create table public.ordens_servico (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  veiculo_id uuid not null references public.veiculos(id) on delete cascade,
  sintomas text,
  status text not null default 'Entrada',
  tempo_limite_minutos integer not null default 120,
  resumo_ia text,
  assinatura_vistoria_url text,
  avarias_texto text,
  created_at timestamptz not null default now(),
  status_updated_at timestamptz not null default now()
);
create index on public.ordens_servico (oficina_id);
create index on public.ordens_servico (status);
grant select, insert, update, delete on public.ordens_servico to authenticated;
grant all on public.ordens_servico to service_role;
alter table public.ordens_servico enable row level security;
create policy "OS por oficina" on public.ordens_servico
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

create or replace function public.touch_status_updated_at()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    new.status_updated_at = now();
  end if;
  return new;
end;
$$;
create trigger trg_touch_status
  before update on public.ordens_servico
  for each row execute function public.touch_status_updated_at();

-- ==== ITENS ORÇAMENTO ====
create table public.itens_orcamento (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  nome_item text not null,
  valor numeric(10,2) not null default 0,
  status_item text not null default 'Aguardando Aprovação',
  foto_antiga_url text,
  foto_nova_url text,
  created_at timestamptz not null default now()
);
create index on public.itens_orcamento (os_id);
grant select, insert, update, delete on public.itens_orcamento to authenticated;
grant all on public.itens_orcamento to service_role;
alter table public.itens_orcamento enable row level security;
create policy "Itens por oficina" on public.itens_orcamento
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

-- ==== FINANCEIRO ====
create table public.financeiro_receber (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  valor_total numeric(10,2) not null,
  data_vencimento date,
  status_pagamento text not null default 'Pendente',
  solicitacao_prazo text not null default 'Nenhuma',
  created_at timestamptz not null default now()
);
create index on public.financeiro_receber (oficina_id);
grant select, insert, update, delete on public.financeiro_receber to authenticated;
grant all on public.financeiro_receber to service_role;
alter table public.financeiro_receber enable row level security;
create policy "Financeiro por oficina" on public.financeiro_receber
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

-- ==== VISTORIA FOTOS ====
create table public.vistoria_fotos (
  id uuid primary key default gen_random_uuid(),
  oficina_id uuid not null references public.oficinas(id) on delete cascade,
  os_id uuid not null references public.ordens_servico(id) on delete cascade,
  lado text not null,
  url text not null,
  created_at timestamptz not null default now()
);
create index on public.vistoria_fotos (os_id);
grant select, insert, update, delete on public.vistoria_fotos to authenticated;
grant all on public.vistoria_fotos to service_role;
alter table public.vistoria_fotos enable row level security;
create policy "Vistoria por oficina" on public.vistoria_fotos
  for all to authenticated
  using (oficina_id = public.current_oficina_id())
  with check (oficina_id = public.current_oficina_id());

-- ==== STORAGE POLICIES ====
-- path convention: <oficina_id>/<os_id>/<...>
create policy "Ver evidências da própria oficina" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'evidencias-oficina'
    and (storage.foldername(name))[1] = public.current_oficina_id()::text
  );
create policy "Enviar evidências na própria oficina" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidencias-oficina'
    and (storage.foldername(name))[1] = public.current_oficina_id()::text
  );
create policy "Atualizar evidências da própria oficina" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'evidencias-oficina'
    and (storage.foldername(name))[1] = public.current_oficina_id()::text
  );
create policy "Apagar evidências da própria oficina" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'evidencias-oficina'
    and (storage.foldername(name))[1] = public.current_oficina_id()::text
  );
