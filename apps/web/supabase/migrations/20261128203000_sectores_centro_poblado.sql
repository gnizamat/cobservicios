-- Sectores internos de un centro poblado (Sur, Norte, Centro).
-- cat_sectores sigue siendo el centro poblado.

create table public.cat_sectores_cp (
  id uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.cat_sectores (id) on delete restrict,
  nombre text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cat_sectores_cp_nombre_chk check (char_length(btrim(nombre)) between 1 and 160)
);

create unique index cat_sectores_cp_centro_nombre_uidx
  on public.cat_sectores_cp (centro_id, lower(btrim(nombre)));

drop trigger if exists cat_sectores_cp_set_updated_at on public.cat_sectores_cp;
create trigger cat_sectores_cp_set_updated_at
before update on public.cat_sectores_cp
for each row execute function public.set_updated_at();

alter table public.cat_sectores_cp enable row level security;

create policy "authenticated read cat_sectores_cp"
  on public.cat_sectores_cp for select to authenticated using (true);

create policy "authenticated insert cat_sectores_cp"
  on public.cat_sectores_cp for insert to authenticated with check (true);

create policy "authenticated update cat_sectores_cp"
  on public.cat_sectores_cp for update to authenticated using (true) with check (true);

grant select, insert, update on public.cat_sectores_cp to authenticated;
