import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Button } from '@/design-system/atoms'
import {
  ETIQUETA_ZONA_UTM,
  latLngToUtm,
  utmToLatLng,
  type VerticeUtm,
} from '@/modules/configuracion/lib/utm'
import { capaGoogle, controlUbicacion } from '@/shared/maps/google-mapa'

const CENTRO = { lat: -5.1947, lng: -80.6165 }
const TRAZO = { color: '#0f766e', weight: 2, fillColor: '#14b8a6', fillOpacity: 0.28, interactive: false }

export interface PoligonoUtmMapaProps {
  vertices: VerticeUtm[]
  onPlace: (vertice: VerticeUtm, despuesDe: number) => void
  onMove: (index: number, vertice: VerticeUtm) => void
  onRemove: (index: number) => void
}

function iconoVertice(numero: number, activo: boolean) {
  const tam = activo ? 28 : 22
  const fondo = activo ? '#fbbf24' : '#14b8a6'
  const borde = activo ? '#9a3412' : '#0f766e'
  return L.divIcon({
    className: '',
    html: `<span style="display:flex;height:${tam}px;width:${tam}px;align-items:center;justify-content:center;border-radius:999px;border:2px solid ${borde};background:${fondo};color:#042f2e;font-size:11px;font-weight:700;line-height:1;cursor:grab">${numero}</span>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })
}

function aristaMasCercana(puntos: L.LatLng[], clic: L.LatLng) {
  let mejor = puntos.length - 1
  let menor = Number.POSITIVE_INFINITY
  for (let indice = 0; indice < puntos.length; indice += 1) {
    const inicio = puntos[indice]
    const fin = puntos[(indice + 1) % puntos.length]
    const abx = fin.lng - inicio.lng
    const aby = fin.lat - inicio.lat
    const largo = abx * abx + aby * aby
    const avance =
      largo === 0
        ? 0
        : Math.min(1, Math.max(0, ((clic.lng - inicio.lng) * abx + (clic.lat - inicio.lat) * aby) / largo))
    const dx = clic.lng - (inicio.lng + abx * avance)
    const dy = clic.lat - (inicio.lat + aby * avance)
    const distancia = dx * dx + dy * dy
    if (distancia < menor) {
      menor = distancia
      mejor = indice
    }
  }
  return mejor
}

export function PoligonoUtmMapa({ vertices, onPlace, onMove, onRemove }: PoligonoUtmMapaProps) {
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const grupoRef = useRef<L.LayerGroup | null>(null)
  const onPlaceRef = useRef(onPlace)
  const onMoveRef = useRef(onMove)
  const onRemoveRef = useRef(onRemove)
  const verticesRef = useRef(vertices)
  const arrastrando = useRef(false)
  const ignorarClicHasta = useRef(0)
  const ajustar = useRef(vertices.length > 0)
  const [seleccionado, setSeleccionado] = useState<number | null>(null)
  const puntoActivo = seleccionado != null && seleccionado < vertices.length ? seleccionado : null

  useEffect(() => {
    onPlaceRef.current = onPlace
    onMoveRef.current = onMove
    onRemoveRef.current = onRemove
    verticesRef.current = vertices
  }, [onPlace, onMove, onRemove, vertices])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const map = L.map(element, {
      center: [CENTRO.lat, CENTRO.lng],
      zoom: 14,
      doubleClickZoom: false,
    })
    capaGoogle(map)
    const quitarUbicacion = controlUbicacion(map)
    const grupo = L.layerGroup().addTo(map)
    const alClic = (event: L.LeafletMouseEvent) => {
      if (performance.now() < ignorarClicHasta.current) return
      const origen = event.originalEvent.target
      if (origen instanceof Element && origen.closest('.leaflet-marker-icon')) return
      const punto = latLngToUtm(event.latlng.lat, event.latlng.lng)
      const actuales = verticesRef.current
      if (actuales.length < 3) {
        onPlaceRef.current(punto, actuales.length - 1)
        return
      }
      const geografico = actuales.flatMap((vertice) => {
        const geo = utmToLatLng(vertice)
        if (!Number.isFinite(geo.latitud) || !Number.isFinite(geo.longitud)) return []
        return [L.latLng(geo.latitud, geo.longitud)]
      })
      onPlaceRef.current(punto, aristaMasCercana(geografico, event.latlng))
    }
    map.on('click', alClic)
    mapRef.current = map
    grupoRef.current = grupo
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => {
      cancelAnimationFrame(frame)
      quitarUbicacion()
      map.off('click', alClic)
      map.remove()
      mapRef.current = null
      grupoRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const grupo = grupoRef.current
    const marcas: L.Marker[] = []
    const puntos = vertices.flatMap((vertice) => {
      const geo = utmToLatLng(vertice)
      if (!Number.isFinite(geo.latitud) || !Number.isFinite(geo.longitud)) return []
      return [L.latLng(geo.latitud, geo.longitud)]
    })
    if (map && grupo && !arrastrando.current) {
      grupo.clearLayers()
      if (puntos.length >= 3) {
        L.polygon(puntos, TRAZO).addTo(grupo)
      } else if (puntos.length === 2) {
        L.polyline(puntos, TRAZO).addTo(grupo)
      }
      for (const [index, punto] of puntos.entries()) {
        const marca = L.marker(punto, {
          draggable: true,
          icon: iconoVertice(index + 1, puntoActivo === index),
          zIndexOffset: puntoActivo === index ? 500 : 0,
        })
        const alElegir = () => setSeleccionado(index)
        const alArrastrar = () => {
          arrastrando.current = true
        }
        const alSoltar = () => {
          ignorarClicHasta.current = performance.now() + 250
          arrastrando.current = false
          const lugar = marca.getLatLng()
          onMoveRef.current(index, latLngToUtm(lugar.lat, lugar.lng))
        }
        const alQuitar = (event: L.LeafletMouseEvent) => {
          L.DomEvent.preventDefault(event.originalEvent)
          L.DomEvent.stopPropagation(event.originalEvent)
          setSeleccionado(null)
          onRemoveRef.current(index)
        }
        marca.on('click', alElegir)
        marca.on('dragstart', alArrastrar)
        marca.on('dragend', alSoltar)
        marca.on('contextmenu', alQuitar)
        marca.addTo(grupo)
        marcas.push(marca)
      }
    }
    let vivo = true
    const encuadrar = () => {
      const mapa = mapRef.current
      if (!vivo || !ajustar.current || puntos.length === 0 || !mapa) return
      mapa.invalidateSize()
      if (mapa.getSize().y === 0) {
        requestAnimationFrame(encuadrar)
        return
      }
      ajustar.current = false
      if (puntos.length === 1) mapa.setView(puntos[0], 16)
      else mapa.fitBounds(L.latLngBounds(puntos), { padding: [28, 28], maxZoom: 16 })
    }
    const frame = requestAnimationFrame(encuadrar)
    return () => {
      vivo = false
      cancelAnimationFrame(frame)
      for (const marca of marcas) {
        marca.off('click')
        marca.off('dragstart')
        marca.off('dragend')
        marca.off('contextmenu')
      }
      grupo?.clearLayers()
    }
  }, [vertices, puntoActivo])

  return (
    <div className="relative">
      <div
        ref={host}
        role="application"
        aria-label={`Mapa para marcar el polígono del centro poblado en UTM zona ${ETIQUETA_ZONA_UTM}`}
        className="h-[70vh] min-h-[28rem] w-full overflow-hidden rounded-xl border border-border [&_.leaflet-container]:z-0 [&_.leaflet-container]:h-full [&_.leaflet-container]:w-full [&_.leaflet-div-icon]:border-0 [&_.leaflet-div-icon]:bg-transparent [&_img]:max-w-none"
      />
      {puntoActivo != null ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="absolute top-3 right-3 z-[1100] bg-card"
          onClick={() => {
            const indice = puntoActivo
            setSeleccionado(null)
            onRemove(indice)
          }}
        >
          Quitar punto {puntoActivo + 1}
        </Button>
      ) : null}
    </div>
  )
}
