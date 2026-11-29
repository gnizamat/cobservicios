import { asOrganizacionError } from '@/modules/configuracion/api/errors'
import type { MapaEstiloValues } from '@/modules/configuracion/schemas'
import { supabase } from '@/shared/lib/supabase'
import { colorHex, esSimboloCentroide, ESTILO_MAPA_DEFECTO, type SimboloCentroide } from '@/shared/maps/estilo-mapa'
import type { Database } from '@/shared/types/database'

export type MapaEstiloRow = Database['public']['Tables']['cfg_mapa']['Row']

export interface MapaEstilo {
  calleColor: string
  calleGrosor: number
  centroideSimbolo: SimboloCentroide
  centroideColor: string
  updatedAt: string
}

function aEstilo(fila: MapaEstiloRow): MapaEstilo {
  return {
    calleColor: fila.calle_color,
    calleGrosor: fila.calle_grosor,
    centroideSimbolo: esSimboloCentroide(fila.centroide_simbolo)
      ? fila.centroide_simbolo
      : ESTILO_MAPA_DEFECTO.centroideSimbolo,
    centroideColor: colorHex(fila.centroide_color, ESTILO_MAPA_DEFECTO.centroideColor),
    updatedAt: fila.updated_at,
  }
}

export async function getEstiloMapa(): Promise<MapaEstilo> {
  const { data, error } = await supabase.from('cfg_mapa').select('*').eq('id', true).maybeSingle()
  if (error) throw asOrganizacionError(error)
  if (!data) {
    return { ...ESTILO_MAPA_DEFECTO, updatedAt: '' }
  }
  return aEstilo(data)
}

export async function saveEstiloMapa(values: MapaEstiloValues): Promise<MapaEstilo> {
  const { data, error } = await supabase
    .from('cfg_mapa')
    .update({
      calle_color: values.calleColor,
      calle_grosor: values.calleGrosor,
      centroide_simbolo: values.centroideSimbolo,
      centroide_color: values.centroideColor,
    })
    .eq('id', true)
    .select('*')
    .single()
  if (error) throw asOrganizacionError(error)
  return aEstilo(data)
}
