-- Deudas por volumen y deudas de alcantarillado salen del menú.
-- Los permisos guardados en los roles dejan de citar esas opciones.

update public.sys_roles
set permisos = array_remove(array_remove(permisos, 'deudas-volumen'), 'deudas-alcantarillado')
where 'deudas-volumen' = any (permisos)
   or 'deudas-alcantarillado' = any (permisos);
