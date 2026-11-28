import { asCatalogError } from '@/modules/catalogo/api/errors'
import type { VerticeUtm } from '@/modules/configuracion/lib/utm'
import { supabase } from '@/shared/lib/supabase'
import type { Json } from '@/shared/types/database'

export interface VerticeSector extends VerticeUtm {
  sector_id: string
  orden: number
}

export async function listVerticesSectores(): Promise<VerticeSector[]> {
  const { data, error } = await supabase
    .from('cat_sector_vertices')
    .select('sector_id, orden, este, norte')
    .order('orden', { ascending: true })
  if (error) throw asCatalogError(error)
  return (data ?? []).map((row) => ({
    sector_id: row.sector_id,
    orden: row.orden,
    este: Number(row.este),
    norte: Number(row.norte),
  }))
}

export async function guardarPoligonoSector(sectorId: string, vertices: VerticeUtm[]) {
  const { error } = await supabase.rpc('guardar_poligono_sector', {
    p_sector_id: sectorId,
    p_vertices: vertices as unknown as Json,
  })
  if (error) throw asCatalogError(error)
}
