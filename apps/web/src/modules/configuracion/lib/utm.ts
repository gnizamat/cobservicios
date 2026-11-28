/** UTM zona 17 Sur, WGS84 (EPSG:32717). Cubre Piura y los centros de la JASS. */
export const ZONA_UTM = 17
export const ETIQUETA_ZONA_UTM = '17S'

const A = 6_378_137
const F = 1 / 298.257223563
const K0 = 0.9996
const E2 = F * (2 - F)
const EP2 = E2 / (1 - E2)

export interface VerticeUtm {
  este: number
  norte: number
}

export interface LatLng {
  latitud: number
  longitud: number
}

function redondear(value: number) {
  return Math.round(value * 1000) / 1000
}

function meridiano(zona: number) {
  return (((zona - 1) * 6 - 180 + 3) * Math.PI) / 180
}

export function latLngToUtm(latitud: number, longitud: number, zona = ZONA_UTM): VerticeUtm {
  const phi = (latitud * Math.PI) / 180
  const lambda = (longitud * Math.PI) / 180
  const lambda0 = meridiano(zona)
  const sinPhi = Math.sin(phi)
  const cosPhi = Math.cos(phi)
  const tanPhi = Math.tan(phi)
  const n = A / Math.sqrt(1 - E2 * sinPhi * sinPhi)
  const t = tanPhi * tanPhi
  const c = EP2 * cosPhi * cosPhi
  const aa = cosPhi * (lambda - lambda0)
  const m =
    A *
    ((1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256) * phi -
      ((3 * E2) / 8 + (3 * E2 * E2) / 32 + (45 * E2 * E2 * E2) / 1024) * Math.sin(2 * phi) +
      ((15 * E2 * E2) / 256 + (45 * E2 * E2 * E2) / 1024) * Math.sin(4 * phi) -
      ((35 * E2 * E2 * E2) / 3072) * Math.sin(6 * phi))
  const este =
    K0 *
      n *
      (aa +
        ((1 - t + c) * aa ** 3) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * EP2) * aa ** 5) / 120) +
    500_000
  let norte =
    K0 *
    (m +
      n *
        tanPhi *
        ((aa * aa) / 2 +
          ((5 - t + 9 * c + 4 * c * c) * aa ** 4) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * EP2) * aa ** 6) / 720))
  if (latitud < 0) norte += 10_000_000
  return { este: redondear(este), norte: redondear(norte) }
}

export function utmToLatLng(vertice: VerticeUtm, zona = ZONA_UTM, sur = true): LatLng {
  const x = vertice.este - 500_000
  let y = vertice.norte
  if (sur) y -= 10_000_000
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2))
  const mu = y / K0 / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256))
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu)
  const sin1 = Math.sin(phi1)
  const cos1 = Math.cos(phi1)
  const tan1 = Math.tan(phi1)
  const n1 = A / Math.sqrt(1 - E2 * sin1 * sin1)
  const t1 = tan1 * tan1
  const c1 = EP2 * cos1 * cos1
  const r1 = (A * (1 - E2)) / (1 - E2 * sin1 * sin1) ** 1.5
  const d = x / (n1 * K0)
  const lat =
    phi1 -
    ((n1 * tan1) / r1) *
      (d ** 2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d ** 4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d ** 6) / 720)
  const lng =
    meridiano(zona) +
    (d -
      ((1 + 2 * t1 + c1) * d ** 3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d ** 5) / 120) /
      cos1
  return {
    latitud: (lat * 180) / Math.PI,
    longitud: (lng * 180) / Math.PI,
  }
}

export function formatoUtm(value: number) {
  return value.toLocaleString('es-PE', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
    useGrouping: false,
  })
}

/** Distancia en metros de un punto al segmento AB. Las coordenadas ya están en UTM. */
function distanciaAlSegmento(punto: VerticeUtm, inicio: VerticeUtm, fin: VerticeUtm) {
  const abx = fin.este - inicio.este
  const aby = fin.norte - inicio.norte
  const largo = abx * abx + aby * aby
  if (largo === 0) {
    return Math.hypot(punto.este - inicio.este, punto.norte - inicio.norte)
  }
  const avance = Math.min(
    1,
    Math.max(0, ((punto.este - inicio.este) * abx + (punto.norte - inicio.norte) * aby) / largo),
  )
  return Math.hypot(punto.este - (inicio.este + abx * avance), punto.norte - (inicio.norte + aby * avance))
}

/** Ray casting. Un punto a menos de `toleranciaMetros` del contorno también cuenta como interior. */
export function puntoEnPoligono(punto: VerticeUtm, poligono: VerticeUtm[], toleranciaMetros = 3) {
  if (poligono.length < 3) return false
  let dentro = false
  for (let indice = 0, anterior = poligono.length - 1; indice < poligono.length; anterior = indice, indice += 1) {
    const actual = poligono[indice]
    const previo = poligono[anterior]
    const cruza =
      actual.norte > punto.norte !== previo.norte > punto.norte &&
      punto.este <
        ((previo.este - actual.este) * (punto.norte - actual.norte)) / (previo.norte - actual.norte) +
          actual.este
    if (cruza) dentro = !dentro
    if (distanciaAlSegmento(punto, previo, actual) <= toleranciaMetros) return true
  }
  return dentro
}
