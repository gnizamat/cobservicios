import L from 'leaflet'

export const SIMBOLOS_CENTROIDE = ['circulo', 'cuadrado', 'rombo', 'triangulo', 'pin'] as const

export type SimboloCentroide = (typeof SIMBOLOS_CENTROIDE)[number]

export const ESTILO_MAPA_DEFECTO = {
  calleColor: '#0f766e',
  calleGrosor: 4,
  centroideSimbolo: 'circulo' as SimboloCentroide,
  centroideColor: '#0f766e',
}

export function esSimboloCentroide(valor: string): valor is SimboloCentroide {
  return (SIMBOLOS_CENTROIDE as readonly string[]).includes(valor)
}

export function colorHex(valor: string, respaldo = ESTILO_MAPA_DEFECTO.calleColor) {
  return /^#[0-9a-fA-F]{6}$/.test(valor) ? valor.toLowerCase() : respaldo
}

function medida(valor: number) {
  return Math.round(valor * 10) / 10
}

export function svgCentroide(simbolo: SimboloCentroide, tam: number, color: string) {
  const fondo = colorHex(color, ESTILO_MAPA_DEFECTO.centroideColor)
  const medio = medida(tam / 2)
  const forma =
    simbolo === 'cuadrado'
      ? `<rect x="2" y="2" width="${tam - 4}" height="${tam - 4}" rx="2" fill="${fondo}" stroke="#ffffff" stroke-width="2"/>`
      : simbolo === 'rombo'
        ? `<polygon points="${medio},2 ${tam - 2},${medio} ${medio},${tam - 2} 2,${medio}" fill="${fondo}" stroke="#ffffff" stroke-width="2"/>`
        : simbolo === 'triangulo'
          ? `<polygon points="${medio},2 ${tam - 2},${tam - 3} 2,${tam - 3}" fill="${fondo}" stroke="#ffffff" stroke-width="2"/>`
          : simbolo === 'pin'
            ? `<path d="M${medio} 1.5 C${medida(tam * 0.28)} 1.5 ${medida(tam * 0.16)} ${medida(tam * 0.28)} ${medida(tam * 0.16)} ${medida(tam * 0.42)} C${medida(tam * 0.16)} ${medida(tam * 0.62)} ${medio} ${tam - 1.5} ${medio} ${tam - 1.5} C${medio} ${tam - 1.5} ${medida(tam * 0.84)} ${medida(tam * 0.62)} ${medida(tam * 0.84)} ${medida(tam * 0.42)} C${medida(tam * 0.84)} ${medida(tam * 0.28)} ${medida(tam * 0.72)} 1.5 ${medio} 1.5 Z" fill="${fondo}" stroke="#ffffff" stroke-width="1.6"/><circle cx="${medio}" cy="${medida(tam * 0.4)}" r="${medida(tam * 0.12)}" fill="#ffffff"/>`
            : `<circle cx="${medio}" cy="${medio}" r="${medio - 2}" fill="${fondo}" stroke="#ffffff" stroke-width="2"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" aria-hidden="true">${forma}</svg>`
}

export function iconoCentroide(simbolo: SimboloCentroide, color: string, activo = false) {
  const tam = activo ? 26 : 18
  return L.divIcon({
    className: '',
    html: svgCentroide(simbolo, tam, color),
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })
}
