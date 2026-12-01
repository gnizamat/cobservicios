import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText, Printer } from 'lucide-react'
import { Button, Icon, Select } from '@/design-system/atoms'
import { AppShell } from '@/design-system/templates'
import { useCajas, useTerritorioCobranza, type CajaCobranza } from '@/modules/cobranza/api'
import { etiquetaCaja, formatMoney } from '@/modules/cobranza/labels'
import { listRecibosPeriodo, useTarifasFacturacion } from '@/modules/facturacion/api'
import { MESES, mesLabel } from '@/modules/facturacion/labels'
import { listFacturacionesReporte } from '@/modules/reportes/api/facturaciones-reporte-api'
import { descargarExcel } from '@/modules/reportes/lib/deudas-excel'
import { descargarPdfDeudas } from '@/modules/reportes/lib/deudas-pdf'
import {
  filasDetalleFactura,
  filasResumenFactura,
  totalesFactura,
  type FilaDetalleFactura,
  type FilaResumenFactura,
  type VistaFacturacion,
} from '@/modules/reportes/lib/facturaciones-vista'
import { imprimirRecibosMasivos } from '@/modules/reportes/lib/imprimir-recibos'
import { cn } from '@/shared/lib/utils'

const vistas: Array<{ id: VistaFacturacion; label: string }> = [
  { id: 'detalle', label: 'Detalle de facturaciones' },
  { id: 'resumen', label: 'Resumen de facturaciones' },
]

export function FacturacionesReportePage() {
  const hoy = new Date()
  const [vista, setVista] = useState<VistaFacturacion>('detalle')
  const [centroId, setCentroId] = useState('all')
  const [calleId, setCalleId] = useState('all')
  const [cajaId, setCajaId] = useState('all')
  const [anio, setAnio] = useState(String(hoy.getFullYear()))
  const [mes, setMes] = useState(String(hoy.getMonth() + 1))
  const [imprimiendo, setImprimiendo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const territorio = useTerritorioCobranza()
  const cajas = useCajas()
  const tarifas = useTarifasFacturacion()
  const cajasVisibles = useMemo(() => cajasDelCentro(cajas.data ?? [], centroId), [cajas.data, centroId])
  const callesVisibles = useMemo(
    () => callesDelCentro(territorio.data?.calles ?? [], centroId),
    [territorio.data?.calles, centroId],
  )
  const cajaActiva = cajaEnLista(cajasVisibles, cajaId)
  const calleActiva = calleEnLista(callesVisibles, calleId)
  const anioNumero = Number(anio)
  const mesNumero = mes === 'all' ? null : Number(mes)
  const facturas = useQuery({
    queryKey: ['reportes', 'facturaciones', anioNumero, mesNumero, centroId, calleActiva, cajaActiva],
    queryFn: () =>
      listFacturacionesReporte({
        anio: anioNumero,
        mes: mesNumero,
        sectorId: centroId === 'all' ? null : centroId,
        calleId: calleActiva === 'all' ? null : calleActiva,
        cajaId: cajaActiva === 'all' ? null : cajaActiva,
      }),
  })
  const detalle = useMemo(() => filasDetalleFactura(facturas.data ?? []), [facturas.data])
  const resumen = useMemo(() => filasResumenFactura(facturas.data ?? []), [facturas.data])
  const suma = useMemo(() => totalesFactura(facturas.data ?? []), [facturas.data])
  const filas = vista === 'detalle' ? detalle.length : resumen.length
  const anios = aniosDisponibles(tarifas.data ?? [], hoy.getFullYear())
  const subtitulo = textoFiltros(
    territorio.data?.sectores ?? [],
    callesVisibles,
    cajasVisibles,
    centroId,
    calleActiva,
    cajaActiva,
    anioNumero,
    mesNumero,
  )
  const paquete = paqueteFactura(vista, detalle, resumen)

  function exportarExcel() {
    descargarExcel(paquete.archivo, `${paquete.titulo}. ${subtitulo}`, paquete.columnas, paquete.celdas, 'Facturaciones')
  }

  function exportarPdf() {
    descargarPdfDeudas(paquete.archivo, paquete.titulo, subtitulo, paquete.columnas, paquete.pdf, paquete.anchos)
  }

  async function imprimirMes() {
    if (mesNumero == null || imprimiendo) return
    setImprimiendo(true)
    setAviso(null)
    try {
      const recibos = await listRecibosPeriodo({
        anio: anioNumero,
        mes: mesNumero,
        sectorId: centroId === 'all' ? null : centroId,
        calleId: calleActiva === 'all' ? null : calleActiva,
        cajaId: cajaActiva === 'all' ? null : cajaActiva,
      })
      if (recibos.length === 0) {
        setAviso('No hay recibos para imprimir en ese mes.')
        return
      }
      imprimirRecibosMasivos(recibos, `Recibos ${mesLabel(mesNumero)} ${anioNumero}`)
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'No se pudieron preparar los recibos.')
    } finally {
      setImprimiendo(false)
    }
  }

  return (
    <AppShell className="max-w-none">
      <header className="mb-4 space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">Facturaciones</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Detalle y resumen de las facturaciones generadas. Filtrá por caja, centro poblado, calle, año y mes, e imprimí los recibos del mes.
        </p>
      </header>
      <SelectorVista vista={vista} onChange={setVista} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Campo
          label="Caja"
          value={cajaActiva}
          onChange={setCajaId}
          options={[
            { value: 'all', label: 'Todas las cajas' },
            ...cajasVisibles.map((caja) => ({
              value: caja.id,
              label: etiquetaCaja(caja.nombre, caja.sector, caja.usuario),
            })),
          ]}
        />
        <Campo
          label="Centro poblado"
          value={centroId}
          onChange={(valor) => {
            setCentroId(valor)
            setCalleId('all')
            setCajaId('all')
          }}
          options={[
            { value: 'all', label: 'Todos los centros poblados' },
            ...(territorio.data?.sectores ?? []).map((centro) => ({ value: centro.id, label: centro.nombre })),
          ]}
        />
        <Campo
          label="Calle"
          value={calleActiva}
          onChange={setCalleId}
          options={[
            { value: 'all', label: 'Todas las calles' },
            ...callesVisibles.map((calle) => ({ value: calle.id, label: calle.nombre })),
          ]}
        />
        <Campo
          label="Año"
          value={anio}
          onChange={setAnio}
          options={anios.map((valor) => ({ value: String(valor), label: String(valor) }))}
        />
        <Campo
          label="Mes de facturación"
          value={mes}
          onChange={setMes}
          options={[{ value: 'all', label: 'Todos los meses' }, ...MESES.map((item) => ({ value: item.value, label: item.label }))]}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={filas === 0} onClick={exportarExcel}>
            <Icon icon={FileSpreadsheet} size={16} />
            Excel
          </Button>
          <Button type="button" variant="secondary" disabled={filas === 0} onClick={exportarPdf}>
            <Icon icon={FileText} size={16} />
            PDF
          </Button>
          <Button
            type="button"
            disabled={mesNumero == null || filas === 0 || imprimiendo}
            title={mesNumero == null ? 'Elegí un mes de facturación para imprimir los recibos' : 'Imprimir los recibos de ese mes'}
            onClick={() => void imprimirMes()}
          >
            <Icon icon={Printer} size={16} />
            {imprimiendo ? 'Preparando recibos…' : 'Imprimir recibos'}
          </Button>
        </div>
      </div>
      {aviso ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
      <section className="rounded-2xl border border-border bg-card" aria-label="Vista previa">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Vista previa</h2>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        <Cuerpo
          cargando={alguna(facturas.isLoading, territorio.isLoading, cajas.isLoading, tarifas.isLoading)}
          error={alguna(facturas.isError, territorio.isError, cajas.isError)}
          hayFilas={filas > 0}
          suma={suma}
        >
          <VistaTablas vista={vista} detalle={detalle} resumen={resumen} />
        </Cuerpo>
      </section>
    </AppShell>
  )
}

function Campo({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
}) {
  return (
    <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="h-8 text-sm text-foreground">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  )
}

function SelectorVista({ vista, onChange }: { vista: VistaFacturacion; onChange: (vista: VistaFacturacion) => void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {vistas.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={vista === item.id}
          onClick={() => onChange(item.id)}
          className={cn(
            'rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground',
            vista === item.id && 'bg-secondary font-medium text-foreground',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

function Cuerpo({
  cargando,
  error,
  hayFilas,
  suma,
  children,
}: {
  cargando: boolean
  error: boolean
  hayFilas: boolean
  suma: { facturas: number; monto: number }
  children: ReactNode
}) {
  if (cargando) return <p className="px-4 py-6 text-sm text-muted-foreground">Cargando facturaciones…</p>
  if (error) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-destructive">
        No se pudo cargar el reporte de facturaciones.
      </p>
    )
  }
  if (!hayFilas) {
    return <p className="px-4 py-6 text-sm text-muted-foreground">No hay facturaciones generadas con esos filtros.</p>
  }
  return (
    <>
      {children}
      <dl className="grid gap-3 border-t border-border px-4 py-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Facturaciones</dt>
          <dd className="font-medium tabular-nums">{suma.facturas}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Monto</dt>
          <dd className="font-medium tabular-nums">{formatMoney(suma.monto)}</dd>
        </div>
      </dl>
    </>
  )
}

function VistaTablas({
  vista,
  detalle,
  resumen,
}: {
  vista: VistaFacturacion
  detalle: FilaDetalleFactura[]
  resumen: FilaResumenFactura[]
}) {
  if (vista === 'detalle') return <TablaDetalle filas={detalle} />
  return <TablaResumen filas={resumen} />
}

function TablaDetalle({ filas }: { filas: FilaDetalleFactura[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[64rem] whitespace-nowrap text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Número', 'Periodo', 'Caja', 'Centro poblado', 'Predio', 'Usuario', 'Deudas', 'Monto', 'Fecha'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.numero}</td>
              <td className="px-3 py-2">{fila.periodo}</td>
              <td className="px-3 py-2">{fila.caja}</td>
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.deudas}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.monto)}</td>
              <td className="px-3 py-2 tabular-nums">{fila.fecha}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaResumen({ filas }: { filas: FilaResumenFactura[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] whitespace-nowrap text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Caja', 'Centro poblado', 'Facturaciones', 'Monto'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.caja}</td>
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.facturas}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.monto)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function paqueteFactura(vista: VistaFacturacion, detalle: FilaDetalleFactura[], resumen: FilaResumenFactura[]) {
  if (vista === 'detalle') {
    return {
      archivo: 'facturaciones-detalle',
      titulo: 'Facturaciones detalladas',
      columnas: ['Número', 'Periodo', 'Caja', 'Centro poblado', 'Predio', 'Usuario', 'Deudas', 'Monto', 'Fecha'],
      anchos: [28, 28, 36, 36, 32, 48, 18, 24, 22],
      celdas: detalle.map((fila) => [fila.numero, fila.periodo, fila.caja, fila.centro, fila.predio, fila.usuario, fila.deudas, fila.monto, fila.fecha]),
      pdf: detalle.map((fila) => [fila.numero, fila.periodo, fila.caja, fila.centro, fila.predio, fila.usuario, String(fila.deudas), formatMoney(fila.monto), fila.fecha]),
    }
  }
  return {
    archivo: 'facturaciones-resumen',
    titulo: 'Resumen de facturaciones',
    columnas: ['Caja', 'Centro poblado', 'Facturaciones', 'Monto'],
    anchos: [80, 80, 50, 67],
    celdas: resumen.map((fila) => [fila.caja, fila.centro, fila.facturas, fila.monto]),
    pdf: resumen.map((fila) => [fila.caja, fila.centro, String(fila.facturas), formatMoney(fila.monto)]),
  }
}

function textoFiltros(
  centros: Array<{ id: string; nombre: string }>,
  calles: Array<{ id: string; nombre: string }>,
  cajas: CajaCobranza[],
  centroId: string,
  calleId: string,
  cajaId: string,
  anio: number,
  mes: number | null,
) {
  const centro = centros.find((item) => item.id === centroId)?.nombre ?? 'Todos'
  const calle = calles.find((item) => item.id === calleId)?.nombre ?? 'Todas'
  const caja = cajas.find((item) => item.id === cajaId)?.nombre ?? 'Todas'
  const periodo = mes == null ? `Año ${anio}` : `${mesLabel(mes)} ${anio}`
  return `Caja: ${caja} · Centro poblado: ${centro} · Calle: ${calle} · ${periodo}`
}

function aniosDisponibles(tarifas: Array<{ anio: number }>, actual: number) {
  return [...new Set([actual, ...tarifas.map((tarifa) => tarifa.anio)])].sort((a, b) => b - a)
}

function callesDelCentro(calles: Array<{ id: string; nombre: string; sector_id: string }>, centroId: string) {
  if (centroId === 'all') return calles
  return calles.filter((calle) => calle.sector_id === centroId)
}

function calleEnLista(calles: Array<{ id: string }>, calleId: string) {
  return calles.some((calle) => calle.id === calleId) ? calleId : 'all'
}

function cajasDelCentro(cajas: CajaCobranza[], centroId: string) {
  if (centroId === 'all') return cajas
  return cajas.filter((caja) => caja.sectorId == null || caja.sectorId === centroId)
}

function cajaEnLista(cajas: CajaCobranza[], cajaId: string) {
  return cajas.some((caja) => caja.id === cajaId) ? cajaId : 'all'
}

function alguna(...flags: boolean[]) {
  return flags.some(Boolean)
}
