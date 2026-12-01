import type { ConsumoMes } from '@/modules/facturacion/types'

export const COLORES_CONSUMO = ['#1d4f9c', '#0f766e', '#c2410c', '#7c3aed', '#be123c', '#15803d']

interface LecturaConsumo {
  anio: number
  mes: number
  volumen_m3: number
  fecha_lectura: string
}

export function consumosUltimosMeses(anio: number, mes: number, lecturas: LecturaConsumo[], cantidad = 6): ConsumoMes[] {
  const porPeriodo = new Map<string, number>()
  const ordenadas = [...lecturas].sort((a, b) => a.fecha_lectura.localeCompare(b.fecha_lectura))
  for (const lectura of ordenadas) {
    porPeriodo.set(`${lectura.anio}-${lectura.mes}`, Number(lectura.volumen_m3))
  }

  const periodos: ConsumoMes[] = []
  let cursorAnio = anio
  let cursorMes = mes
  for (let index = 0; index < cantidad; index += 1) {
    periodos.push({
      anio: cursorAnio,
      mes: cursorMes,
      volumen: porPeriodo.get(`${cursorAnio}-${cursorMes}`) ?? 0,
    })
    cursorMes -= 1
    if (cursorMes < 1) {
      cursorMes = 12
      cursorAnio -= 1
    }
  }
  return periodos.reverse()
}
