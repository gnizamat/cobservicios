import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { Button, Icon, Select } from '@/design-system/atoms'
import { AppShell } from '@/design-system/templates'
import { useTarifasFacturacion } from '@/modules/facturacion/api'
import { MESES, mesLabel } from '@/modules/facturacion/labels'
import { useTerritorioLectura } from '@/modules/lecturas/api'
import { formatVolume } from '@/modules/lecturas/labels'
import { listLecturasReporte } from '@/modules/reportes/api/lecturas-reporte-api'
import { descargarExcel } from '@/modules/reportes/lib/deudas-excel'
import { descargarPdfDeudas } from '@/modules/reportes/lib/deudas-pdf'
import {
  filasDetalleLectura,
  filasResumenLectura,
  totalesLectura,
  type FilaDetalleLectura,
  type FilaResumenLectura,
  type VistaLectura,
} from '@/modules/reportes/lib/lecturas-vista'
import { cn } from '@/shared/lib/utils'

const vistas: Array<{ id: VistaLectura; label: string }> = [
  { id: 'detalle', label: 'Detalle de lecturas' },
  { id: 'resumen', label: 'Resumen de lecturas' },
]

export function LecturasReportePage() {
  const hoy = new Date()
  const [vista, setVista] = useState<VistaLectura>('detalle')
  const [centroId, setCentroId] = useState('all')
  const [calleId, setCalleId] = useState('all')
  const [anio, setAnio] = useState(String(hoy.getFullYear()))
  const [mes, setMes] = useState(String(hoy.getMonth() + 1))
  const territorio = useTerritorioLectura()
  const tarifas = useTarifasFacturacion()
  const callesVisibles = useMemo(
    () => callesDelCentro(territorio.data?.calles ?? [], centroId),
    [territorio.data?.calles, centroId],
  )
  const calleActiva = calleEnLista(callesVisibles, calleId)
  const anioNumero = Number(anio)
  const mesNumero = mes === 'all' ? null : Number(mes)
  const lecturas = useQuery({
    queryKey: ['reportes', 'lecturas', anioNumero, mesNumero, centroId, calleActiva],
    queryFn: () =>
      listLecturasReporte({
        anio: anioNumero,
        mes: mesNumero,
        sectorId: centroId === 'all' ? null : centroId,
        calleId: calleActiva === 'all' ? null : calleActiva,
      }),
  })
  const detalle = useMemo(() => filasDetalleLectura(lecturas.data ?? []), [lecturas.data])
  const resumen = useMemo(() => filasResumenLectura(lecturas.data ?? []), [lecturas.data])
  const suma = useMemo(() => totalesLectura(lecturas.data ?? []), [lecturas.data])
  const filas = vista === 'detalle' ? detalle.length : resumen.length
  const anios = aniosDisponibles(tarifas.data ?? [], hoy.getFullYear())
  const subtitulo = textoFiltros(territorio.data?.sectores ?? [], callesVisibles, centroId, calleActiva, anioNumero, mesNumero)
  const paquete = paqueteLectura(vista, detalle, resumen)

  function exportarExcel() {
    descargarExcel(paquete.archivo, `${paquete.titulo}. ${subtitulo}`, paquete.columnas, paquete.celdas, 'Lecturas')
  }

  function exportarPdf() {
    descargarPdfDeudas(paquete.archivo, paquete.titulo, subtitulo, paquete.columnas, paquete.pdf, paquete.anchos)
  }

  return (
    <AppShell className="max-w-none">
      <header className="mb-4 space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">Lecturas</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Detalle y resumen de las lecturas registradas. Filtrá por centro poblado, calle, año y mes.
        </p>
      </header>
      <SelectorVista vista={vista} onChange={setVista} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Campo
          label="Centro poblado"
          value={centroId}
          onChange={(valor) => {
            setCentroId(valor)
            setCalleId('all')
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
          label="Mes"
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
        </div>
      </div>
      <section className="rounded-2xl border border-border bg-card" aria-label="Vista previa">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Vista previa</h2>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        <Cuerpo
          cargando={alguna(lecturas.isLoading, territorio.isLoading, tarifas.isLoading)}
          error={alguna(lecturas.isError, territorio.isError)}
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

function SelectorVista({ vista, onChange }: { vista: VistaLectura; onChange: (vista: VistaLectura) => void }) {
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
  suma: { lecturas: number; volumen: number }
  children: ReactNode
}) {
  if (cargando) return <p className="px-4 py-6 text-sm text-muted-foreground">Cargando lecturas…</p>
  if (error) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-destructive">
        No se pudo cargar el reporte de lecturas.
      </p>
    )
  }
  if (!hayFilas) {
    return <p className="px-4 py-6 text-sm text-muted-foreground">No hay lecturas registradas con esos filtros.</p>
  }
  return (
    <>
      {children}
      <dl className="grid gap-3 border-t border-border px-4 py-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Lecturas</dt>
          <dd className="font-medium tabular-nums">{suma.lecturas}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Volumen</dt>
          <dd className="font-medium tabular-nums">{formatVolume(suma.volumen)} m³</dd>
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
  vista: VistaLectura
  detalle: FilaDetalleLectura[]
  resumen: FilaResumenLectura[]
}) {
  if (vista === 'detalle') return <TablaDetalle filas={detalle} />
  return <TablaResumen filas={resumen} />
}

function TablaDetalle({ filas }: { filas: FilaDetalleLectura[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[72rem] whitespace-nowrap text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Periodo', 'Fecha', 'Centro poblado', 'Calle', 'Predio', 'Usuario', 'Servicio', 'Lectura m³', 'Volumen m³'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.periodo}</td>
              <td className="px-3 py-2 tabular-nums">{fila.fecha}</td>
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2">{fila.servicio}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatVolume(fila.lectura)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatVolume(fila.volumen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaResumen({ filas }: { filas: FilaResumenLectura[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] whitespace-nowrap text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Centro poblado', 'Calle', 'Lecturas', 'Volumen m³'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.lecturas}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatVolume(fila.volumen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function paqueteLectura(vista: VistaLectura, detalle: FilaDetalleLectura[], resumen: FilaResumenLectura[]) {
  if (vista === 'detalle') {
    return {
      archivo: 'lecturas-detalle',
      titulo: 'Lecturas detalladas',
      columnas: ['Periodo', 'Fecha', 'Centro poblado', 'Calle', 'Predio', 'Usuario', 'Servicio', 'Lectura m³', 'Volumen m³'],
      anchos: [28, 22, 36, 40, 28, 42, 28, 26, 27],
      celdas: detalle.map((fila) => [fila.periodo, fila.fecha, fila.centro, fila.calle, fila.predio, fila.usuario, fila.servicio, fila.lectura, fila.volumen]),
      pdf: detalle.map((fila) => [fila.periodo, fila.fecha, fila.centro, fila.calle, fila.predio, fila.usuario, fila.servicio, formatVolume(fila.lectura), formatVolume(fila.volumen)]),
    }
  }
  return {
    archivo: 'lecturas-resumen',
    titulo: 'Resumen de lecturas',
    columnas: ['Centro poblado', 'Calle', 'Lecturas', 'Volumen m³'],
    anchos: [80, 90, 40, 67],
    celdas: resumen.map((fila) => [fila.centro, fila.calle, fila.lecturas, fila.volumen]),
    pdf: resumen.map((fila) => [fila.centro, fila.calle, String(fila.lecturas), formatVolume(fila.volumen)]),
  }
}

function textoFiltros(
  centros: Array<{ id: string; nombre: string }>,
  calles: Array<{ id: string; nombre: string }>,
  centroId: string,
  calleId: string,
  anio: number,
  mes: number | null,
) {
  const centro = centros.find((item) => item.id === centroId)?.nombre ?? 'Todos'
  const calle = calles.find((item) => item.id === calleId)?.nombre ?? 'Todas'
  const periodo = mes == null ? `Año ${anio}` : `${mesLabel(mes)} ${anio}`
  return `Centro poblado: ${centro} · Calle: ${calle} · ${periodo}`
}

function aniosDisponibles(tarifas: Array<{ anio: number }>, actual: number) {
  return [...new Set([actual, ...tarifas.map((tarifa) => tarifa.anio)])].sort((a, b) => b - a)
}

function callesDelCentro(calles: Array<{ id: string; nombre: string; sector_id: string | null }>, centroId: string) {
  if (centroId === 'all') return calles
  return calles.filter((calle) => calle.sector_id === centroId)
}

function calleEnLista(calles: Array<{ id: string }>, calleId: string) {
  return calles.some((calle) => calle.id === calleId) ? calleId : 'all'
}

function alguna(...flags: boolean[]) {
  return flags.some(Boolean)
}
