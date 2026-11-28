-- Polígono del centro poblado en coordenadas UTM zona 17 Sur (EPSG:32717).

alter table public.cat_sectores
  add column if not exists zona_utm smallint not null default 17,
  add column if not exists hemisferio text not null default 'S';

comment on column public.cat_sectores.zona_utm is
  'Huso UTM de los vértices del centro poblado. La JASS está en el huso 17.';

comment on column public.cat_sectores.hemisferio is
  'Hemisferio UTM: S para el Perú.';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'cat_sectores_zona_utm_chk'
  ) then
    alter table public.cat_sectores
      add constraint cat_sectores_zona_utm_chk check (zona_utm between 1 and 60);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'cat_sectores_hemisferio_chk'
  ) then
    alter table public.cat_sectores
      add constraint cat_sectores_hemisferio_chk check (hemisferio in ('N', 'S'));
  end if;
end
$$;

create table if not exists public.cat_sector_vertices (
  sector_id uuid not null references public.cat_sectores (id) on delete cascade,
  orden smallint not null,
  este numeric(12, 3) not null,
  norte numeric(12, 3) not null,
  primary key (sector_id, orden),
  constraint cat_sector_vertices_orden_chk check (orden >= 1),
  constraint cat_sector_vertices_este_chk check (este > 100000 and este < 900000),
  constraint cat_sector_vertices_norte_chk check (norte > 0 and norte <= 10000000)
);

comment on table public.cat_sector_vertices is
  'Vértices del polígono del centro poblado, en metros UTM zona 17S, en el orden del contorno.';

alter table public.cat_sector_vertices enable row level security;

drop policy if exists "authenticated read cat_sector_vertices" on public.cat_sector_vertices;
create policy "authenticated read cat_sector_vertices"
  on public.cat_sector_vertices
  for select
  to authenticated
  using (true);

drop policy if exists "authenticated insert cat_sector_vertices" on public.cat_sector_vertices;
create policy "authenticated insert cat_sector_vertices"
  on public.cat_sector_vertices
  for insert
  to authenticated
  with check (true);

drop policy if exists "authenticated delete cat_sector_vertices" on public.cat_sector_vertices;
create policy "authenticated delete cat_sector_vertices"
  on public.cat_sector_vertices
  for delete
  to authenticated
  using (true);

grant select, insert, delete on public.cat_sector_vertices to authenticated;

create or replace function public.guardar_poligono_sector(
  p_sector_id uuid,
  p_vertices jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_vertices jsonb := coalesce(p_vertices, '[]'::jsonb);
  v_n integer;
  v_item jsonb;
  v_este numeric;
  v_norte numeric;
  v_orden smallint := 0;
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión';
  end if;

  if not exists (select 1 from public.cat_sectores where id = p_sector_id) then
    raise exception 'No se encontró el centro poblado';
  end if;

  if jsonb_typeof(v_vertices) <> 'array' then
    raise exception 'El polígono no es válido';
  end if;

  v_n := jsonb_array_length(v_vertices);
  if v_n <> 0 and v_n < 3 then
    raise exception 'El polígono necesita al menos 3 vértices';
  end if;
  if v_n > 200 then
    raise exception 'El polígono admite hasta 200 vértices';
  end if;

  delete from public.cat_sector_vertices where sector_id = p_sector_id;

  for v_item in select value from jsonb_array_elements(v_vertices)
  loop
    if coalesce(v_item->>'este', '') !~ '^[0-9]+(\.[0-9]+)?$'
       or coalesce(v_item->>'norte', '') !~ '^[0-9]+(\.[0-9]+)?$' then
      raise exception 'Cada vértice necesita un este y un norte UTM válidos';
    end if;

    v_este := round((v_item->>'este')::numeric, 3);
    v_norte := round((v_item->>'norte')::numeric, 3);
    if v_este <= 100000 or v_este >= 900000 or v_norte <= 0 or v_norte > 10000000 then
      raise exception 'Hay un vértice fuera del rango UTM de la zona 17S';
    end if;

    v_orden := v_orden + 1;
    insert into public.cat_sector_vertices (sector_id, orden, este, norte)
    values (p_sector_id, v_orden, v_este, v_norte);
  end loop;
end;
$$;

revoke all on function public.guardar_poligono_sector(uuid, jsonb) from public;
grant execute on function public.guardar_poligono_sector(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
