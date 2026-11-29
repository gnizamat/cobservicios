import type { DeudaReporte } from '@/modules/reportes/api/deudas-reporte-api'

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const dinero = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export type VistaDeuda = 'detalle' | 'resumen' | 'calles' | 'anios' | 'tipos' | 'morosos'

export type FiltroDeudas = {
  centroId: string
  calleId: string
  anio: string
}

export type FilaDetalle = {
  id: string
  centro: string
  calle: string
  usuario: string
  predio: string
  anio: string
  mes: string
  servicio: string
  monto: number
  interes: number
  saldo: number
}

export type FilaResumen = {
  centro: string
  calle: string
  usuario: string
  predio: string
  deudas: number
  monto: number
  interes: number
  saldo: number
}

export function mesNombre(mes: number) {
  return MESES[mes - 1] ?? String(mes)
}

export function formatDinero(valor: number) {
  return dinero.format(valor)
}

export function filtrarDeudas(deudas: DeudaReporte[], filtro: FiltroDeudas) {
  return deudas.filter((deuda) => {
    if (filtro.centroId !== 'all' && deuda.centroId !== filtro.centroId) return false
    if (filtro.calleId !== 'all' && deuda.calleId !== filtro.calleId) return false
    if (filtro.anio !== 'all' && String(deuda.anio) !== filtro.anio) return false
    return true
  })
}

export function filasDetalle(deudas: DeudaReporte[]): FilaDetalle[] {
  return [...deudas]
    .sort((a, b) =>
      a.centro.localeCompare(b.centro, 'es') ||
      a.calle.localeCompare(b.calle, 'es') ||
      a.usuario.localeCompare(b.usuario, 'es') ||
      a.predio.localeCompare(b.predio, 'es') ||
      b.anio - a.anio ||
      a.mes - b.mes,
    )
    .map((deuda) => ({
      id: deuda.id,
      centro: deuda.centro,
      calle: deuda.calle,
      usuario: deuda.usuario,
      predio: deuda.predio,
      anio: String(deuda.anio),
      mes: mesNombre(deuda.mes),
      servicio: deuda.concepto ? `${deuda.servicio} · ${deuda.concepto}` : deuda.servicio,
      monto: deuda.monto,
      interes: deuda.interes,
      saldo: deuda.saldo,
    }))
}

export function filasResumen(deudas: DeudaReporte[]): FilaResumen[] {
  const grupos = new Map<string, FilaResumen>()
  for (const deuda of deudas) {
    const actual = grupos.get(deuda.predioId) ?? {
      centro: deuda.centro,
      calle: deuda.calle,
      usuario: deuda.usuario,
      predio: deuda.predio,
      deudas: 0,
      monto: 0,
      interes: 0,
      saldo: 0,
    }
    actual.deudas += 1
    actual.monto += deuda.monto
    actual.interes += deuda.interes
    actual.saldo += deuda.saldo
    grupos.set(deuda.predioId, actual)
  }
  return [...grupos.values()].sort(
    (a, b) =>
      a.centro.localeCompare(b.centro, 'es') ||
      a.calle.localeCompare(b.calle, 'es') ||
      a.usuario.localeCompare(b.usuario, 'es') ||
      a.predio.localeCompare(b.predio, 'es'),
  )
}

export type FilaGrupo = {
  id: string
  etiquetas: string[]
  usuarios: number
  predios: number
  deudas: number
  monto: number
  interes: number
  saldo: number
}

function agrupar(
  deudas: DeudaReporte[],
  clave: (deuda: DeudaReporte) => { id: string; etiquetas: string[] },
  comparar: (a: FilaGrupo, b: FilaGrupo) => number,
) {
  const grupos = new Map<
    string,
    {
      id: string
      etiquetas: string[]
      usuarios: Set<string>
      predios: Set<string>
      deudas: number
      monto: number
      interes: number
      saldo: number
    }
  >()
  for (const deuda of deudas) {
    const { id, etiquetas } = clave(deuda)
    const actual = grupos.get(id) ?? {
      id,
      etiquetas,
      usuarios: new Set<string>(),
      predios: new Set<string>(),
      deudas: 0,
      monto: 0,
      interes: 0,
      saldo: 0,
    }
    actual.usuarios.add(deuda.usuarioId || deuda.usuario)
    actual.predios.add(deuda.predioId)
    actual.deudas += 1
    actual.monto += deuda.monto
    actual.interes += deuda.interes
    actual.saldo += deuda.saldo
    grupos.set(id, actual)
  }
  return [...grupos.values()]
    .map((grupo) => ({
      id: grupo.id,
      etiquetas: grupo.etiquetas,
      usuarios: grupo.usuarios.size,
      predios: grupo.predios.size,
      deudas: grupo.deudas,
      monto: grupo.monto,
      interes: grupo.interes,
      saldo: grupo.saldo,
    }))
    .sort(comparar)
}

export function filasPorCalle(deudas: DeudaReporte[]) {
  return agrupar(
    deudas,
    (deuda) => ({
      id: `${deuda.centroId}|${deuda.calleId || deuda.calle}`,
      etiquetas: [deuda.centro, deuda.calle],
    }),
    (a, b) => a.etiquetas[0].localeCompare(b.etiquetas[0], 'es') || a.etiquetas[1].localeCompare(b.etiquetas[1], 'es'),
  )
}

export function filasPorAnio(deudas: DeudaReporte[]) {
  return agrupar(
    deudas,
    (deuda) => ({ id: String(deuda.anio), etiquetas: [String(deuda.anio)] }),
    (a, b) => Number(b.etiquetas[0]) - Number(a.etiquetas[0]),
  )
}

export type FilaMoroso = {
  id: string
  centro: string
  calle: string
  usuario: string
  predio: string
  meses: number
  periodos: string
  monto: number
  interes: number
  saldo: number
}

export function filasMorosos(deudas: DeudaReporte[]): FilaMoroso[] {
  const grupos = new Map<
    string,
    {
      id: string
      centro: string
      calle: string
      usuario: string
      predio: string
      periodos: Map<string, { anio: number; mes: number }>
      monto: number
      interes: number
      saldo: number
    }
  >()
  for (const deuda of deudas) {
    const actual = grupos.get(deuda.predioId) ?? {
      id: deuda.predioId,
      centro: deuda.centro,
      calle: deuda.calle,
      usuario: deuda.usuario,
      predio: deuda.predio,
      periodos: new Map(),
      monto: 0,
      interes: 0,
      saldo: 0,
    }
    actual.periodos.set(`${deuda.anio}-${deuda.mes}`, { anio: deuda.anio, mes: deuda.mes })
    actual.monto += deuda.monto
    actual.interes += deuda.interes
    actual.saldo += deuda.saldo
    grupos.set(deuda.predioId, actual)
  }
  return [...grupos.values()]
    .map((grupo) => {
      const periodos = [...grupo.periodos.values()].sort((a, b) => a.anio - b.anio || a.mes - b.mes)
      return {
        id: grupo.id,
        centro: grupo.centro,
        calle: grupo.calle,
        usuario: grupo.usuario,
        predio: grupo.predio,
        meses: periodos.length,
        periodos: periodos.map((periodo) => `${mesNombre(periodo.mes)} ${periodo.anio}`).join(', '),
        monto: grupo.monto,
        interes: grupo.interes,
        saldo: grupo.saldo,
      }
    })
    .sort(
      (a, b) =>
        b.meses - a.meses ||
        a.centro.localeCompare(b.centro, 'es') ||
        a.calle.localeCompare(b.calle, 'es') ||
        a.usuario.localeCompare(b.usuario, 'es'),
    )
}

export function filasPorTipo(deudas: DeudaReporte[]) {
  return agrupar(
    deudas,
    (deuda) => ({ id: deuda.servicio, etiquetas: [deuda.servicio] }),
    (a, b) => a.etiquetas[0].localeCompare(b.etiquetas[0], 'es'),
  )
}

export function totales(deudas: DeudaReporte[]) {
  return deudas.reduce(
    (suma, deuda) => {
      suma.usuarios.add(deuda.usuarioId || deuda.usuario)
      suma.predios.add(deuda.predioId)
      suma.deudas += 1
      suma.monto += deuda.monto
      suma.interes += deuda.interes
      suma.saldo += deuda.saldo
      return suma
    },
    {
      usuarios: new Set<string>(),
      predios: new Set<string>(),
      deudas: 0,
      monto: 0,
      interes: 0,
      saldo: 0,
    },
  )
}
