-- Estilo del mapa: color y grosor del trazo de calles, y símbolo del centroide del predio.

create table public.cfg_mapa (
  id boolean primary key default true check (id),
  calle_color text not null default '#0f766e',
  calle_grosor smallint not null default 4,
  centroide_simbolo text not null default 'circulo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cfg_mapa_color_hex check (calle_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint cfg_mapa_grosor check (calle_grosor between 1 and 12),
  constraint cfg_mapa_simbolo check (
    centroide_simbolo in ('circulo', 'cuadrado', 'rombo', 'triangulo', 'pin')
  )
);

insert into public.cfg_mapa (id)
values (true)
on conflict (id) do nothing;

drop trigger if exists cfg_mapa_set_updated_at on public.cfg_mapa;
create trigger cfg_mapa_set_updated_at
before update on public.cfg_mapa
for each row execute function public.set_updated_at();

alter table public.cfg_mapa enable row level security;

drop policy if exists "authenticated read cfg_mapa" on public.cfg_mapa;
create policy "authenticated read cfg_mapa"
  on public.cfg_mapa for select to authenticated using (true);

drop policy if exists "authenticated update cfg_mapa" on public.cfg_mapa;
create policy "authenticated update cfg_mapa"
  on public.cfg_mapa for update to authenticated using (true) with check (true);

grant select, update on public.cfg_mapa to authenticated;
