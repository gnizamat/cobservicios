import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listCalles,
  listCostos,
  listHistorialCostos,
  listSectores,
  listSectoresCentro,
  listServicios,
  listTarifas,
  saveCalle,
  saveCosto,
  saveSector,
  saveSectorCentro,
  saveServicio,
  saveTarifa,
  setSectorActivo,
} from '@/modules/catalogo/api/catalogo-api'
import { catalogoQueryKeys } from '@/modules/catalogo/api/query-keys'
import type {
  CallePayload,
  CostoPayload,
  SectorCentroPayload,
  SectorPayload,
  ServicioPayload,
  TarifaPayload,
} from '@/modules/catalogo/schemas'

function useCatalogSave<TPayload, TResult extends { id: string }>(
  key: readonly string[],
  save: (id: string | null, payload: TPayload) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string | null; payload: TPayload }) =>
      save(input.id, input.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

export function useSectores() {
  return useQuery({
    queryKey: catalogoQueryKeys.sectores,
    queryFn: listSectores,
  })
}

export function useSetSectorActivo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) => setSectorActivo(id, activo),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalogo'] }),
        queryClient.invalidateQueries({ queryKey: ['predios'] }),
        queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
        queryClient.invalidateQueries({ queryKey: ['deudas'] }),
        queryClient.invalidateQueries({ queryKey: ['facturacion'] }),
        queryClient.invalidateQueries({ queryKey: ['cobranza'] }),
        queryClient.invalidateQueries({ queryKey: ['lecturas'] }),
        queryClient.invalidateQueries({ queryKey: ['asambleas'] }),
        queryClient.invalidateQueries({ queryKey: ['configuracion'] }),
      ])
    },
  })
}

export function useSaveSector() {
  return useCatalogSave<SectorPayload, Awaited<ReturnType<typeof saveSector>>>(
    catalogoQueryKeys.sectores,
    saveSector,
  )
}

export function useSectoresCentro() {
  return useQuery({
    queryKey: catalogoQueryKeys.sectoresCentro,
    queryFn: listSectoresCentro,
  })
}

export function useSaveSectorCentro() {
  return useCatalogSave<SectorCentroPayload, Awaited<ReturnType<typeof saveSectorCentro>>>(
    catalogoQueryKeys.sectoresCentro,
    saveSectorCentro,
  )
}

export function useCalles() {
  return useQuery({
    queryKey: catalogoQueryKeys.calles,
    queryFn: listCalles,
  })
}

export function useSaveCalle() {
  return useCatalogSave<CallePayload, Awaited<ReturnType<typeof saveCalle>>>(
    catalogoQueryKeys.calles,
    saveCalle,
  )
}

export function useServicios() {
  return useQuery({
    queryKey: catalogoQueryKeys.servicios,
    queryFn: listServicios,
  })
}

export function useSaveServicio() {
  return useCatalogSave<ServicioPayload, Awaited<ReturnType<typeof saveServicio>>>(
    catalogoQueryKeys.servicios,
    saveServicio,
  )
}

export function useTarifas() {
  return useQuery({
    queryKey: catalogoQueryKeys.tarifas,
    queryFn: listTarifas,
  })
}

export function useSaveTarifa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string | null; payload: TarifaPayload }) =>
      saveTarifa(input.id, input.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogoQueryKeys.tarifas })
      await queryClient.invalidateQueries({ queryKey: catalogoQueryKeys.costos })
    },
  })
}

export function useCostos() {
  return useQuery({
    queryKey: catalogoQueryKeys.costos,
    queryFn: listCostos,
  })
}

export function useSaveCosto() {
  return useCatalogSave<CostoPayload, Awaited<ReturnType<typeof saveCosto>>>(
    catalogoQueryKeys.costos,
    saveCosto,
  )
}

export function useHistorialCostos(costoId?: string | null) {
  return useQuery({
    queryKey: catalogoQueryKeys.historialCostos(costoId ?? ''),
    queryFn: () => listHistorialCostos(costoId!),
    enabled: Boolean(costoId),
  })
}
