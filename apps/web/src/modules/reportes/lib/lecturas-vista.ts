import { formatFecha } from '@/modules/cobranza/labels'
import { predioFacturaLabel } from '@/modules/facturacion/labels'
import { periodoLabel } from '@/modules/lecturas/labels'
import type { LecturaReporte } from '@/modules/reportes/api/lecturas-reporte-api'

export type VistaLectura = 'detalle' | 'resumen'

export type FilaDetalleLectura = {
  id: string
  periodo: string
  fecha: string
  centro: string
  calle: string
  predio: string
  usuario: string
  servicio: string
  lectura: number
  volumen: number
}

export type FilaResumenLectura = {
  id: string
  centro: string
  calle: string
  lecturas: number
  volumen: number
}

export function filasDetalleLectura(filas: LecturaReporte[]): FilaDetalleLectura[] {
  return filas.map((fila) => ({
    id: fila.id,
    periodo: periodoLabel(fila.anio, fila.mes),
    fecha: formatFecha(fila.fecha),
    centro: fila.centro || 'Sin centro poblado',
    calle: fila.calle || 'Sin calle',
    predio: predioFacturaLabel(fila.predio, fila.numeroPredio),
    usuario: fila.usuario || 'Sin titular',
    servicio: fila.servicio || '—',
    lectura: fila.lectura,
    volumen: fila.volumen,
  }))
}

export function filasResumenLectura(filas: LecturaReporte[]): FilaResumenLectura[] {
  const grupos = new Map<string, FilaResumenLectura>()
  for (const fila of filas) {
    const centro = fila.centro || 'Sin centro poblado'
    const calle = fila.calle || 'Sin calle'
    const id = `${centro}|${calle}`
    const actual = grupos.get(id) ?? { id, centro, calle, lecturas: 0, volumen: 0 }
    actual.lecturas += 1
    actual.volumen += fila.volumen
    grupos.set(id, actual)
  }
  return [...grupos.values()].sort(
    (a, b) => a.centro.localeCompare(b.centro, 'es') || a.calle.localeCompare(b.calle, 'es'),
  )
}

export function totalesLectura(filas: LecturaReporte[]) {
  return filas.reduce(
    (suma, fila) => {
      suma.lecturas += 1
      suma.volumen += fila.volumen
      return suma
    },
    { lecturas: 0, volumen: 0 },
  )
}
