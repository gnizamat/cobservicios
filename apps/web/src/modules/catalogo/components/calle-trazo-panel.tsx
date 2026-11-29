import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Button } from '@/design-system/atoms'
import { useTrazosCalles, useGuardarTrazoCalle } from '@/modules/catalogo/api/calle-trazo-api'
import { useEstiloMapa, useVerticesSectores } from '@/modules/configuracion/api'
import {
  ETIQUETA_ZONA_UTM,
  formatoUtm,
  latLngToUtm,
  puntoEnPoligono,
  utmToLatLng,
  type VerticeUtm,
} from '@/modules/configuracion/lib/utm'
import { capaGoogle, controlUbicacion } from '@/shared/maps/google-mapa'

const POLIGONO = {
  color: '#0f766e',
  weight: 2,
  fillColor: '#14b8a6',
  fillOpacity: 0.16,
  interactive: false,
}

export interface CalleTrazoPanelProps {
  sectorId: string
  sectorNombre: string
  calleId: string | null
  calles: { id: string; nombre: string }[]
  onElegir: (calleId: string) => void
}

function aGeografico(vertice: VerticeUtm) {
  const geo = utmToLatLng(vertice)
  if (!Number.isFinite(geo.latitud) || !Number.isFinite(geo.longitud)) return null
  return L.latLng(geo.latitud, geo.longitud)
}

function iconoPunto(numero: number, activo: boolean) {
  const tam = activo ? 26 : 20
  const fondo = activo ? '#fbbf24' : '#0f766e'
  const borde = activo ? '#9a3412' : '#042f2e'
  return L.divIcon({
    className: '',
    html: `<span style="display:flex;height:${tam}px;width:${tam}px;align-items:center;justify-content:center;border-radius:999px;border:2px solid ${borde};background:${fondo};color:#f8fafc;font-size:11px;font-weight:700;line-height:1;cursor:grab">${numero}</span>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })
}

export function CalleTrazoPanel({
  sectorId,
  sectorNombre,
  calleId,
  calles,
  onElegir,
}: CalleTrazoPanelProps) {
  const poligonos = useVerticesSectores()
  const trazos = useTrazosCalles(calles.map((calle) => calle.id))
  const guardar = useGuardarTrazoCalle(calles.map((calle) => calle.id))
  const [edicion, setEdicion] = useState<{ calleId: string; vertices: VerticeUtm[] } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const poligono = useMemo(
    () =>
      (poligonos.data ?? [])
        .filter((vertice) => vertice.sector_id === sectorId)
        .sort((a, b) => a.orden - b.orden)
        .map((vertice) => ({ este: vertice.este, norte: vertice.norte })),
    [poligonos.data, sectorId],
  )
  const guardados = useMemo(
    () => trazos.data?.find((trazo) => trazo.calleId === calleId)?.vertices ?? [],
    [calleId, trazos.data],
  )
  const vertices = edicion?.calleId === calleId ? edicion.vertices : guardados
  const calle = calles.find((item) => item.id === calleId) ?? null
  const otras = useMemo(
    () =>
      calles
        .filter((item) => item.id !== calleId)
        .map((item) => ({
          id: item.id,
          nombre: item.nombre,
          vertices: trazos.data?.find((trazo) => trazo.calleId === item.id)?.vertices ?? [],
        }))
        .filter((item) => item.vertices.length >= 2),
    [calleId, calles, trazos.data],
  )

  function actualizar(siguientes: VerticeUtm[]) {
    if (!calleId) return
    setEdicion({ calleId, vertices: siguientes })
    setAviso(null)
  }

  if (poligonos.isLoading || trazos.isLoading) {
    return <p className="text-sm text-muted-foreground">Cargando el mapa del centro poblado…</p>
  }
  if (poligono.length < 3) {
    return (
      <p className="text-sm text-muted-foreground">
        {sectorNombre} todavía no tiene polígono. Dibujalo en Organización para trazar sus calles.
      </p>
    )
  }

  return (
    <TrazoEditor
      sectorNombre={sectorNombre}
      calle={calle}
      vertices={vertices}
      poligono={poligono}
      otras={otras}
      aviso={aviso}
      guardando={guardar.isPending}
      error={guardar.isError ? (guardar.error as Error).message : null}
      onActualizar={actualizar}
      onGuardar={() => {
        if (!calleId) return
        guardar.mutate(
          { calleId, vertices },
          {
            onSuccess: () => {
              setEdicion(null)
              setAviso('Trazo guardado.')
            },
          },
        )
      }}
      onElegir={onElegir}
      onRechazo={(mensaje) => setAviso(mensaje)}
    />
  )
}

function TrazoEditor({
  sectorNombre,
  calle,
  vertices,
  poligono,
  otras,
  aviso,
  guardando,
  error,
  onActualizar,
  onGuardar,
  onElegir,
  onRechazo,
}: {
  sectorNombre: string
  calle: { id: string; nombre: string } | null
  vertices: VerticeUtm[]
  poligono: VerticeUtm[]
  otras: { id: string; nombre: string; vertices: VerticeUtm[] }[]
  aviso: string | null
  guardando: boolean
  error: string | null
  onActualizar: (vertices: VerticeUtm[]) => void
  onGuardar: () => void
  onElegir: (calleId: string) => void
  onRechazo: (mensaje: string) => void
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Trazo de calles · {sectorNombre}</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {calle
              ? `Hacé clic dentro del polígono para trazar ${calle.nombre}. Arrastrá un punto para moverlo.`
              : 'Elegí una calle de la lista para trazar su línea dentro del polígono.'}{' '}
            Coordenadas UTM zona {ETIQUETA_ZONA_UTM}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!calle || vertices.length === 0}
            onClick={() => onActualizar([])}
          >
            Limpiar trazo
          </Button>
          <Button type="button" size="sm" disabled={!calle || guardando || vertices.length === 1} onClick={onGuardar}>
            Guardar trazo
          </Button>
        </div>
      </div>
      {aviso ? <p className="mb-2 text-sm text-foreground">{aviso}</p> : null}
      {error ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {vertices.length === 1 ? (
        <p className="mb-2 text-sm text-muted-foreground">Agregá un segundo punto para cerrar la línea.</p>
      ) : null}
      <TrazoMapa
        poligono={poligono}
        vertices={calle ? vertices : []}
        otras={otras}
        editable={Boolean(calle)}
        onChange={onActualizar}
        onElegir={onElegir}
        onRechazo={onRechazo}
      />
      {calle && vertices.length > 0 ? <ListaPuntos vertices={vertices} /> : null}
    </section>
  )
}

function ListaPuntos({ vertices }: { vertices: VerticeUtm[] }) {
  return (
    <ol className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {vertices.map((vertice, index) => (
        <li
          key={`${formatoUtm(vertice.este)}-${formatoUtm(vertice.norte)}`}
          className="text-xs tabular-nums text-muted-foreground"
        >
          {index + 1}. E {formatoUtm(vertice.este)} · N {formatoUtm(vertice.norte)}
        </li>
      ))}
    </ol>
  )
}

function TrazoMapa({
  poligono,
  vertices,
  otras,
  editable,
  onChange,
  onElegir,
  onRechazo,
}: {
  poligono: VerticeUtm[]
  vertices: VerticeUtm[]
  otras: { id: string; nombre: string; vertices: VerticeUtm[] }[]
  editable: boolean
  onChange: (vertices: VerticeUtm[]) => void
  onElegir: (calleId: string) => void
  onRechazo: (mensaje: string) => void
}) {
  const estilo = useEstiloMapa()
  const colorLinea = estilo.data?.calleColor ?? '#0f766e'
  const grosorLinea = estilo.data?.calleGrosor ?? 4
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const grupoRef = useRef<L.LayerGroup | null>(null)
  const verticesRef = useRef(vertices)
  const editableRef = useRef(editable)
  const poligonoRef = useRef(poligono)
  const onChangeRef = useRef(onChange)
  const onElegirRef = useRef(onElegir)
  const onRechazoRef = useRef(onRechazo)
  const arrastrando = useRef(false)
  const ignorarClicHasta = useRef(0)
  const metaRef = useRef(new WeakMap<L.Layer, { tipo: 'calle'; id: string } | { tipo: 'punto'; index: number }>())
  const [seleccionado, setSeleccionado] = useState<number | null>(null)
  const puntoActivo = seleccionado != null && seleccionado < vertices.length ? seleccionado : null

  useEffect(() => {
    verticesRef.current = vertices
    editableRef.current = editable
    poligonoRef.current = poligono
    onChangeRef.current = onChange
    onElegirRef.current = onElegir
    onRechazoRef.current = onRechazo
  }, [editable, onChange, onElegir, onRechazo, poligono, vertices])

  useEffect(() => {
    const element = host.current
    if (!element || mapRef.current) return
    const map = L.map(element, { zoom: 16 })
    capaGoogle(map)
    const quitarUbicacion = controlUbicacion(map)
    const grupo = L.featureGroup().addTo(map)
    const alClicCapa = (event: L.LeafletEvent) => {
      const origen = (event as L.LeafletEvent & { propagatedFrom?: L.Layer }).propagatedFrom
      const meta = origen ? metaRef.current.get(origen) : undefined
      if (!meta) return
      if (meta.tipo === 'calle') {
        onElegirRef.current(meta.id)
        return
      }
      setSeleccionado(meta.index)
    }
    const alArrastrar = () => {
      arrastrando.current = true
    }
    const alSoltar = (event: L.LeafletEvent) => {
      const origen = (event as L.LeafletEvent & { propagatedFrom?: L.Layer }).propagatedFrom
      const meta = origen ? metaRef.current.get(origen) : undefined
      if (!origen || meta?.tipo !== 'punto' || !('getLatLng' in origen)) return
      ignorarClicHasta.current = performance.now() + 250
      arrastrando.current = false
      const lugar = (origen as L.Marker).getLatLng()
      const movido = latLngToUtm(lugar.lat, lugar.lng)
      if (!puntoEnPoligono(movido, poligonoRef.current)) {
        const anterior = verticesRef.current[meta.index]
        const punto = anterior ? aGeografico(anterior) : null
        if (punto) (origen as L.Marker).setLatLng(punto)
        onRechazoRef.current('El punto tiene que quedar dentro del polígono del centro poblado.')
        return
      }
      const siguientes = verticesRef.current.map((item, itemIndex) =>
        itemIndex === meta.index ? movido : item,
      )
      verticesRef.current = siguientes
      onChangeRef.current(siguientes)
    }
    const alClic = (event: L.LeafletMouseEvent) => {
      if (!editableRef.current || performance.now() < ignorarClicHasta.current) return
      const origen = event.originalEvent.target
      if (origen instanceof Element && origen.closest('.leaflet-marker-icon, .leaflet-interactive')) return
      const punto = latLngToUtm(event.latlng.lat, event.latlng.lng)
      if (!puntoEnPoligono(punto, poligonoRef.current)) {
        onRechazoRef.current('El punto tiene que quedar dentro del polígono del centro poblado.')
        return
      }
      const siguientes = [...verticesRef.current, punto]
      verticesRef.current = siguientes
      onChangeRef.current(siguientes)
    }
    map.on('click', alClic)
    grupo.on('click', alClicCapa)
    grupo.on('dragstart', alArrastrar)
    grupo.on('dragend', alSoltar)
    mapRef.current = map
    grupoRef.current = grupo
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => {
      cancelAnimationFrame(frame)
      quitarUbicacion()
      map.off('click', alClic)
      grupo.off('click', alClicCapa)
      grupo.off('dragstart', alArrastrar)
      grupo.off('dragend', alSoltar)
      map.remove()
      mapRef.current = null
      grupoRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const grupo = grupoRef.current
    if (map && grupo && !arrastrando.current) {
      grupo.clearLayers()
      const contorno = poligono.flatMap((vertice) => {
        const punto = aGeografico(vertice)
        return punto ? [punto] : []
      })
      if (contorno.length >= 3) L.polygon(contorno, POLIGONO).addTo(grupo)
      for (const otra of otras) {
        const linea = otra.vertices.flatMap((vertice) => {
          const punto = aGeografico(vertice)
          return punto ? [punto] : []
        })
        if (linea.length < 2) continue
        const trazo = L.polyline(linea, {
          color: colorLinea,
          weight: grosorLinea,
          opacity: 0.55,
        }).addTo(grupo)
        metaRef.current.set(trazo, { tipo: 'calle', id: otra.id })
      }
      const propia = vertices.flatMap((vertice) => {
        const punto = aGeografico(vertice)
        return punto ? [punto] : []
      })
      if (propia.length >= 2) {
        L.polyline(propia, { color: colorLinea, weight: grosorLinea, interactive: false }).addTo(grupo)
      }
      vertices.forEach((vertice, index) => {
        const punto = aGeografico(vertice)
        if (!punto) return
        const marca = L.marker(punto, {
          draggable: editable,
          icon: iconoPunto(index + 1, puntoActivo === index),
          zIndexOffset: puntoActivo === index ? 500 : 0,
        })
        marca.addTo(grupo)
        metaRef.current.set(marca, { tipo: 'punto', index })
      })
    }
    return () => {
      grupo?.clearLayers()
    }
  }, [colorLinea, editable, grosorLinea, otras, poligono, puntoActivo, vertices])

  const contornoClave = poligono.map((vertice) => `${vertice.este},${vertice.norte}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!map || poligono.length < 3) return
    const contorno = poligono.flatMap((vertice) => {
      const punto = aGeografico(vertice)
      return punto ? [punto] : []
    })
    if (contorno.length >= 3) map.fitBounds(L.latLngBounds(contorno), { padding: [24, 24], maxZoom: 17 })
  }, [contornoClave, poligono])

  return (
    <div className="relative">
      <div className="h-96 overflow-hidden rounded-xl border border-border [&_.leaflet-container]:z-0 [&_.leaflet-container]:h-full [&_.leaflet-container]:w-full [&_.leaflet-div-icon]:border-0 [&_.leaflet-div-icon]:bg-transparent [&_img]:max-w-none">
        <div
          ref={host}
          role="application"
          aria-label={`Mapa para trazar calles dentro del polígono del centro poblado, UTM zona ${ETIQUETA_ZONA_UTM}`}
          className="h-full w-full"
        />
      </div>
      {editable && puntoActivo != null ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="absolute top-3 right-3 z-[1100] bg-card"
          onClick={() => {
            const indice = puntoActivo
            setSeleccionado(null)
            onChange(vertices.filter((_, index) => index !== indice))
          }}
        >
          Quitar punto {puntoActivo + 1}
        </Button>
      ) : null}
    </div>
  )
}
