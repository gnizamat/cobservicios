import { supabase } from '@/shared/lib/supabase'

export type DeudaReporte = {
  id: string
  anio: number
  mes: number
  concepto: string
  servicio: string
  monto: number
  interes: number
  saldo: number
  predioId: string
  predio: string
  usuarioId: string
  usuario: string
  centroId: string
  centro: string
  calleId: string
  calle: string
}

export type FiltrosReporteDeudas = {
  centros: Array<{ id: string; nombre: string }>
  calles: Array<{ id: string; nombre: string; centroId: string | null }>
  anios: number[]
}

type UsuarioRow = {
  id: string
  nombres: string
  apellido_paterno: string
  apellido_materno: string
  tipo_persona: string
}

type PredioRow = {
  id: string
  nombre: string
  numero: string
  manzana: string
  lote: string
  sector_id: string | null
  calle_id: string | null
  sector: { nombre: string } | { nombre: string }[] | null
  calle: { nombre: string } | { nombre: string }[] | null
  usuario: UsuarioRow | UsuarioRow[] | null
}

type DeudaRow = {
  id: string
  anio: number
  mes: number
  monto: number | string
  interes: number | string
  saldo: number | string
  concepto: string
  servicio: { nombre: string } | { nombre: string }[] | null
  predio: PredioRow | PredioRow[] | null
}

const SELECT = `
  id, anio, mes, monto, interes, saldo, concepto,
  servicio:cat_tipos_servicio(nombre),
  predio:pad_predios(
    id, nombre, numero, manzana, lote, sector_id, calle_id,
    sector:cat_sectores(nombre),
    calle:cat_calles(nombre),
    usuario:pad_usuarios(id, nombres, apellido_paterno, apellido_materno, tipo_persona)
  )
`

function uno<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function titular(usuario: UsuarioRow | null) {
  if (!usuario) return 'Sin titular'
  if (usuario.tipo_persona !== 'natural') return usuario.nombres || 'Sin titular'
  const apellidos = [usuario.apellido_paterno, usuario.apellido_materno].filter(Boolean).join(' ')
  if (!apellidos) return usuario.nombres || 'Sin titular'
  return usuario.nombres ? `${apellidos}, ${usuario.nombres}` : apellidos
}

function predioTexto(predio: PredioRow) {
  const partes = [
    predio.nombre,
    predio.numero ? `N° ${predio.numero}` : '',
    predio.manzana ? `Mz ${predio.manzana}` : '',
    predio.lote ? `Lt ${predio.lote}` : '',
  ].filter(Boolean)
  return partes.join(' · ')
}

function aDeuda(row: DeudaRow): DeudaReporte | null {
  const predio = uno(row.predio)
  if (!predio) return null
  const usuario = uno(predio.usuario)
  const sector = uno(predio.sector)
  const calle = uno(predio.calle)
  const servicio = uno(row.servicio)
  return {
    id: row.id,
    anio: row.anio,
    mes: row.mes,
    concepto: row.concepto,
    servicio: servicio?.nombre ?? 'Servicio',
    monto: Number(row.monto),
    interes: Number(row.interes),
    saldo: Number(row.saldo),
    predioId: predio.id,
    predio: predioTexto(predio),
    usuarioId: usuario?.id ?? '',
    usuario: titular(usuario),
    centroId: predio.sector_id ?? '',
    centro: sector?.nombre ?? 'Sin centro poblado',
    calleId: predio.calle_id ?? '',
    calle: calle?.nombre ?? 'Sin calle',
  }
}

export async function listDeudasReporte(): Promise<DeudaReporte[]> {
  const filas: DeudaReporte[] = []
  const pagina = 1000
  for (let desde = 0; desde < 20000; desde += pagina) {
    const { data, error } = await supabase
      .from('fac_deudas_anteriores')
      .select(SELECT)
      .gt('saldo', 0)
      .order('anio', { ascending: false })
      .order('mes', { ascending: true })
      .range(desde, desde + pagina - 1)
    if (error) throw new Error(error.message)
    const lote = ((data ?? []) as DeudaRow[]).flatMap((row) => {
      const deuda = aDeuda(row)
      return deuda ? [deuda] : []
    })
    filas.push(...lote)
    if ((data ?? []).length < pagina) break
  }
  return filas
}

export async function listFiltrosReporteDeudas(): Promise<FiltrosReporteDeudas> {
  const [centros, calles, tarifas] = await Promise.all([
    supabase.from('cat_sectores').select('id, nombre').eq('activo', true).order('nombre'),
    supabase.from('cat_calles').select('id, nombre, sector_id').order('nombre'),
    supabase.from('cat_tarifas').select('anio').order('anio', { ascending: false }),
  ])
  if (centros.error) throw new Error(centros.error.message)
  if (calles.error) throw new Error(calles.error.message)
  if (tarifas.error) throw new Error(tarifas.error.message)
  return {
    centros: centros.data ?? [],
    calles: (calles.data ?? []).map((calle) => ({
      id: calle.id,
      nombre: calle.nombre,
      centroId: calle.sector_id,
    })),
    anios: [...new Set((tarifas.data ?? []).map((tarifa) => tarifa.anio))],
  }
}
