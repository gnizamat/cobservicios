-- Color configurable del símbolo del centroide del predio.

alter table public.cfg_mapa
  add column if not exists centroide_color text not null default '#0f766e';

alter table public.cfg_mapa
  drop constraint if exists cfg_mapa_centroide_color_hex;

alter table public.cfg_mapa
  add constraint cfg_mapa_centroide_color_hex
  check (centroide_color ~ '^#[0-9A-Fa-f]{6}$');
