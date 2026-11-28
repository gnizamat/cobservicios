import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { asCatalogError } from '@/modules/catalogo/api/errors'
import type { VerticeUtm } from '@/modules/configuracion/lib/utm'
import { supabase } from '@/shared/lib/supabase'
import type { Json } from '@/shared/types/database'

export interface TrazoCalle {
  calleId: string
  vertices: VerticeUtm[]
}

export async function listTrazosCalles(calleIds: string[]): Promise<TrazoCalle[]> {
  if (calleIds.length === 0) return []
  const { data, error } = await supabase
    .from('cat_calle_vertices')
    .select('calle_id, orden, este, norte')
    .in('calle_id', calleIds)
    .order('orden', { ascending: true })
  if (error) throw asCatalogError(error)

  const grupos = new Map<string, VerticeUtm[]>()
  for (const row of data ?? []) {
    const lista = grupos.get(row.calle_id) ?? []
    lista.push({ este: Number(row.este), norte: Number(row.norte) })
    grupos.set(row.calle_id, lista)
  }
  return [...grupos.entries()].map(([calleId, vertices]) => ({ calleId, vertices }))
}

export async function guardarTrazoCalle(calleId: string, vertices: VerticeUtm[]) {
  const { error } = await supabase.rpc('guardar_trazo_calle', {
    p_calle_id: calleId,
    p_vertices: vertices as unknown as Json,
  })
  if (error) throw asCatalogError(error)
}

export function useTrazosCalles(calleIds: string[]) {
  const clave = calleIds.slice().sort().join(',')
  return useQuery({
    queryKey: ['catalogo', 'trazos-calles', clave],
    queryFn: () => listTrazosCalles(clave ? clave.split(',') : []),
    enabled: calleIds.length > 0,
  })
}

export function useGuardarTrazoCalle(calleIds: string[]) {
  const client = useQueryClient()
  const clave = calleIds.slice().sort().join(',')
  return useMutation({
    mutationFn: (input: { calleId: string; vertices: VerticeUtm[] }) =>
      guardarTrazoCalle(input.calleId, input.vertices),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['catalogo', 'trazos-calles', clave] })
    },
  })
}
