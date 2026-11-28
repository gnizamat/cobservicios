-- Trazo de cada calle como línea georreferenciada, dentro del polígono UTM del centro poblado.

create table if not exists public.cat_calle_vertices (
  calle_id uuid not null references public.cat_calles (id) on delete cascade,
  orden smallint not null,
  este numeric(12, 3) not null,
  norte numeric(12, 3) not null,
  primary key (calle_id, orden),
  constraint cat_calle_vertices_orden_chk check (orden >= 1),
  constraint cat_calle_vertices_este_chk check (este > 100000 and este < 900000),
  constraint cat_calle_vertices_norte_chk check (norte > 0 and norte <= 10000000)
);

comment on table public.cat_calle_vertices is
  'Puntos de la línea de la calle, en metros UTM zona 17S, dentro del polígono de su centro poblado.';

alter table public.cat_calle_vertices enable row level security;

drop policy if exists "authenticated read cat_calle_vertices" on public.cat_calle_vertices;
create policy "authenticated read cat_calle_vertices"
  on public.cat_calle_vertices
  for select
  to authenticated
  using (true);

drop policy if exists "authenticated insert cat_calle_vertices" on public.cat_calle_vertices;
create policy "authenticated insert cat_calle_vertices"
  on public.cat_calle_vertices
  for insert
  to authenticated
  with check (true);

drop policy if exists "authenticated delete cat_calle_vertices" on public.cat_calle_vertices;
create policy "authenticated delete cat_calle_vertices"
  on public.cat_calle_vertices
  for delete
  to authenticated
  using (true);

grant select, insert, delete on public.cat_calle_vertices to authenticated;

create or replace function public.punto_en_poligono_utm(
  p_este numeric,
  p_norte numeric,
  p_sector_id uuid
)
returns boolean
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_dentro boolean := false;
  v_n integer := 0;
  v_primero_este numeric;
  v_primero_norte numeric;
  v_prev_este numeric;
  v_prev_norte numeric;
  v_tol numeric := 3;
  v_abx numeric;
  v_aby numeric;
  v_largo numeric;
  v_avance numeric;
  v_dist numeric;
  r record;
begin
  for r in
    select este, norte
    from public.cat_sector_vertices
    where sector_id = p_sector_id
    order by orden
  loop
    v_n := v_n + 1;
    if v_n = 1 then
      v_primero_este := r.este;
      v_primero_norte := r.norte;
    else
      if (r.norte > p_norte) <> (v_prev_norte > p_norte) then
        if p_este < (v_prev_este - r.este) * (p_norte - r.norte)
          / (v_prev_norte - r.norte) + r.este then
          v_dentro := not v_dentro;
        end if;
      end if;

      v_abx := r.este - v_prev_este;
      v_aby := r.norte - v_prev_norte;
      v_largo := v_abx * v_abx + v_aby * v_aby;
      if v_largo = 0 then
        v_dist := sqrt((p_este - v_prev_este) ^ 2 + (p_norte - v_prev_norte) ^ 2);
      else
        v_avance := greatest(0, least(1,
          ((p_este - v_prev_este) * v_abx + (p_norte - v_prev_norte) * v_aby) / v_largo));
        v_dist := sqrt(
          (p_este - (v_prev_este + v_abx * v_avance)) ^ 2
          + (p_norte - (v_prev_norte + v_aby * v_avance)) ^ 2
        );
      end if;
      if v_dist <= v_tol then
        return true;
      end if;
    end if;

    v_prev_este := r.este;
    v_prev_norte := r.norte;
  end loop;

  if v_n < 3 then
    return false;
  end if;

  if (v_primero_norte > p_norte) <> (v_prev_norte > p_norte) then
    if p_este < (v_prev_este - v_primero_este) * (p_norte - v_primero_norte)
      / (v_prev_norte - v_primero_norte) + v_primero_este then
      v_dentro := not v_dentro;
    end if;
  end if;

  v_abx := v_primero_este - v_prev_este;
  v_aby := v_primero_norte - v_prev_norte;
  v_largo := v_abx * v_abx + v_aby * v_aby;
  if v_largo = 0 then
    v_dist := sqrt((p_este - v_prev_este) ^ 2 + (p_norte - v_prev_norte) ^ 2);
  else
    v_avance := greatest(0, least(1,
      ((p_este - v_prev_este) * v_abx + (p_norte - v_prev_norte) * v_aby) / v_largo));
    v_dist := sqrt(
      (p_este - (v_prev_este + v_abx * v_avance)) ^ 2
      + (p_norte - (v_prev_norte + v_aby * v_avance)) ^ 2
    );
  end if;
  if v_dist <= v_tol then
    return true;
  end if;

  return v_dentro;
end;
$$;

create or replace function public.guardar_trazo_calle(
  p_calle_id uuid,
  p_vertices jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sector_id uuid;
  v_vertices jsonb := coalesce(p_vertices, '[]'::jsonb);
  v_n integer;
  v_poligono integer;
  v_item jsonb;
  v_este numeric;
  v_norte numeric;
  v_orden smallint := 0;
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión';
  end if;

  select sector_id into v_sector_id
  from public.cat_calles
  where id = p_calle_id;

  if v_sector_id is null then
    raise exception 'La calle no tiene centro poblado';
  end if;

  select count(*) into v_poligono
  from public.cat_sector_vertices
  where sector_id = v_sector_id;

  if v_poligono < 3 then
    raise exception 'El centro poblado no tiene polígono georreferenciado';
  end if;

  if jsonb_typeof(v_vertices) <> 'array' then
    raise exception 'El trazo no es válido';
  end if;

  v_n := jsonb_array_length(v_vertices);
  if v_n = 1 then
    raise exception 'La línea de la calle necesita al menos 2 puntos';
  end if;
  if v_n > 300 then
    raise exception 'La calle admite hasta 300 puntos';
  end if;

  delete from public.cat_calle_vertices where calle_id = p_calle_id;

  for v_item in select value from jsonb_array_elements(v_vertices)
  loop
    if coalesce(v_item->>'este', '') !~ '^[0-9]+(\.[0-9]+)?$'
       or coalesce(v_item->>'norte', '') !~ '^[0-9]+(\.[0-9]+)?$' then
      raise exception 'Cada punto necesita un este y un norte UTM válidos';
    end if;

    v_este := round((v_item->>'este')::numeric, 3);
    v_norte := round((v_item->>'norte')::numeric, 3);
    if v_este <= 100000 or v_este >= 900000 or v_norte <= 0 or v_norte > 10000000 then
      raise exception 'Hay un punto fuera del rango UTM de la zona 17S';
    end if;
    if not public.punto_en_poligono_utm(v_este, v_norte, v_sector_id) then
      raise exception 'Hay un punto de la calle fuera del polígono del centro poblado';
    end if;

    v_orden := v_orden + 1;
    insert into public.cat_calle_vertices (calle_id, orden, este, norte)
    values (p_calle_id, v_orden, v_este, v_norte);
  end loop;
end;
$$;

revoke all on function public.punto_en_poligono_utm(numeric, numeric, uuid) from public;
revoke all on function public.guardar_trazo_calle(uuid, jsonb) from public;
grant execute on function public.punto_en_poligono_utm(numeric, numeric, uuid) to authenticated;
grant execute on function public.guardar_trazo_calle(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
