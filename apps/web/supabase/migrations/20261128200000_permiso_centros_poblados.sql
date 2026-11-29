-- El administrador ya tenía calles y sectores. El ítem nuevo del menú
-- usa otro id, así que no aparecía hasta sumarlo a los permisos guardados.

update public.sys_roles
set permisos = permisos || array['centros-poblados']
where (
  codigo = 'administrador'
  or 'sectores' = any (permisos)
  or 'calles' = any (permisos)
)
and not ('centros-poblados' = any (permisos));
