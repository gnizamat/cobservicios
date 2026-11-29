import type { PagoListado } from '@/modules/cobranza/api'
import { formatFecha, predioLabel, tipoPagoLabel } from '@/modules/cobranza/labels'

export type VistaCobranza = 'detalle' | 'resumen'

export type FilaDetalleCobro = {
  id: string
  fecha: string
  recibo: string
  caja: string
  centro: string
  calle: string
  usuario: string
  predio: string
  facturas: string
  tipo: string
  monto: number
  interes: number
}

export type FilaResumenCobro = {
  id: string
  caja: string
  centro: string
  pagos: number
  monto: number
  interes: number
}

export function cobrosVigentes(pagos: PagoListado[]) {
  return pagos.filter((pago) => !pago.anulado)
}

export function filasDetalleCobro(pagos: PagoListado[]): FilaDetalleCobro[] {
  return cobrosVigentes(pagos).map((pago) => ({
    id: pago.id,
    fecha: formatFecha(pago.fecha),
    recibo: pago.numero,
    caja: pago.caja || 'Sin caja',
    centro: pago.sector || 'Sin centro poblado',
    calle: pago.calle || 'Sin calle',
    usuario: pago.usuario || 'Sin titular',
    predio: predioLabel(pago.predio, pago.numeroPredio),
    facturas: pago.facturas || '—',
    tipo: tipoPagoLabel(pago.tipoPago),
    monto: pago.monto,
    interes: pago.interes,
  }))
}

export function filasResumenCobro(pagos: PagoListado[]): FilaResumenCobro[] {
  const grupos = new Map<string, FilaResumenCobro>()
  for (const pago of cobrosVigentes(pagos)) {
    const caja = pago.caja || 'Sin caja'
    const centro = pago.sector || 'Sin centro poblado'
    const id = `${pago.cajaId}|${centro}`
    const actual = grupos.get(id) ?? { id, caja, centro, pagos: 0, monto: 0, interes: 0 }
    actual.pagos += 1
    actual.monto += pago.monto
    actual.interes += pago.interes
    grupos.set(id, actual)
  }
  return [...grupos.values()].sort(
    (a, b) => a.centro.localeCompare(b.centro, 'es') || a.caja.localeCompare(b.caja, 'es'),
  )
}

export function totalesCobro(pagos: PagoListado[]) {
  return cobrosVigentes(pagos).reduce(
    (suma, pago) => {
      suma.pagos += 1
      suma.monto += pago.monto
      suma.interes += pago.interes
      return suma
    },
    { pagos: 0, monto: 0, interes: 0 },
  )
}
