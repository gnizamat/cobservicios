import { useMemo, useState } from 'react'
import { FilterSelect } from '@/design-system/molecules'
import { DataTable } from '@/design-system/organisms'
import { useCalles, useSaveCalle, useSectores, type CalleListItem } from '@/modules/catalogo/api'
import type { CallePayload } from '@/modules/catalogo/schemas'
import { CalleForm } from '@/modules/catalogo/components/calle-form'
import { CalleTrazoPanel } from '@/modules/catalogo/components/calle-trazo-panel'
import { CatalogWorkspace } from '@/modules/catalogo/components/catalog-workspace'
import { useRecordSelection } from '@/modules/catalogo/components/use-record-selection'
import { includesSearch } from '@/modules/catalogo/labels'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import type { CatSector } from '@/shared/types/database'

const columns = [
  { key: 'nombre', header: 'Calle' },
  { key: 'sector', header: 'Sector' },
  { key: 'referencia', header: 'Referencia' },
]

export function CallesPage({ embedded = false }: { embedded?: boolean }) {
  const [searchInput, setSearchInput] = useState('')
  const [sectorId, setSectorId] = useState('all')
  const search = useDebouncedValue(searchInput.trim(), 200)
  const calles = useCalles()
  const sectores = useSectores()
  const save = useSaveCalle()
  const sectorOptions = useMemo(
    () => [
      { value: 'all', label: 'Todos los centros poblados' },
      ...[...(sectores.data ?? [])]
        .filter((sector) => sector.activo)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((sector) => ({ value: sector.id, label: sector.nombre })),
    ],
    [sectores.data],
  )
  const records = useMemo(
    () =>
      (calles.data ?? []).filter(
        (row) =>
          (sectorId === 'all' || row.sector_id === sectorId) &&
          includesSearch(search, [
            row.nombre,
            row.referencia,
            row.sector?.nombre,
            row.sector?.codigo,
          ]),
      ),
    [calles.data, search, sectorId],
  )
  const selection = useRecordSelection(records)
  const sectorTrazoId = selection.selected?.sector_id ?? (sectorId === 'all' ? null : sectorId)
  const sectorTrazo = (sectores.data ?? []).find((sector) => sector.id === sectorTrazoId) ?? null
  const callesDelSector = useMemo(
    () =>
      (calles.data ?? [])
        .filter((calle) => calle.sector_id === sectorTrazoId)
        .map((calle) => ({ id: calle.id, nombre: calle.nombre })),
    [calles.data, sectorTrazoId],
  )

  return (
    <CatalogWorkspace
      embedded={embedded}
      wide
      title="Calles"
      description="Calles del territorio. Filtrá por centro poblado o mirá las de todos."
      search={searchInput}
      onSearchChange={setSearchInput}
      searchPlaceholder="Calle, sector o referencia…"
      filters={
        <FilterSelect
          label="Centro poblado"
          value={sectorOptions.some((option) => option.value === sectorId) ? sectorId : 'all'}
          options={sectorOptions}
          onChange={setSectorId}
        />
      }
      hasActiveFilters={Boolean(searchInput.trim()) || sectorId !== 'all'}
      onResetFilters={() => {
        setSearchInput('')
        setSectorId('all')
      }}
      onNew={selection.startCreate}
      formTitle={selection.selected ? 'Calle cargada' : 'Nueva calle'}
      formDescription={
        selection.selected
          ? `${selection.selected.nombre}. Elegí otra fila para cambiarla.`
          : 'Indicá el sector, el nombre y una referencia.'
      }
      list={
        <ListaCalles
          loading={calles.isLoading}
          error={calles.isError ? (calles.error as Error).message : null}
          rows={records}
          selectedId={selection.selected?.id}
          onSelect={selection.select}
        />
      }
      form={
        <FormularioCalle
          loading={calles.isLoading}
          error={save.isError ? (save.error as Error).message : null}
          calle={selection.selected}
          sectores={(sectores.data ?? []).filter((sector) => sector.activo)}
          submitting={save.isPending}
          onSubmit={(payload) => {
            save.mutate(
              { id: selection.selected?.id ?? null, payload },
              { onSuccess: (row) => selection.select(row.id) },
            )
          }}
        />
      }
      below={
        <MapaCalles
          sector={sectorTrazo}
          calleId={selection.selected?.id ?? null}
          calles={callesDelSector}
          onElegir={selection.select}
        />
      }
    />
  )
}

function ListaCalles({
  loading,
  error,
  rows,
  selectedId,
  onSelect,
}: {
  loading: boolean
  error: string | null
  rows: CalleListItem[]
  selectedId?: string
  onSelect: (id: string) => void
}) {
  if (loading) return <p className="text-sm text-muted-foreground">Cargando calles…</p>
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    )
  }
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      selectedKey={selectedId}
      onRowSelect={(row) => onSelect(row.id)}
      emptyMessage="No hay calles con ese filtro."
      renderCell={(row, key) => <CeldaCalle row={row} column={key} />}
    />
  )
}

function CeldaCalle({ row, column }: { row: CalleListItem; column: string }) {
  if (column === 'nombre') return <span className="font-medium">{row.nombre}</span>
  if (column === 'sector') {
    return (
      <span className="text-muted-foreground">
        {row.sector ? `${row.sector.codigo} · ${row.sector.nombre}` : '—'}
      </span>
    )
  }
  return <span className="text-muted-foreground">{row.referencia || '—'}</span>
}

function FormularioCalle({
  loading,
  error,
  calle,
  sectores,
  submitting,
  onSubmit,
}: {
  loading: boolean
  error: string | null
  calle: CalleListItem | null
  sectores: CatSector[]
  submitting: boolean
  onSubmit: (payload: CallePayload) => void
}) {
  if (loading) return <p className="text-sm text-muted-foreground">Cargando datos del formulario…</p>
  return (
    <>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <CalleForm
        key={calle?.id ?? 'new'}
        initial={calle}
        sectores={sectores}
        submitting={submitting}
        onSubmit={onSubmit}
      />
    </>
  )
}

function MapaCalles({
  sector,
  calleId,
  calles,
  onElegir,
}: {
  sector: { id: string; nombre: string } | null
  calleId: string | null
  calles: { id: string; nombre: string }[]
  onElegir: (id: string) => void
}) {
  if (!sector) {
    return (
      <p className="text-sm text-muted-foreground">
        Elegí un centro poblado o una calle para trazar sus líneas dentro del polígono.
      </p>
    )
  }
  return (
    <CalleTrazoPanel
      sectorId={sector.id}
      sectorNombre={sector.nombre}
      calleId={calleId}
      calles={calles}
      onElegir={onElegir}
    />
  )
}
