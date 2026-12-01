import { asFacturacionError } from '@/modules/facturacion/api/errors'
import { supabase } from '@/shared/lib/supabase'

export interface FiltroReporteFacturacion {
  anio: number
  mes: number | null
  sectorId: string | null
  calleId: string | null
  cajaId: string | null
}

export interface FacturacionReporte {
  id: string
  numero: string
  caja: string
  centro: string
  predio: string
  numeroPredio: string
  usuario: string
  deudas: number
  monto: number
  fecha: string
  anio: number
  mes: number
}

const SELECT_REPORTE =
  'id, numero, anio, mes, monto_total, fecha, caja:cob_cajas!inner(nombre), predio:pad_predios!inner(nombre, numero, sector_id, sector:cat_sectores(nombre), usuario:pad_usuarios(nombres, apellido_paterno, apellido_materno)), detalle:fac_facturacion_detalle(id)'

export async function listFacturacionesReporte(
  filtros: FiltroReporteFacturacion,
): Promise<FacturacionReporte[]> {
  let consulta = supabase
    .from('fac_facturaciones')
    .select(SELECT_REPORTE)
    .eq('anio', filtros.anio)
    .eq('estado', 'generada')
    .order('numero')
  if (filtros.mes) consulta = consulta.eq('mes', filtros.mes)
  if (filtros.cajaId) consulta = consulta.eq('caja_id', filtros.cajaId)
  if (filtros.sectorId) consulta = consulta.eq('predio.sector_id', filtros.sectorId)
  if (filtros.calleId) consulta = consulta.eq('predio.calle_id', filtros.calleId)

  const filas: FacturacionReporte[] = []
  const tamano = 1000
  for (let desde = 0; ; desde += tamano) {
    const { data, error } = await consulta.range(desde, desde + tamano - 1)
    if (error) throw asFacturacionError(error)
    for (const row of data ?? []) filas.push(mapFila(row))
    if ((data ?? []).length < tamano) return filas
  }
}

function mapFila(row: {
  id: string
  numero: string
  anio: number
  mes: number
  monto_total: number
  fecha: string
  caja: { nombre: string } | { nombre: string }[] | null
  predio: PredioReporte | PredioReporte[] | null
  detalle: Array<{ id: string }> | null
}): FacturacionReporte {
  const predio = primero(row.predio)
  const usuario = primero(predio?.usuario ?? null)
  const nombre = [usuario?.apellido_paterno, usuario?.apellido_materno, usuario?.nombres]
    .map((parte) => parte?.trim())
    .filter(Boolean)
    .join(' ')
  return {
    id: row.id,
    numero: row.numero,
    caja: primero(row.caja)?.nombre ?? '',
    centro: primero(predio?.sector ?? null)?.nombre ?? '',
    predio: predio?.nombre ?? '',
    numeroPredio: predio?.numero ?? '',
    usuario: nombre,
    deudas: row.detalle?.length ?? 0,
    monto: Number(row.monto_total),
    fecha: row.fecha,
    anio: row.anio,
    mes: row.mes,
  }
}

interface PredioReporte {
  nombre: string
  numero: string
  sector_id: string | null
  sector: { nombre: string } | { nombre: string }[] | null
  usuario: UsuarioReporte | UsuarioReporte[] | null
}

interface UsuarioReporte {
  nombres: string
  apellido_paterno: string
  apellido_materno: string
}

function primero<T>(valor: T | T[] | null | undefined): T | null {
  if (valor == null) return null
  return Array.isArray(valor) ? (valor[0] ?? null) : valor
}
