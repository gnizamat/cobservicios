import { asHidrometriaError } from '@/modules/lecturas/api/errors'
import { supabase } from '@/shared/lib/supabase'

export interface FiltroReporteLectura {
  anio: number
  mes: number | null
  sectorId: string | null
  calleId: string | null
}

export interface LecturaReporte {
  id: string
  anio: number
  mes: number
  fecha: string
  centro: string
  calle: string
  predio: string
  numeroPredio: string
  usuario: string
  servicio: string
  lectura: number
  volumen: number
}

const SELECT_REPORTE =
  'id, anio, mes, fecha_lectura, lectura_m3, volumen_m3, servicio:cat_tipos_servicio(nombre), predio:pad_predios!inner(nombre, numero, sector:cat_sectores(nombre), calle:cat_calles(nombre), usuario:pad_usuarios(nombres, apellido_paterno, apellido_materno))'

export async function listLecturasReporte(filtros: FiltroReporteLectura): Promise<LecturaReporte[]> {
  let consulta = supabase.from('hid_lecturas').select(SELECT_REPORTE).eq('anio', filtros.anio).order('fecha_lectura', { ascending: false })
  if (filtros.mes) consulta = consulta.eq('mes', filtros.mes)
  if (filtros.sectorId) consulta = consulta.eq('predio.sector_id', filtros.sectorId)
  if (filtros.calleId) consulta = consulta.eq('predio.calle_id', filtros.calleId)

  const filas: LecturaReporte[] = []
  const tamano = 1000
  for (let desde = 0; ; desde += tamano) {
    const { data, error } = await consulta.range(desde, desde + tamano - 1)
    if (error) throw asHidrometriaError(error)
    for (const row of data ?? []) filas.push(mapFila(row))
    if ((data ?? []).length < tamano) return filas
  }
}

function mapFila(row: {
  id: string
  anio: number
  mes: number
  fecha_lectura: string
  lectura_m3: number
  volumen_m3: number
  servicio: { nombre: string } | { nombre: string }[] | null
  predio: PredioLectura | PredioLectura[] | null
}): LecturaReporte {
  const predio = primero(row.predio)
  const usuario = primero(predio?.usuario ?? null)
  const nombre = [usuario?.apellido_paterno, usuario?.apellido_materno, usuario?.nombres]
    .map((parte) => parte?.trim())
    .filter(Boolean)
    .join(' ')
  return {
    id: row.id,
    anio: row.anio,
    mes: row.mes,
    fecha: row.fecha_lectura,
    centro: primero(predio?.sector ?? null)?.nombre ?? '',
    calle: primero(predio?.calle ?? null)?.nombre ?? '',
    predio: predio?.nombre ?? '',
    numeroPredio: predio?.numero ?? '',
    usuario: nombre,
    servicio: primero(row.servicio)?.nombre ?? '',
    lectura: Number(row.lectura_m3),
    volumen: Number(row.volumen_m3),
  }
}

interface PredioLectura {
  nombre: string
  numero: string
  sector: { nombre: string } | { nombre: string }[] | null
  calle: { nombre: string } | { nombre: string }[] | null
  usuario: UsuarioLectura | UsuarioLectura[] | null
}

interface UsuarioLectura {
  nombres: string
  apellido_paterno: string
  apellido_materno: string
}

function primero<T>(valor: T | T[] | null | undefined): T | null {
  if (valor == null) return null
  return Array.isArray(valor) ? (valor[0] ?? null) : valor
}
