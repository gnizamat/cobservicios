import L from 'leaflet'

const ICONO = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`

function mosaico(tipo: 'y' | 'm') {
  return L.tileLayer(`https://{s}.google.com/vt/lyrs=${tipo}&hl=es&x={x}&y={y}&z={z}`, {
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: '&copy; Google',
    maxZoom: 20,
  })
}

/** Satélite de Google, con un control para pasar al mapa de calles. */
export function capaGoogle(map: L.Map) {
  const satelite = mosaico('y')
  const calles = mosaico('m')
  satelite.addTo(map)

  const Control = L.Control.extend({
    onAdd() {
      const barra = L.DomUtil.create('div', 'leaflet-bar leaflet-control')
      barra.style.display = 'flex'
      const botonMapa = L.DomUtil.create('a', '', barra)
      const botonSatelite = L.DomUtil.create('a', '', barra)
      for (const boton of [botonMapa, botonSatelite]) {
        boton.href = '#'
        boton.style.display = 'flex'
        boton.style.alignItems = 'center'
        boton.style.width = 'auto'
        boton.style.padding = '0 10px'
        boton.style.fontSize = '12px'
        boton.style.fontWeight = '600'
        boton.style.lineHeight = '30px'
        L.DomEvent.disableClickPropagation(boton)
        L.DomEvent.disableScrollPropagation(boton)
      }
      botonMapa.textContent = 'Mapa'
      botonMapa.title = 'Mapa de calles'
      botonMapa.setAttribute('aria-label', 'Mapa de calles')
      botonSatelite.textContent = 'Satélite'
      botonSatelite.title = 'Imagen satelital'
      botonSatelite.setAttribute('aria-label', 'Imagen satelital')

      const pintar = (vista: 'mapa' | 'satelite') => {
        botonMapa.style.background = vista === 'mapa' ? '#0f766e' : '#fff'
        botonMapa.style.color = vista === 'mapa' ? '#fff' : '#0f172a'
        botonSatelite.style.background = vista === 'satelite' ? '#0f766e' : '#fff'
        botonSatelite.style.color = vista === 'satelite' ? '#fff' : '#0f172a'
        botonMapa.setAttribute('aria-pressed', vista === 'mapa' ? 'true' : 'false')
        botonSatelite.setAttribute('aria-pressed', vista === 'satelite' ? 'true' : 'false')
      }
      const mostrar = (vista: 'mapa' | 'satelite') => {
        if (vista === 'mapa') {
          map.removeLayer(satelite)
          calles.addTo(map)
        } else {
          map.removeLayer(calles)
          satelite.addTo(map)
        }
        pintar(vista)
      }
      L.DomEvent.on(botonMapa, 'click', (event) => {
        L.DomEvent.preventDefault(event)
        L.DomEvent.stop(event)
        mostrar('mapa')
      })
      L.DomEvent.on(botonSatelite, 'click', (event) => {
        L.DomEvent.preventDefault(event)
        L.DomEvent.stop(event)
        mostrar('satelite')
      })
      pintar('satelite')
      return barra
    },
  })

  new Control({ position: 'bottomleft' }).addTo(map)
}

/** Botón de ubicación, debajo del zoom. Devuelve la función que lo retira del mapa. */
export function controlUbicacion(map: L.Map) {
  const marca = L.circleMarker([0, 0], {
    radius: 8,
    color: '#1d4ed8',
    weight: 2,
    fillColor: '#3b82f6',
    fillOpacity: 1,
  })
  const halo = L.circle([0, 0], {
    radius: 0,
    color: '#2563eb',
    weight: 1,
    fillColor: '#3b82f6',
    fillOpacity: 0.18,
    interactive: false,
  })
  const alMarca = (event: L.LeafletMouseEvent) => {
    L.DomEvent.stopPropagation(event.originalEvent)
  }
  marca.on('click', alMarca)

  const Control = L.Control.extend({
    onAdd() {
      const barra = L.DomUtil.create('div', 'leaflet-bar leaflet-control')
      const boton = L.DomUtil.create('a', '', barra)
      boton.href = '#'
      boton.title = 'Mi ubicación'
      boton.setAttribute('role', 'button')
      boton.setAttribute('aria-label', 'Mi ubicación')
      boton.innerHTML = ICONO
      boton.style.display = 'flex'
      boton.style.alignItems = 'center'
      boton.style.justifyContent = 'center'
      boton.style.width = '30px'
      boton.style.height = '30px'
      L.DomEvent.disableClickPropagation(boton)
      L.DomEvent.disableScrollPropagation(boton)
      L.DomEvent.on(boton, 'click', (event) => {
        L.DomEvent.preventDefault(event)
        L.DomEvent.stop(event)
        if (!navigator.geolocation) {
          boton.title = 'Este navegador no entrega la ubicación'
          return
        }
        boton.setAttribute('aria-busy', 'true')
        navigator.geolocation.getCurrentPosition(
          (posicion) => {
            const punto = L.latLng(posicion.coords.latitude, posicion.coords.longitude)
            marca.setLatLng(punto).addTo(map)
            halo.setLatLng(punto).setRadius(Math.max(posicion.coords.accuracy, 8)).addTo(map)
            map.setView(punto, Math.max(map.getZoom(), 17))
            boton.title = 'Mi ubicación'
            boton.removeAttribute('aria-busy')
          },
          () => {
            boton.title = 'No se pudo leer la ubicación. Revisá el permiso del navegador.'
            boton.removeAttribute('aria-busy')
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
        )
      })
      return barra
    },
  })

  const control = new Control({ position: 'topleft' })
  control.addTo(map)
  return () => {
    marca.off('click', alMarca)
    marca.remove()
    halo.remove()
    control.remove()
  }
}
