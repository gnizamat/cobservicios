-- El alta de usuarios de acceso no pasa por el registro público.
-- Auth de producción rechaza correos de prueba o internos cuando va a enviar
-- un mensaje. El administrador crea la cuenta ya confirmada, sin ese envío.

create or replace function public.crear_usuario_sistema(
  p_nombre text,
  p_email text,
  p_password text,
  p_rol_id uuid,
  p_sector_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_rol text;
  v_user_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión';
  end if;
  if not public.es_administrador() then
    raise exception 'Solo un administrador puede crear usuarios del sistema';
  end if;
  if length(v_nombre) < 2 then
    raise exception 'Indicá el nombre del usuario';
  end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Escribí un correo con dominio, por ejemplo nombre@jass.pe';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'La contraseña debe tener al menos 6 caracteres';
  end if;
  if not exists (select 1 from public.sys_roles where id = p_rol_id) then
    raise exception 'Elegí un rol';
  end if;
  if p_sector_id is not null and not exists (
    select 1 from public.cat_sectores where id = p_sector_id
  ) then
    raise exception 'Elegí un centro poblado';
  end if;
  if exists (
    select 1
    from auth.users
    where lower(email) = v_email
      and deleted_at is null
  ) then
    raise exception 'Ese correo ya tiene una cuenta';
  end if;

  select codigo into v_rol from public.sys_roles where id = p_rol_id;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nombre', v_nombre, 'rol', v_rol),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  values (
    v_user_id::text,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(),
    now(),
    now()
  );

  update public.sys_usuario_perfil
  set nombre = v_nombre,
      rol_id = p_rol_id,
      activo = true,
      sector_id = p_sector_id
  where user_id = v_user_id;

  return jsonb_build_object('id', v_user_id, 'email', v_email);
end;
$$;

revoke all on function public.crear_usuario_sistema(text, text, text, uuid, uuid) from public;
grant execute on function public.crear_usuario_sistema(text, text, text, uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
