import { useMemo, useState } from 'react'
import { FilterSelect } from '@/design-system/molecules'
import { DataTable } from '@/design-system/organisms'
import { useSaveSectorCentro, useSectores, useSectoresCentro } from '@/modules/catalogo/api'
import { SectorForm } from '@/modules/catalogo/components/sector-form'
import { CatalogWorkspace } from '@/modules/catalogo/components/catalog-workspace'
import { useRecordSelection } from '@/modules/catalogo/components/use-record-selection'
import { includesSearch } from '@/modules/catalogo/labels'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'

const columns = [
  { key: 'centro', header: 'Centro poblado' },
  { key: 'nombre', header: 'Sector' },
]

function sectoresVisibles(
  filas: { id: string; centro_id: string; nombre: string; centro: { nombre: string; codigo: string } | null }[],
  centroId: string,
  search: string,
) {
  return filas
    .filter(
      (row) =>
        (centroId === 'all' || row.centro_id === centroId) &&
        includesSearch(search, [row.nombre, row.centro?.nombre, row.centro?.codigo]),
    )
    .sort((a, b) => {
      const centro = (a.centro?.nombre ?? '').localeCompare(b.centro?.nombre ?? '', 'es')
      return centro === 0 ? a.nombre.localeCompare(b.nombre, 'es') : centro
    })
}

export function SectoresPage() {
  const [searchInput, setSearchInput] = useState('')
  const [centroId, setCentroId] = useState('all')
  const search = useDebouncedValue(searchInput.trim(), 200)
  const centros = useSectores()
  const sectores = useSectoresCentro()
  const save = useSaveSectorCentro()
  const centroOptions = useMemo(
    () => [
      { value: 'all', label: 'Todos los centros poblados' },
      ...[...(centros.data ?? [])]
        .filter((centro) => centro.activo)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((centro) => ({ value: centro.id, label: centro.nombre })),
    ],
    [centros.data],
  )
  const records = useMemo(
    () => sectoresVisibles(sectores.data ?? [], centroId, search),
    [centroId, search, sectores.data],
  )
  const selection = useRecordSelection(records)
  const cargando = centros.isLoading || sectores.isLoading

  return (
    <CatalogWorkspace
      title="Sectores"
      description="Cada centro poblado puede tener varios sectores, por ejemplo Sur, Norte y Centro."
      search={searchInput}
      onSearchChange={setSearchInput}
      searchPlaceholder="Sector o centro poblado…"
      filters={
        <FilterSelect
          label="Centro poblado"
          value={centroOptions.some((option) => option.value === centroId) ? centroId : 'all'}
          options={centroOptions}
          onChange={setCentroId}
        />
      }
      hasActiveFilters={Boolean(searchInput.trim()) || centroId !== 'all'}
      onResetFilters={() => {
        setSearchInput('')
        setCentroId('all')
      }}
      onNew={selection.startCreate}
      formTitle={selection.selected ? 'Sector cargado' : 'Nuevo sector'}
      formDescription={
        selection.selected
          ? `${selection.selected.centro?.nombre ?? 'Centro poblado'} · ${selection.selected.nombre}. Elegí otra fila para cambiarla.`
          : 'Elegí el centro poblado y registrá un sector. Podés agregar varios al mismo centro.'
      }
      list={
        cargando ? (
          <p className="text-sm text-muted-foreground">Cargando sectores…</p>
        ) : sectores.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {(sectores.error as Error).message}
          </p>
        ) : (
          <DataTable
            columns={columns}
            rows={records}
            rowKey={(row) => row.id}
            selectedKey={selection.selected?.id}
            onRowSelect={(row) => selection.select(row.id)}
            emptyMessage={
              centroId === 'all'
                ? 'Todavía no hay sectores. Registrá el primero.'
                : 'Este centro poblado todavía no tiene sectores.'
            }
            renderCell={(row, key) => {
              if (key === 'centro') return row.centro?.nombre ?? '—'
              return <span className="font-medium">{row.nombre}</span>
            }}
          />
        )
      }
      form={
        cargando ? (
          <p className="text-sm text-muted-foreground">Cargando datos del formulario…</p>
        ) : (
          <>
            {save.isError ? (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {(save.error as Error).message}
              </p>
            ) : null}
            <SectorForm
              key={selection.selected?.id ?? `nuevo-${centroId}`}
              initial={selection.selected}
              centros={centros.data ?? []}
              centroInicial={centroId === 'all' ? '' : centroId}
              submitting={save.isPending}
              onSubmit={(payload) => {
                save.mutate(
                  { id: selection.selected?.id ?? null, payload },
                  { onSuccess: (row) => selection.select(row.id) },
                )
              }}
            />
          </>
        )
      }
    />
  )
}
