import { useMemo, useState, type ReactNode } from 'react'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { Button, Icon, Input, Select } from '@/design-system/atoms'
import { AppShell } from '@/design-system/templates'
import { useCajas, usePagos, useTerritorioCobranza, type CajaCobranza } from '@/modules/cobranza/api'
import { etiquetaCaja, fechaHoy, formatMoney } from '@/modules/cobranza/labels'
import { descargarExcel } from '@/modules/reportes/lib/deudas-excel'
import { descargarPdfDeudas } from '@/modules/reportes/lib/deudas-pdf'
import {
  filasDetalleCobro,
  filasResumenCobro,
  totalesCobro,
  type FilaDetalleCobro,
  type FilaResumenCobro,
  type VistaCobranza,
} from '@/modules/reportes/lib/cobranzas-vista'
import { cn } from '@/shared/lib/utils'

const vistas: Array<{ id: VistaCobranza; label: string }> = [
  { id: 'detalle', label: 'Detalle de cobranzas' },
  { id: 'resumen', label: 'Resumen de cobranzas' },
]

function inicioDeMes() {
  return `${fechaHoy().slice(0, 8)}01`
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

function Fecha({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex w-40 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Input aria-label={label} type="date" value={value} min={min} max={max} onChange={(event) => onChange(event.target.value)} className="h-8 text-sm" />
    </label>
  )
}

export function CobranzasReportePage() {
  const [vista, setVista] = useState<VistaCobranza>('detalle')
  const [centroId, setCentroId] = useState('all')
  const [cajaId, setCajaId] = useState('all')
  const [desde, setDesde] = useState(inicioDeMes)
  const [hasta, setHasta] = useState(fechaHoy)
  const territorio = useTerritorioCobranza()
  const cajas = useCajas()
  const rangoValido = fechasEnOrden(desde, hasta)
  const cajasVisibles = useMemo(
    () => cajasDelCentro(cajas.data ?? [], centroId),
    [cajas.data, centroId],
  )
  const cajaActiva = cajaEnLista(cajasVisibles, cajaId)
  const pagos = usePagos({
    sectorId: centroId,
    cajaId: cajaActiva,
    desde,
    hasta,
    search: '',
  })
  const detalle = useMemo(() => filasDetalleCobro(pagos.data ?? []), [pagos.data])
  const resumen = useMemo(() => filasResumenCobro(pagos.data ?? []), [pagos.data])
  const suma = useMemo(() => totalesCobro(pagos.data ?? []), [pagos.data])
  const filas = cantidadFilas(vista, detalle.length, resumen.length)
  const subtitulo = textoFiltros(territorio.data?.sectores ?? [], cajasVisibles, centroId, cajaActiva, desde, hasta)
  const paquete = paqueteCobranza(vista, detalle, resumen)

  function exportarExcel() {
    descargarExcel(paquete.archivo, `${paquete.titulo}. ${subtitulo}`, paquete.columnas, paquete.celdas, 'Cobranzas')
  }

  function exportarPdf() {
    descargarPdfDeudas(paquete.archivo, paquete.titulo, subtitulo, paquete.columnas, paquete.pdf, paquete.anchos)
  }

  return (
    <AppShell className="max-w-none">
      <header className="mb-4 space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">Cobranzas</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Detalle y resumen de las cobranzas vigentes. Filtrá por centro poblado, caja, fecha de inicio y fecha final.
        </p>
      </header>
      <SelectorVista vista={vista} onChange={setVista} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Campo
          label="Centro poblado"
          value={centroId}
          onChange={(valor) => {
            setCentroId(valor)
            setCajaId('all')
          }}
          options={[
            { value: 'all', label: 'Todos los centros poblados' },
            ...(territorio.data?.sectores ?? []).map((centro) => ({ value: centro.id, label: centro.nombre })),
          ]}
        />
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
        <Fecha label="Fecha de inicio" value={desde} max={limiteFecha(hasta)} onChange={setDesde} />
        <Fecha label="Fecha final" value={hasta} min={limiteFecha(desde)} onChange={setHasta} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={exportacionBloqueada(rangoValido, filas)} onClick={exportarExcel}>
            <Icon icon={FileSpreadsheet} size={16} />
            Excel
          </Button>
          <Button type="button" variant="secondary" disabled={exportacionBloqueada(rangoValido, filas)} onClick={exportarPdf}>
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
          cargando={alguna(pagos.isLoading, territorio.isLoading, cajas.isLoading)}
          error={alguna(pagos.isError, territorio.isError, cajas.isError)}
          rangoValido={rangoValido}
          hayFilas={filas > 0}
          suma={suma}
        >
          <VistaTablas vista={vista} detalle={detalle} resumen={resumen} />
        </Cuerpo>
      </section>
    </AppShell>
  )
}

function fechasEnOrden(desde: string, hasta: string) {
  return !desde || !hasta || desde <= hasta
}

function limiteFecha(valor: string) {
  return valor || undefined
}

function cajaEnLista(cajas: CajaCobranza[], cajaId: string) {
  return cajas.some((caja) => caja.id === cajaId) ? cajaId : 'all'
}

function cantidadFilas(vista: VistaCobranza, detalle: number, resumen: number) {
  return vista === 'detalle' ? detalle : resumen
}

function exportacionBloqueada(rangoValido: boolean, filas: number) {
  return !rangoValido || filas === 0
}

function alguna(...flags: boolean[]) {
  return flags.some(Boolean)
}

function textoFiltros(
  centros: Array<{ id: string; nombre: string }>,
  cajas: CajaCobranza[],
  centroId: string,
  cajaId: string,
  desde: string,
  hasta: string,
) {
  const centro = centros.find((item) => item.id === centroId)?.nombre ?? 'Todos'
  const caja = cajas.find((item) => item.id === cajaId)?.nombre ?? 'Todas'
  return `Centro poblado: ${centro} · Caja: ${caja} · Del ${fechaTexto(desde)} al ${fechaTexto(hasta)}`
}

function SelectorVista({ vista, onChange }: { vista: VistaCobranza; onChange: (vista: VistaCobranza) => void }) {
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

function VistaTablas({
  vista,
  detalle,
  resumen,
}: {
  vista: VistaCobranza
  detalle: FilaDetalleCobro[]
  resumen: FilaResumenCobro[]
}) {
  if (vista === 'detalle') return <TablaDetalle filas={detalle} />
  return <TablaResumen filas={resumen} />
}

function cajasDelCentro(cajas: CajaCobranza[], centroId: string) {
  if (centroId === 'all') return cajas
  return cajas.filter((caja) => caja.sectorId == null || caja.sectorId === centroId)
}

function fechaTexto(valor: string) {
  if (!valor) return '—'
  const [anio, mes, dia] = valor.split('-')
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : valor
}

function Cuerpo({
  cargando,
  error,
  rangoValido,
  hayFilas,
  suma,
  children,
}: {
  cargando: boolean
  error: boolean
  rangoValido: boolean
  hayFilas: boolean
  suma: { pagos: number; monto: number; interes: number }
  children: ReactNode
}) {
  if (cargando) return <p className="px-4 py-6 text-sm text-muted-foreground">Cargando cobranzas…</p>
  if (error) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-destructive">
        No se pudo cargar el reporte de cobranzas.
      </p>
    )
  }
  if (!rangoValido) {
    return <p className="px-4 py-6 text-sm text-muted-foreground">La fecha de inicio no puede ser posterior a la fecha final.</p>
  }
  if (!hayFilas) {
    return <p className="px-4 py-6 text-sm text-muted-foreground">No hay cobranzas vigentes con esos filtros.</p>
  }
  return (
    <>
      {children}
      <dl className="grid gap-3 border-t border-border px-4 py-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Cobranzas</dt>
          <dd className="font-medium tabular-nums">{suma.pagos}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Monto</dt>
          <dd className="font-medium tabular-nums">{formatMoney(suma.monto)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Interés</dt>
          <dd className="font-medium tabular-nums">{formatMoney(suma.interes)}</dd>
        </div>
      </dl>
    </>
  )
}

function paqueteCobranza(vista: VistaCobranza, detalle: FilaDetalleCobro[], resumen: FilaResumenCobro[]) {
  if (vista === 'detalle') {
    return {
      archivo: 'cobranzas-detalle',
      titulo: 'Cobranzas detalladas',
      columnas: ['Fecha', 'Recibo', 'Caja', 'Centro poblado', 'Usuario', 'Predio', 'Facturas', 'Tipo de pago', 'Monto', 'Interés'],
      anchos: [18, 24, 32, 30, 36, 32, 48, 22, 18, 17],
      celdas: detalle.map((fila) => [fila.fecha, fila.recibo, fila.caja, fila.centro, fila.usuario, fila.predio, fila.facturas, fila.tipo, fila.monto, fila.interes]),
      pdf: detalle.map((fila) => [fila.fecha, fila.recibo, fila.caja, fila.centro, fila.usuario, fila.predio, fila.facturas, fila.tipo, formatMoney(fila.monto), formatMoney(fila.interes)]),
    }
  }
  return {
    archivo: 'cobranzas-resumen',
    titulo: 'Resumen de cobranzas',
    columnas: ['Caja', 'Centro poblado', 'Cobranzas', 'Monto', 'Interés'],
    anchos: [70, 70, 32, 52, 53],
    celdas: resumen.map((fila) => [fila.caja, fila.centro, fila.pagos, fila.monto, fila.interes]),
    pdf: resumen.map((fila) => [fila.caja, fila.centro, String(fila.pagos), formatMoney(fila.monto), formatMoney(fila.interes)]),
  }
}

function TablaDetalle({ filas }: { filas: FilaDetalleCobro[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[72rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Fecha', 'Recibo', 'Caja', 'Centro poblado', 'Calle', 'Usuario', 'Predio', 'Facturas', 'Tipo de pago', 'Monto', 'Interés'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2 tabular-nums">{fila.fecha}</td>
              <td className="px-3 py-2">{fila.recibo}</td>
              <td className="px-3 py-2">{fila.caja}</td>
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2">{fila.facturas}</td>
              <td className="px-3 py-2">{fila.tipo}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.interes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaResumen({ filas }: { filas: FilaResumenCobro[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Caja', 'Centro poblado', 'Cobranzas', 'Monto', 'Interés'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.caja}</td>
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.pagos}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMoney(fila.interes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
