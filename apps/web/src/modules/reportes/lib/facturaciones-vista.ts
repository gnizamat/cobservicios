import { formatFecha } from '@/modules/cobranza/labels'
import { mesLabel, predioFacturaLabel } from '@/modules/facturacion/labels'
import type { FacturacionReporte } from '@/modules/reportes/api/facturaciones-reporte-api'

export type VistaFacturacion = 'detalle' | 'resumen'

export type FilaDetalleFactura = {
  id: string
  numero: string
  periodo: string
  caja: string
  centro: string
  predio: string
  usuario: string
  deudas: number
  monto: number
  fecha: string
}

export type FilaResumenFactura = {
  id: string
  caja: string
  centro: string
  facturas: number
  monto: number
}

export function filasDetalleFactura(filas: FacturacionReporte[]): FilaDetalleFactura[] {
  return filas.map((fila) => ({
    id: fila.id,
    numero: fila.numero,
    periodo: `${mesLabel(fila.mes)} ${fila.anio}`,
    caja: fila.caja || 'Sin caja',
    centro: fila.centro || 'Sin centro poblado',
    predio: predioFacturaLabel(fila.predio, fila.numeroPredio),
    usuario: fila.usuario || 'Sin titular',
    deudas: fila.deudas,
    monto: fila.monto,
    fecha: formatFecha(fila.fecha),
  }))
}

export function filasResumenFactura(filas: FacturacionReporte[]): FilaResumenFactura[] {
  const grupos = new Map<string, FilaResumenFactura>()
  for (const fila of filas) {
    const caja = fila.caja || 'Sin caja'
    const centro = fila.centro || 'Sin centro poblado'
    const id = `${caja}|${centro}`
    const actual = grupos.get(id) ?? { id, caja, centro, facturas: 0, monto: 0 }
    actual.facturas += 1
    actual.monto += fila.monto
    grupos.set(id, actual)
  }
  return [...grupos.values()].sort(
    (a, b) => a.centro.localeCompare(b.centro, 'es') || a.caja.localeCompare(b.caja, 'es'),
  )
}

export function totalesFactura(filas: FacturacionReporte[]) {
  return filas.reduce(
    (suma, fila) => {
      suma.facturas += 1
      suma.monto += fila.monto
      return suma
    },
    { facturas: 0, monto: 0 },
  )
}
