-- Imagen de QR para cobrar con Yape o Plin.

create table public.cfg_qr_pago (
  id boolean primary key default true check (id),
  qr_path text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.cfg_qr_pago (id)
values (true)
on conflict (id) do nothing;

drop trigger if exists cfg_qr_pago_set_updated_at on public.cfg_qr_pago;
create trigger cfg_qr_pago_set_updated_at
before update on public.cfg_qr_pago
for each row execute function public.set_updated_at();

alter table public.cfg_qr_pago enable row level security;

drop policy if exists "authenticated read cfg_qr_pago" on public.cfg_qr_pago;
create policy "authenticated read cfg_qr_pago"
  on public.cfg_qr_pago for select to authenticated using (true);

drop policy if exists "authenticated update cfg_qr_pago" on public.cfg_qr_pago;
create policy "authenticated update cfg_qr_pago"
  on public.cfg_qr_pago for update to authenticated using (true) with check (true);

grant select, update on public.cfg_qr_pago to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cobranza',
  'cobranza',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "cobranza public read" on storage.objects;
create policy "cobranza public read"
  on storage.objects for select
  to public
  using (bucket_id = 'cobranza');

drop policy if exists "cobranza authenticated insert" on storage.objects;
create policy "cobranza authenticated insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cobranza'
    and (storage.foldername(name))[1] = 'qr'
  );

drop policy if exists "cobranza authenticated update" on storage.objects;
create policy "cobranza authenticated update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'cobranza' and (storage.foldername(name))[1] = 'qr')
  with check (bucket_id = 'cobranza' and (storage.foldername(name))[1] = 'qr');

drop policy if exists "cobranza authenticated delete" on storage.objects;
create policy "cobranza authenticated delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'cobranza' and (storage.foldername(name))[1] = 'qr');

notify pgrst, 'reload schema';
