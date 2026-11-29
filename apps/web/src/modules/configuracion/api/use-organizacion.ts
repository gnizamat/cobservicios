import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getOrganizacion,
  removeLogo,
  saveDatosJass,
  saveUbicacion,
  uploadLogo,
} from '@/modules/configuracion/api/organizacion-api'
import { getEstiloMapa, saveEstiloMapa } from '@/modules/configuracion/api/mapa-estilo-api'
import { guardarPoligonoSector, listVerticesSectores } from '@/modules/configuracion/api/poligono-api'
import { organizacionQueryKeys } from '@/modules/configuracion/api/query-keys'
import type { VerticeUtm } from '@/modules/configuracion/lib/utm'

export function useOrganizacion() {
  return useQuery({
    queryKey: organizacionQueryKeys.jass,
    queryFn: getOrganizacion,
  })
}

function useOrganizacionMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizacionQueryKeys.jass })
    },
  })
}

export function useSaveDatosJass() {
  return useOrganizacionMutation(saveDatosJass)
}

export function useSaveUbicacion() {
  return useOrganizacionMutation(saveUbicacion)
}

export function useUploadLogo() {
  return useOrganizacionMutation(uploadLogo)
}

export function useEstiloMapa() {
  return useQuery({
    queryKey: organizacionQueryKeys.estiloMapa,
    queryFn: getEstiloMapa,
  })
}

export function useGuardarEstiloMapa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveEstiloMapa,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizacionQueryKeys.estiloMapa })
    },
  })
}

export function useVerticesSectores() {
  return useQuery({
    queryKey: organizacionQueryKeys.poligonos,
    queryFn: listVerticesSectores,
  })
}

export function useGuardarPoligonoSector() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sectorId, vertices }: { sectorId: string; vertices: VerticeUtm[] }) =>
      guardarPoligonoSector(sectorId, vertices),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizacionQueryKeys.poligonos })
    },
  })
}

export function useRemoveLogo() {
  return useOrganizacionMutation(removeLogo)
}
