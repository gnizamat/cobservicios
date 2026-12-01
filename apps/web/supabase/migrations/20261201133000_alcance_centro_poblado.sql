-- Un usuario con centro poblado asignado solo ve predios, calles,
-- lecturas, deudas, facturas, cobros y asambleas de ese centro.
-- La sede central (sector_id nulo) sigue viendo todos.

create or replace function public.centro_asignado()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.sector_id
  from public.sys_usuario_perfil p
  where p.user_id = auth.uid()
    and p.activo;
$$;

create or replace function public.ve_todo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.sys_usuario_perfil p
    where p.user_id = auth.uid()
      and p.activo
      and p.sector_id is null
  );
$$;

create or replace function public.ve_centro(p_sector_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.centro_poblado_activo(p_sector_id)
    and (
      public.ve_todo()
      or (
        p_sector_id is not null
        and p_sector_id = public.centro_asignado()
      )
    );
$$;

create or replace function public.ve_predio(p_predio_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pad_predios p
    where p.id = p_predio_id
      and public.ve_centro(p.sector_id)
  );
$$;

create or replace function public.ve_usuario_padron(p_usuario_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.ve_todo()
    or not exists (
      select 1
      from public.pad_predios p
      where p.usuario_id = p_usuario_id
    )
    or exists (
      select 1
      from public.pad_predios p
      where p.usuario_id = p_usuario_id
        and public.ve_centro(p.sector_id)
    );
$$;

create or replace function public.ve_caja(p_sector_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.centro_poblado_activo(p_sector_id)
    and (
      public.ve_todo()
      or public.centro_asignado() = p_sector_id
      or (p_sector_id is null and public.centro_asignado() is not null)
    );
$$;

revoke all on function public.centro_asignado() from public;
revoke all on function public.ve_todo() from public;
revoke all on function public.ve_centro(uuid) from public;
revoke all on function public.ve_predio(uuid) from public;
revoke all on function public.ve_usuario_padron(uuid) from public;
revoke all on function public.ve_caja(uuid) from public;

grant execute on function public.centro_asignado() to authenticated;
grant execute on function public.ve_todo() to authenticated;
grant execute on function public.ve_centro(uuid) to authenticated;
grant execute on function public.ve_predio(uuid) to authenticated;
grant execute on function public.ve_usuario_padron(uuid) to authenticated;
grant execute on function public.ve_caja(uuid) to authenticated;

drop policy if exists "authenticated read cat_sectores" on public.cat_sectores;
drop policy if exists "authenticated write cat_sectores" on public.cat_sectores;
create policy "authenticated read cat_sectores"
  on public.cat_sectores for select to authenticated
  using (public.ve_todo() or id = public.centro_asignado());
create policy "authenticated insert cat_sectores"
  on public.cat_sectores for insert to authenticated
  with check (public.ve_todo());
create policy "authenticated update cat_sectores"
  on public.cat_sectores for update to authenticated
  using (public.ve_todo() or id = public.centro_asignado())
  with check (public.ve_todo() or id = public.centro_asignado());
create policy "authenticated delete cat_sectores"
  on public.cat_sectores for delete to authenticated
  using (public.ve_todo());

drop policy if exists "authenticated read cat_calles" on public.cat_calles;
drop policy if exists "authenticated write cat_calles" on public.cat_calles;
drop policy if exists "authenticated insert cat_calles" on public.cat_calles;
drop policy if exists "authenticated update cat_calles" on public.cat_calles;
drop policy if exists "authenticated delete cat_calles" on public.cat_calles;
create policy "authenticated read cat_calles"
  on public.cat_calles for select to authenticated
  using (public.ve_centro(sector_id));
create policy "authenticated insert cat_calles"
  on public.cat_calles for insert to authenticated
  with check (public.ve_centro(sector_id));
create policy "authenticated update cat_calles"
  on public.cat_calles for update to authenticated
  using (public.ve_centro(sector_id))
  with check (public.ve_centro(sector_id));
create policy "authenticated delete cat_calles"
  on public.cat_calles for delete to authenticated
  using (public.ve_centro(sector_id));

drop policy if exists "authenticated read pad_predios" on public.pad_predios;
drop policy if exists "authenticated write pad_predios" on public.pad_predios;
drop policy if exists "authenticated insert pad_predios" on public.pad_predios;
drop policy if exists "authenticated update pad_predios" on public.pad_predios;
drop policy if exists "authenticated delete pad_predios" on public.pad_predios;
create policy "authenticated read pad_predios"
  on public.pad_predios for select to authenticated
  using (public.ve_centro(sector_id));
create policy "authenticated insert pad_predios"
  on public.pad_predios for insert to authenticated
  with check (public.ve_centro(sector_id));
create policy "authenticated update pad_predios"
  on public.pad_predios for update to authenticated
  using (public.ve_centro(sector_id))
  with check (public.ve_centro(sector_id));
create policy "authenticated delete pad_predios"
  on public.pad_predios for delete to authenticated
  using (public.ve_centro(sector_id));

drop policy if exists "authenticated read pad_usuarios" on public.pad_usuarios;
drop policy if exists "authenticated write pad_usuarios" on public.pad_usuarios;
create policy "authenticated read pad_usuarios"
  on public.pad_usuarios for select to authenticated
  using (public.ve_usuario_padron(id));
create policy "authenticated insert pad_usuarios"
  on public.pad_usuarios for insert to authenticated
  with check (public.ve_todo() or public.centro_asignado() is not null);
create policy "authenticated update pad_usuarios"
  on public.pad_usuarios for update to authenticated
  using (public.ve_usuario_padron(id))
  with check (public.ve_usuario_padron(id));
create policy "authenticated delete pad_usuarios"
  on public.pad_usuarios for delete to authenticated
  using (public.ve_usuario_padron(id));

create or replace view public.pad_usuarios_centro_activo
with (security_invoker = true) as
select u.*
from public.pad_usuarios u
where public.ve_usuario_padron(u.id);

grant select on public.pad_usuarios_centro_activo to authenticated;

drop policy if exists "authenticated read cob_cajas" on public.cob_cajas;
drop policy if exists "authenticated insert cob_cajas" on public.cob_cajas;
drop policy if exists "authenticated update cob_cajas" on public.cob_cajas;
create policy "authenticated read cob_cajas"
  on public.cob_cajas for select to authenticated
  using (public.ve_caja(sector_id));
create policy "authenticated insert cob_cajas"
  on public.cob_cajas for insert to authenticated
  with check (public.ve_caja(sector_id) and (public.ve_todo() or sector_id = public.centro_asignado()));
create policy "authenticated update cob_cajas"
  on public.cob_cajas for update to authenticated
  using (public.ve_caja(sector_id) and (public.ve_todo() or sector_id = public.centro_asignado()))
  with check (public.ve_caja(sector_id) and (public.ve_todo() or sector_id = public.centro_asignado()));

drop policy if exists "authenticated read cat_sector_vertices" on public.cat_sector_vertices;
drop policy if exists "authenticated insert cat_sector_vertices" on public.cat_sector_vertices;
drop policy if exists "authenticated delete cat_sector_vertices" on public.cat_sector_vertices;
create policy "authenticated read cat_sector_vertices"
  on public.cat_sector_vertices for select to authenticated
  using (public.ve_todo() or sector_id = public.centro_asignado());
create policy "authenticated insert cat_sector_vertices"
  on public.cat_sector_vertices for insert to authenticated
  with check (public.ve_todo() or sector_id = public.centro_asignado());
create policy "authenticated delete cat_sector_vertices"
  on public.cat_sector_vertices for delete to authenticated
  using (public.ve_todo() or sector_id = public.centro_asignado());

drop policy if exists "authenticated read cat_calle_vertices" on public.cat_calle_vertices;
drop policy if exists "authenticated insert cat_calle_vertices" on public.cat_calle_vertices;
drop policy if exists "authenticated delete cat_calle_vertices" on public.cat_calle_vertices;
create policy "authenticated read cat_calle_vertices"
  on public.cat_calle_vertices for select to authenticated
  using (
    exists (
      select 1
      from public.cat_calles c
      where c.id = calle_id
        and public.ve_centro(c.sector_id)
    )
  );
create policy "authenticated insert cat_calle_vertices"
  on public.cat_calle_vertices for insert to authenticated
  with check (
    exists (
      select 1
      from public.cat_calles c
      where c.id = calle_id
        and public.ve_centro(c.sector_id)
    )
  );
create policy "authenticated delete cat_calle_vertices"
  on public.cat_calle_vertices for delete to authenticated
  using (
    exists (
      select 1
      from public.cat_calles c
      where c.id = calle_id
        and public.ve_centro(c.sector_id)
    )
  );

drop policy if exists "authenticated read cat_sectores_cp" on public.cat_sectores_cp;
drop policy if exists "authenticated insert cat_sectores_cp" on public.cat_sectores_cp;
drop policy if exists "authenticated update cat_sectores_cp" on public.cat_sectores_cp;
create policy "authenticated read cat_sectores_cp"
  on public.cat_sectores_cp for select to authenticated
  using (public.ve_todo() or centro_id = public.centro_asignado());
create policy "authenticated insert cat_sectores_cp"
  on public.cat_sectores_cp for insert to authenticated
  with check (public.ve_todo() or centro_id = public.centro_asignado());
create policy "authenticated update cat_sectores_cp"
  on public.cat_sectores_cp for update to authenticated
  using (public.ve_todo() or centro_id = public.centro_asignado())
  with check (public.ve_todo() or centro_id = public.centro_asignado());

drop policy if exists "authenticated read hid_lecturas" on public.hid_lecturas;
drop policy if exists "authenticated write hid_lecturas" on public.hid_lecturas;
create policy "authenticated read hid_lecturas"
  on public.hid_lecturas for select to authenticated
  using (public.ve_predio(predio_id));
create policy "authenticated write hid_lecturas"
  on public.hid_lecturas for all to authenticated
  using (public.ve_predio(predio_id))
  with check (public.ve_predio(predio_id));

drop policy if exists "authenticated read hid_medidores" on public.hid_medidores;
drop policy if exists "authenticated write hid_medidores" on public.hid_medidores;
create policy "authenticated read hid_medidores"
  on public.hid_medidores for select to authenticated
  using (public.ve_predio(predio_id));
create policy "authenticated write hid_medidores"
  on public.hid_medidores for all to authenticated
  using (public.ve_predio(predio_id))
  with check (public.ve_predio(predio_id));

drop policy if exists "authenticated read hid_volumenes_sin_lectura" on public.hid_volumenes_sin_lectura;
drop policy if exists "authenticated write hid_volumenes_sin_lectura" on public.hid_volumenes_sin_lectura;
create policy "authenticated read hid_volumenes_sin_lectura"
  on public.hid_volumenes_sin_lectura for select to authenticated
  using (public.ve_predio(predio_id));
create policy "authenticated write hid_volumenes_sin_lectura"
  on public.hid_volumenes_sin_lectura for all to authenticated
  using (public.ve_predio(predio_id))
  with check (public.ve_predio(predio_id));

drop policy if exists "authenticated read hid_colaborador_sectores" on public.hid_colaborador_sectores;
create policy "authenticated read hid_colaborador_sectores"
  on public.hid_colaborador_sectores for select to authenticated
  using (public.ve_todo() or sector_id = public.centro_asignado());

drop policy if exists "authenticated read fac_deudas_anteriores" on public.fac_deudas_anteriores;
drop policy if exists "authenticated write fac_deudas_anteriores" on public.fac_deudas_anteriores;
create policy "authenticated read fac_deudas_anteriores"
  on public.fac_deudas_anteriores for select to authenticated
  using (public.ve_predio(predio_id));
create policy "authenticated write fac_deudas_anteriores"
  on public.fac_deudas_anteriores for all to authenticated
  using (public.ve_predio(predio_id))
  with check (public.ve_predio(predio_id));

drop policy if exists "authenticated read fac_facturaciones" on public.fac_facturaciones;
create policy "authenticated read fac_facturaciones"
  on public.fac_facturaciones for select to authenticated
  using (public.ve_predio(predio_id));

drop policy if exists "authenticated read fac_facturacion_detalle" on public.fac_facturacion_detalle;
create policy "authenticated read fac_facturacion_detalle"
  on public.fac_facturacion_detalle for select to authenticated
  using (
    exists (
      select 1
      from public.fac_facturaciones f
      where f.id = facturacion_id
        and public.ve_predio(f.predio_id)
    )
  );

drop policy if exists "authenticated read cob_pagos" on public.cob_pagos;
create policy "authenticated read cob_pagos"
  on public.cob_pagos for select to authenticated
  using (public.ve_predio(predio_id));

drop policy if exists "authenticated read cob_pago_facturaciones" on public.cob_pago_facturaciones;
create policy "authenticated read cob_pago_facturaciones"
  on public.cob_pago_facturaciones for select to authenticated
  using (
    exists (
      select 1
      from public.cob_pagos p
      where p.id = pago_id
        and public.ve_predio(p.predio_id)
    )
  );

drop policy if exists "authenticated read cob_pago_deudas" on public.cob_pago_deudas;
create policy "authenticated read cob_pago_deudas"
  on public.cob_pago_deudas for select to authenticated
  using (
    exists (
      select 1
      from public.cob_pagos p
      where p.id = pago_id
        and public.ve_predio(p.predio_id)
    )
  );

drop policy if exists "authenticated read cob_pago_eventos" on public.cob_pago_eventos;
create policy "authenticated read cob_pago_eventos"
  on public.cob_pago_eventos for select to authenticated
  using (
    exists (
      select 1
      from public.cob_pagos p
      where p.id = pago_id
        and public.ve_predio(p.predio_id)
    )
  );

drop policy if exists "authenticated read pad_transferencias" on public.pad_transferencias;
drop policy if exists "authenticated write pad_transferencias" on public.pad_transferencias;
create policy "authenticated read pad_transferencias"
  on public.pad_transferencias for select to authenticated
  using (
    public.ve_todo()
    or exists (
      select 1
      from public.pad_predio_historial h
      where h.transferencia_id = id
        and public.ve_predio(h.predio_id)
    )
  );
create policy "authenticated write pad_transferencias"
  on public.pad_transferencias for all to authenticated
  using (
    public.ve_todo()
    or exists (
      select 1
      from public.pad_predio_historial h
      where h.transferencia_id = id
        and public.ve_predio(h.predio_id)
    )
  )
  with check (public.ve_todo() or public.centro_asignado() is not null);

drop policy if exists "authenticated read pad_predio_historial" on public.pad_predio_historial;
drop policy if exists "authenticated write pad_predio_historial" on public.pad_predio_historial;
create policy "authenticated read pad_predio_historial"
  on public.pad_predio_historial for select to authenticated
  using (public.ve_predio(predio_id));
create policy "authenticated write pad_predio_historial"
  on public.pad_predio_historial for all to authenticated
  using (public.ve_predio(predio_id))
  with check (public.ve_predio(predio_id));

drop policy if exists "authenticated read asm_asambleas" on public.asm_asambleas;
drop policy if exists "authenticated write asm_asambleas" on public.asm_asambleas;
create policy "authenticated read asm_asambleas"
  on public.asm_asambleas for select to authenticated
  using (public.ve_centro(sector_id));
create policy "authenticated write asm_asambleas"
  on public.asm_asambleas for all to authenticated
  using (public.ve_centro(sector_id))
  with check (public.ve_centro(sector_id));

drop policy if exists "authenticated read asm_padron" on public.asm_padron;
drop policy if exists "authenticated write asm_padron" on public.asm_padron;
create policy "authenticated read asm_padron"
  on public.asm_padron for select to authenticated
  using (
    exists (
      select 1
      from public.asm_asambleas a
      where a.id = asamblea_id
        and public.ve_centro(a.sector_id)
    )
  );
create policy "authenticated write asm_padron"
  on public.asm_padron for all to authenticated
  using (
    exists (
      select 1
      from public.asm_asambleas a
      where a.id = asamblea_id
        and public.ve_centro(a.sector_id)
    )
  )
  with check (
    exists (
      select 1
      from public.asm_asambleas a
      where a.id = asamblea_id
        and public.ve_centro(a.sector_id)
    )
  );

notify pgrst, 'reload schema';
