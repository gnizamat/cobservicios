import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Select } from '@/design-system/atoms'
import { useEstiloMapa, useOrganizacion, useVerticesSectores } from '@/modules/configuracion/api'
import { ETIQUETA_ZONA_UTM, latLngToUtm, utmToLatLng } from '@/modules/configuracion/lib/utm'
import { useUbicarPredio } from '@/modules/predios/api/mapa-api'
import type { FichaPredio } from '@/modules/usuarios/api/ficha-api'
import { usuariosQueryKeys } from '@/modules/usuarios/api/query-keys'
import { ubicacionPredio } from '@/modules/usuarios/lib/ficha-view'
import { iconoCentroide } from '@/shared/maps/estilo-mapa'
import { capaGoogle, controlUbicacion } from '@/shared/maps/google-mapa'

const SEDE = { lat: -5.1947, lng: -80.6165 }

function redondear(valor: number) {
  return Math.round(valor * 1_000_000) / 1_000_000
}

function textoUtm(predio: FichaPredio, latitud: number | null, longitud: number | null) {
  if (predio.coordEste && predio.coordNorte && latitud === predio.latitud && longitud === predio.longitud) {
    return { este: predio.coordEste, norte: predio.coordNorte }
  }
  if (latitud == null || longitud == null) return null
  const utm = latLngToUtm(latitud, longitud)
  return { este: utm.este.toFixed(3), norte: utm.norte.toFixed(3) }
}

export function FichaPredioMapa({
  predios,
  usuarioId,
}: {
  predios: FichaPredio[]
  usuarioId: string
}) {
  const [predioId, setPredioId] = useState(predios[0]?.id ?? '')
  const predio = predios.find((item) => item.id === predioId) ?? predios[0]
  const [punto, setPunto] = useState<{ id: string; latitud: number; longitud: number } | null>(null)
  const organizacion = useOrganizacion()
  const vertices = useVerticesSectores()
  const ubicar = useUbicarPredio()
  const client = useQueryClient()
  const centroSector = useMemo(() => {
    const delSector = (vertices.data ?? []).filter((vertice) => vertice.sector_id === predio?.sectorId)
    if (delSector.length < 3) return null
    const este = delSector.reduce((suma, vertice) => suma + vertice.este, 0) / delSector.length
    const norte = delSector.reduce((suma, vertice) => suma + vertice.norte, 0) / delSector.length
    const geo = utmToLatLng({ este, norte })
    return { lat: geo.latitud, lng: geo.longitud }
  }, [predio?.sectorId, vertices.data])

  if (!predio) return null

  const latitud = punto?.id === predio.id ? punto.latitud : predio.latitud
  const longitud = punto?.id === predio.id ? punto.longitud : predio.longitud
  const utm = textoUtm(predio, latitud, longitud)
  const centro = centroSector ?? {
    lat: organizacion.data?.latitud ?? SEDE.lat,
    lng: organizacion.data?.longitud ?? SEDE.lng,
  }

  function guardar(lat: number, lng: number) {
    setPunto({ id: predio.id, latitud: lat, longitud: lng })
    ubicar.mutate(
      { id: predio.id, latitud: lat, longitud: lng },
      {
        onSuccess: () => {
          void client.invalidateQueries({ queryKey: usuariosQueryKeys.ficha(usuarioId) })
        },
      },
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Ubicación del predio</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hacé clic en el mapa para guardar el centroide de {predio.nombre} en UTM zona{' '}
            {ETIQUETA_ZONA_UTM}.
          </p>
        </div>
        {predios.length > 1 ? (
          <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground sm:w-64">
            Predio
            <Select
              aria-label="Predio a ubicar"
              value={predio.id}
              onChange={(event) => setPredioId(event.target.value)}
              className="h-8 text-sm text-foreground"
            >
              {predios.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{ubicacionPredio(predio) || 'Sin calle registrada'}</p>
      <MapaPunto centro={centro} latitud={latitud} longitud={longitud} onPick={guardar} />
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Este UTM {ETIQUETA_ZONA_UTM}
          </dt>
          <dd className="mt-1 text-sm tabular-nums text-foreground">{utm?.este ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Norte UTM {ETIQUETA_ZONA_UTM}
          </dt>
          <dd className="mt-1 text-sm tabular-nums text-foreground">{utm?.norte ?? '—'}</dd>
        </div>
      </dl>
      {ubicar.isError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          No se pudo guardar la ubicación.
        </p>
      ) : null}
    </section>
  )
}

function MapaPunto({
  centro,
  latitud,
  longitud,
  onPick,
}: {
  centro: { lat: number; lng: number }
  latitud: number | null
  longitud: number | null
  onPick: (latitud: number, longitud: number) => void
}) {
  const estilo = useEstiloMapa()
  const simbolo = estilo.data?.centroideSimbolo ?? 'circulo'
  const colorCentroide = estilo.data?.centroideColor ?? '#0f766e'
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onPickRef = useRef(onPick)
  const centroInicial = useRef(centro)

  useEffect(() => {
    onPickRef.current = onPick
  }, [onPick])

  useEffect(() => {
    const element = host.current
    if (!element || mapRef.current) return
    const inicio = centroInicial.current
    const map = L.map(element, { center: [inicio.lat, inicio.lng], zoom: 17 })
    capaGoogle(map)
    const quitarUbicacion = controlUbicacion(map)
    const alClic = (event: L.LeafletMouseEvent) => {
      onPickRef.current(redondear(event.latlng.lat), redondear(event.latlng.lng))
    }
    map.on('click', alClic)
    mapRef.current = map
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => {
      cancelAnimationFrame(frame)
      quitarUbicacion()
      map.off('click', alClic)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (latitud == null || longitud == null) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const point = L.latLng(latitud, longitud)
    const icono = iconoCentroide(simbolo, colorCentroide, true)
    if (!markerRef.current) {
      markerRef.current = L.marker(point, { icon: icono }).addTo(map)
    } else {
      markerRef.current.setLatLng(point)
      markerRef.current.setIcon(icono)
    }
    map.setView(point, Math.max(map.getZoom(), 17))
  }, [colorCentroide, latitud, longitud, simbolo])

  useEffect(() => {
    const map = mapRef.current
    if (!map || latitud != null) return
    map.setView([centro.lat, centro.lng], 16)
  }, [centro.lat, centro.lng, latitud])

  return (
    <div className="h-80 overflow-hidden rounded-xl border border-border [&_.leaflet-container]:z-0 [&_.leaflet-container]:h-full [&_.leaflet-container]:w-full [&_.leaflet-div-icon]:border-0 [&_.leaflet-div-icon]:bg-transparent [&_img]:max-w-none">
      <div ref={host} className="h-full w-full" />
    </div>
  )
}
