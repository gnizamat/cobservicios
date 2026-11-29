import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { Button, Icon, Input, Select } from '@/design-system/atoms'
import { AppShell } from '@/design-system/templates'
import { listDeudasReporte, listFiltrosReporteDeudas, type DeudaReporte, type FiltrosReporteDeudas } from '@/modules/reportes/api/deudas-reporte-api'
import { descargarExcel } from '@/modules/reportes/lib/deudas-excel'
import { descargarPdfDeudas } from '@/modules/reportes/lib/deudas-pdf'
import {
  filasDetalle,
  filasMorosos,
  filasPorAnio,
  filasPorCalle,
  filasPorTipo,
  filasResumen,
  filtrarDeudas,
  formatDinero,
  totales,
  type FilaGrupo,
  type FilaMoroso,
  type VistaDeuda,
} from '@/modules/reportes/lib/deudas-vista'
import { cn } from '@/shared/lib/utils'

const vistas: Array<{ id: VistaDeuda; label: string }> = [
  { id: 'detalle', label: 'Detalle por predios' },
  { id: 'resumen', label: 'Resumen de usuarios y predios' },
  { id: 'calles', label: 'Por calles' },
  { id: 'anios', label: 'Por años de tarifa' },
  { id: 'tipos', label: 'Por tipos de deuda' },
  { id: 'morosos', label: 'Usuarios morosos' },
]

const columnasGrupo: Record<'calles' | 'anios' | 'tipos', string[]> = {
  calles: ['Centro poblado', 'Calle', 'Usuarios', 'Predios', 'Deudas', 'Monto', 'Interés', 'Saldo'],
  anios: ['Año de tarifa', 'Usuarios', 'Predios', 'Deudas', 'Monto', 'Interés', 'Saldo'],
  tipos: ['Tipo de deuda', 'Usuarios', 'Predios', 'Deudas', 'Monto', 'Interés', 'Saldo'],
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

function FiltroMeses({
  vista,
  meses,
  onChange,
}: {
  vista: VistaDeuda
  meses: string
  onChange: (value: string) => void
}) {
  if (vista !== 'morosos') return null
  return (
    <label className="flex w-40 flex-col gap-1 text-xs text-muted-foreground">
      Meses de deuda
      <Input
        aria-label="Meses de deuda"
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        placeholder="Cualquier número"
        value={meses === 'all' ? '' : meses}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 text-sm text-foreground"
      />
    </label>
  )
}

function CuerpoReporte({
  cargando,
  error,
  hayFilas,
  vacio,
  suma,
  children,
}: {
  cargando: boolean
  error: boolean
  hayFilas: boolean
  vacio: string
  suma: ReturnType<typeof totales>
  children: ReactNode
}) {
  if (cargando) return <p className="px-4 py-6 text-sm text-muted-foreground">Cargando deudas…</p>
  if (error) {
    return (
      <p role="alert" className="px-4 py-6 text-sm text-destructive">
        No se pudo cargar el reporte de deudas.
      </p>
    )
  }
  if (!hayFilas) return <p className="px-4 py-6 text-sm text-muted-foreground">{vacio}</p>
  return (
    <>
      {children}
      <dl className="grid gap-3 border-t border-border px-4 py-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">Usuarios</dt>
          <dd className="font-medium tabular-nums">{suma.usuarios.size}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Predios</dt>
          <dd className="font-medium tabular-nums">{suma.predios.size}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Deudas</dt>
          <dd className="font-medium tabular-nums">{suma.deudas}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Saldo</dt>
          <dd className="font-medium tabular-nums">{formatDinero(suma.saldo)}</dd>
        </div>
      </dl>
    </>
  )
}

function prepararReporte(
  deudas: DeudaReporte[],
  catalogo: FiltrosReporteDeudas | undefined,
  vista: VistaDeuda,
  centroId: string,
  calleId: string,
  anio: string,
  meses: string,
) {
  const listaCalles = catalogo?.calles ?? []
  const calles = centroId === 'all' ? listaCalles : listaCalles.filter((calle) => calle.centroId === centroId)
  const calleActiva = calles.some((calle) => calle.id === calleId) ? calleId : 'all'
  const visibles = filtrarDeudas(deudas, { centroId, calleId: calleActiva, anio })
  const morososTodos = filasMorosos(visibles)
  const umbral = umbralMeses(meses)
  const morosos = umbral == null ? morososTodos : morososTodos.filter((fila) => fila.meses > umbral)
  const ids = new Set(morosos.map((fila) => fila.id))
  const enVista = vista === 'morosos' ? visibles.filter((deuda) => ids.has(deuda.predioId)) : visibles
  const centroNombre = catalogo?.centros.find((centro) => centro.id === centroId)?.nombre ?? 'Todos'
  const calleNombre = calles.find((calle) => calle.id === calleActiva)?.nombre ?? 'Todas'
  return {
    calles,
    calleActiva,
    detalle: filasDetalle(visibles),
    resumen: filasResumen(visibles),
    porCalle: filasPorCalle(visibles),
    porAnio: filasPorAnio(visibles),
    porTipo: filasPorTipo(visibles),
    morosos,
    meses,
    suma: totales(enVista),
    hayFilas: enVista.length > 0,
    subtitulo: textoFiltros(centroNombre, calleNombre, anio, vista, meses),
  }
}

export function DeudasReportePage() {
  const [vista, setVista] = useState<VistaDeuda>('detalle')
  const [centroId, setCentroId] = useState('all')
  const [calleId, setCalleId] = useState('all')
  const [anio, setAnio] = useState('all')
  const [meses, setMeses] = useState('all')
  const deudas = useQuery({ queryKey: ['reportes', 'deudas'], queryFn: listDeudasReporte })
  const filtros = useQuery({ queryKey: ['reportes', 'deudas-filtros'], queryFn: listFiltrosReporteDeudas })
  const reporte = useMemo(
    () => prepararReporte(deudas.data ?? [], filtros.data, vista, centroId, calleId, anio, meses),
    [anio, calleId, centroId, deudas.data, filtros.data, meses, vista],
  )
  const paquete = paqueteVista(vista, reporte.detalle, reporte.resumen, reporte.porCalle, reporte.porAnio, reporte.porTipo, reporte.morosos)

  function exportarExcel() {
    descargarExcel(paquete.archivo, `${paquete.titulo}. ${reporte.subtitulo}`, paquete.columnas, paquete.celdas)
  }

  function exportarPdf() {
    descargarPdfDeudas(paquete.archivo, paquete.titulo, reporte.subtitulo, paquete.columnas, paquete.pdf, paquete.anchos)
  }

  return (
    <AppShell className="max-w-none">
      <header className="mb-4 space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">Deudas</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Detalle de las deudas pendientes, resúmenes y usuarios morosos. Filtrá por centro poblado, calle y año de tarifa. En morosos, escribí un número de meses para ver los predios que deben más meses que ese.
        </p>
      </header>
      <div className="mb-4 flex flex-wrap gap-2">
        {vistas.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={vista === item.id}
            onClick={() => setVista(item.id)}
            className={cn(
              'rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground',
              vista === item.id && 'bg-secondary font-medium text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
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
            ...(filtros.data?.centros ?? []).map((centro) => ({ value: centro.id, label: centro.nombre })),
          ]}
        />
        <Campo
          label="Calle"
          value={reporte.calleActiva}
          onChange={setCalleId}
          options={[
            { value: 'all', label: 'Todas las calles' },
            ...reporte.calles.map((calle) => ({ value: calle.id, label: calle.nombre })),
          ]}
        />
        <Campo
          label="Año de tarifa"
          value={anio}
          onChange={setAnio}
          options={[
            { value: 'all', label: 'Todos los años' },
            ...(filtros.data?.anios ?? []).map((item) => ({ value: String(item), label: String(item) })),
          ]}
        />
        <FiltroMeses vista={vista} meses={reporte.meses} onChange={setMeses} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={!reporte.hayFilas} onClick={exportarExcel}>
            <Icon icon={FileSpreadsheet} size={16} />
            Excel
          </Button>
          <Button type="button" variant="secondary" disabled={!reporte.hayFilas} onClick={exportarPdf}>
            <Icon icon={FileText} size={16} />
            PDF
          </Button>
        </div>
      </div>
      <section className="rounded-2xl border border-border bg-card" aria-label="Vista previa">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Vista previa</h2>
          <p className="text-xs text-muted-foreground">{reporte.subtitulo}</p>
        </div>
        <CuerpoReporte
          cargando={deudas.isLoading || filtros.isLoading}
          error={deudas.isError || filtros.isError}
          hayFilas={reporte.hayFilas}
          vacio={mensajeVacio(vista, reporte.meses)}
          suma={reporte.suma}
        >
          <TablaVista
            vista={vista}
            detalle={reporte.detalle}
            resumen={reporte.resumen}
            porCalle={reporte.porCalle}
            porAnio={reporte.porAnio}
            porTipo={reporte.porTipo}
            morosos={reporte.morosos}
          />
        </CuerpoReporte>
      </section>
    </AppShell>
  )
}

function umbralMeses(valor: string) {
  const texto = valor.trim()
  if (texto === '' || texto === 'all') return null
  const numero = Number(texto)
  if (!Number.isInteger(numero) || numero < 0) return null
  return numero
}

function textoMeses(meses: string) {
  const umbral = umbralMeses(meses)
  if (umbral == null) return 'Todos'
  return umbral === 1 ? 'más de 1 mes' : `más de ${umbral} meses`
}

function textoFiltros(centro: string, calle: string, anio: string, vista: VistaDeuda, meses: string) {
  const base = `Centro poblado: ${centro} · Calle: ${calle} · Año de tarifa: ${anio === 'all' ? 'Todos' : anio}`
  if (vista !== 'morosos') return base
  return `${base} · Meses de deuda: ${textoMeses(meses)}`
}

function mensajeVacio(vista: VistaDeuda, meses: string) {
  if (vista !== 'morosos') return 'No hay deudas pendientes con esos filtros.'
  const umbral = umbralMeses(meses)
  if (umbral == null) return 'No hay usuarios morosos con esos filtros.'
  const cantidad = umbral === 1 ? '1 mes' : `${umbral} meses`
  return `No hay predios con más de ${cantidad} de deuda.`
}

function celdasGrupo(filas: FilaGrupo[]) {
  return filas.map((fila) => [...fila.etiquetas, fila.usuarios, fila.predios, fila.deudas, fila.monto, fila.interes, fila.saldo])
}

function pdfGrupo(filas: FilaGrupo[]) {
  return filas.map((fila) => [
    ...fila.etiquetas,
    String(fila.usuarios),
    String(fila.predios),
    String(fila.deudas),
    formatDinero(fila.monto),
    formatDinero(fila.interes),
    formatDinero(fila.saldo),
  ])
}

function paqueteVista(
  vista: VistaDeuda,
  detalle: ReturnType<typeof filasDetalle>,
  resumen: ReturnType<typeof filasResumen>,
  porCalle: FilaGrupo[],
  porAnio: FilaGrupo[],
  porTipo: FilaGrupo[],
  morosos: FilaMoroso[],
) {
  if (vista === 'detalle') {
    return {
      archivo: 'deudas-detalle-predios',
      titulo: 'Deudas detalladas por predio',
      columnas: ['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Año', 'Mes', 'Servicio', 'Monto', 'Interés', 'Saldo'],
      anchos: [28, 28, 38, 36, 14, 20, 42, 23, 23, 25],
      celdas: detalle.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, fila.anio, fila.mes, fila.servicio, fila.monto, fila.interes, fila.saldo]),
      pdf: detalle.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, fila.anio, fila.mes, fila.servicio, formatDinero(fila.monto), formatDinero(fila.interes), formatDinero(fila.saldo)]),
    }
  }
  if (vista === 'resumen') {
    return {
      archivo: 'deudas-resumen-usuarios-predios',
      titulo: 'Resumen de usuarios y predios',
      columnas: ['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Deudas', 'Monto', 'Interés', 'Saldo'],
      anchos: [34, 34, 48, 52, 20, 29, 29, 31],
      celdas: resumen.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, fila.deudas, fila.monto, fila.interes, fila.saldo]),
      pdf: resumen.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, String(fila.deudas), formatDinero(fila.monto), formatDinero(fila.interes), formatDinero(fila.saldo)]),
    }
  }
  if (vista === 'calles') {
    return {
      archivo: 'deudas-resumen-calles',
      titulo: 'Resumen de deudas por calles',
      columnas: columnasGrupo.calles,
      anchos: [48, 62, 24, 24, 22, 32, 32, 33],
      celdas: celdasGrupo(porCalle),
      pdf: pdfGrupo(porCalle),
    }
  }
  if (vista === 'anios') {
    return {
      archivo: 'deudas-resumen-anios',
      titulo: 'Resumen de deudas por años de tarifa',
      columnas: columnasGrupo.anios,
      anchos: [42, 36, 36, 32, 43, 44, 44],
      celdas: celdasGrupo(porAnio),
      pdf: pdfGrupo(porAnio),
    }
  }
  if (vista === 'morosos') {
    return {
      archivo: 'deudas-usuarios-morosos',
      titulo: 'Usuarios morosos',
      columnas: ['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Meses', 'Periodos', 'Monto', 'Interés', 'Saldo'],
      anchos: [32, 36, 40, 36, 16, 60, 19, 19, 19],
      celdas: morosos.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, fila.meses, fila.periodos, fila.monto, fila.interes, fila.saldo]),
      pdf: morosos.map((fila) => [fila.centro, fila.calle, fila.usuario, fila.predio, String(fila.meses), fila.periodos, formatDinero(fila.monto), formatDinero(fila.interes), formatDinero(fila.saldo)]),
    }
  }
  return {
    archivo: 'deudas-resumen-tipos',
    titulo: 'Resumen de deudas por tipo',
    columnas: columnasGrupo.tipos,
    anchos: [85, 30, 30, 28, 34, 35, 35],
    celdas: celdasGrupo(porTipo),
    pdf: pdfGrupo(porTipo),
  }
}

function TablaVista({
  vista,
  detalle,
  resumen,
  porCalle,
  porAnio,
  porTipo,
  morosos,
}: {
  vista: VistaDeuda
  detalle: ReturnType<typeof filasDetalle>
  resumen: ReturnType<typeof filasResumen>
  porCalle: FilaGrupo[]
  porAnio: FilaGrupo[]
  porTipo: FilaGrupo[]
  morosos: FilaMoroso[]
}) {
  if (vista === 'detalle') return <TablaDetalle filas={detalle} />
  if (vista === 'resumen') return <TablaResumen filas={resumen} />
  if (vista === 'morosos') return <TablaMorosos filas={morosos} />
  const filas = vista === 'calles' ? porCalle : vista === 'anios' ? porAnio : porTipo
  return <TablaGrupo columnas={columnasGrupo[vista]} filas={filas} />
}

function TablaMorosos({ filas }: { filas: FilaMoroso[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[64rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Meses', 'Periodos', 'Monto', 'Interés', 'Saldo'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.meses}</td>
              <td className="px-3 py-2">{fila.periodos}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.interes)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaGrupo({ columnas, filas }: { columnas: string[]; filas: FilaGrupo[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {columnas.map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              {fila.etiquetas.map((etiqueta, indice) => (
                <td key={columnas[indice]} className="px-3 py-2">{etiqueta}</td>
              ))}
              <td className="px-3 py-2 text-right tabular-nums">{fila.usuarios}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.predios}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.deudas}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.interes)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaDetalle({ filas }: { filas: ReturnType<typeof filasDetalle> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[64rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Año', 'Mes', 'Servicio', 'Monto', 'Interés', 'Saldo'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.id} className="border-t border-border">
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2 tabular-nums">{fila.anio}</td>
              <td className="px-3 py-2">{fila.mes}</td>
              <td className="px-3 py-2">{fila.servicio}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.interes)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TablaResumen({ filas }: { filas: ReturnType<typeof filasResumen> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {['Centro poblado', 'Calle', 'Usuario', 'Predio', 'Deudas', 'Monto', 'Interés', 'Saldo'].map((columna) => (
              <th key={columna} className="px-3 py-2 font-medium">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={`${fila.usuario}-${fila.predio}`} className="border-t border-border">
              <td className="px-3 py-2">{fila.centro}</td>
              <td className="px-3 py-2">{fila.calle}</td>
              <td className="px-3 py-2">{fila.usuario}</td>
              <td className="px-3 py-2">{fila.predio}</td>
              <td className="px-3 py-2 text-right tabular-nums">{fila.deudas}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.monto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.interes)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatDinero(fila.saldo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
