import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button, Icon, Input } from '@/design-system/atoms'
import { cn } from '@/shared/lib/utils'
import { FormField } from '@/design-system/molecules'
import { DataTable } from '@/design-system/organisms'
import { FormLayout } from '@/design-system/templates'
import {
  sectorFormSchema,
  toSectorPayload,
  useSaveSector,
  useSectores,
  useSetSectorActivo,
  type SectorFormValues,
} from '@/modules/catalogo'
import { useGuardarPoligonoSector, useVerticesSectores } from '@/modules/configuracion/api'
import { PoligonoUtmMapa } from '@/modules/configuracion/components/poligono-utm-mapa'
import { ETIQUETA_ZONA_UTM, formatoUtm, type VerticeUtm } from '@/modules/configuracion/lib/utm'

interface VerticeEditable extends VerticeUtm {
  clave: string
}

function verticeNuevo(punto: VerticeUtm): VerticeEditable {
  return { ...punto, clave: crypto.randomUUID() }
}

const columns = [
  { key: 'codigo', header: 'Código', className: 'w-28' },
  { key: 'nombre', header: 'Centro poblado' },
  { key: 'activo', header: 'Estado', className: 'w-28' },
]

export function CentrosPobladosPanel() {
  const query = useSectores()
  const verticesQuery = useVerticesSectores()
  const save = useSaveSector()
  const guardarPoligono = useGuardarPoligonoSector()
  const alternar = useSetSectorActivo()
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const borradorId = useRef<string | null>(null)
  const records = query.data ?? []
  const selected = creating ? null : (records.find((row) => row.id === selectedId) ?? records[0] ?? null)
  const verticesIniciales = useMemo(() => {
    if (!selected) return []
    return (verticesQuery.data ?? [])
      .filter((row) => row.sector_id === selected.id)
      .sort((a, b) => a.orden - b.orden)
      .map((row) => verticeNuevo(row))
  }, [selected, verticesQuery.data])

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(16rem,0.9fr)]">
      <div className="space-y-3 lg:col-span-2 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(16rem,0.9fr)] lg:gap-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium text-foreground">Centros poblados</h3>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setCreating(true)
              borradorId.current = null
              setSelectedId(null)
            }}
          >
            Nuevo
          </Button>
        </div>
        {query.isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando centros poblados…</p>
        ) : query.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {(query.error as Error).message}
          </p>
        ) : (
          <DataTable
            columns={columns}
            rows={records}
            rowKey={(row) => row.id}
            selectedKey={selected?.id}
            onRowSelect={(row) => {
              setCreating(false)
              borradorId.current = null
              setSelectedId(row.id)
            }}
            emptyMessage="Todavía no hay centros poblados."
            renderCell={(row, key) => {
              if (key === 'codigo') return row.codigo
              if (key === 'activo') {
                return (
                  <SectorActivoSwitch
                    activo={row.activo}
                    disabled={alternar.isPending}
                    onToggle={() => alternar.mutate({ id: row.id, activo: !row.activo })}
                  />
                )
              }
              return row.nombre
            }}
          />
        )}
      </div>
      {query.isLoading || verticesQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Cargando el polígono…</p>
      ) : verticesQuery.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {(verticesQuery.error as Error).message}
        </p>
      ) : (
        <CentroForm
          key={creating ? 'nuevo' : (selected?.id ?? 'nuevo')}
          initial={creating ? null : selected}
          verticesIniciales={verticesIniciales}
          submitting={save.isPending || guardarPoligono.isPending}
          error={
            guardarPoligono.isError
              ? (guardarPoligono.error as Error).message
              : save.isError
                ? (save.error as Error).message
                : null
          }
          onSubmit={async (values, vertices) => {
            try {
              const row = await save.mutateAsync({
                id: creating ? borradorId.current : (selected?.id ?? null),
                payload: toSectorPayload(values),
              })
              borradorId.current = row.id
              await guardarPoligono.mutateAsync({ sectorId: row.id, vertices })
              borradorId.current = null
              setCreating(false)
              setSelectedId(row.id)
              await queryClient.invalidateQueries({ queryKey: ['lecturas', 'territorio'] })
              await queryClient.invalidateQueries({ queryKey: ['deudas', 'territorio'] })
              await queryClient.invalidateQueries({ queryKey: ['facturacion'] })
            } catch {
              // La mutación ya expone el mensaje.
            }
          }}
        />
      )}
      </div>
    </div>
  )
}

function SectorActivoSwitch({
  activo,
  disabled,
  onToggle,
}: {
  activo: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={activo ? 'Desactivar centro poblado' : 'Activar centro poblado'}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation()
        onToggle()
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className="inline-flex items-center gap-2 text-xs text-foreground"
    >
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          activo ? 'bg-primary' : 'bg-muted-foreground/35',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
            activo ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </span>
      {activo ? 'Activo' : 'Inactivo'}
    </button>
  )
}

function CentroForm({
  initial,
  verticesIniciales,
  submitting,
  error,
  onSubmit,
}: {
  initial: { codigo: string; nombre: string } | null
  verticesIniciales: VerticeEditable[]
  submitting: boolean
  error: string | null
  onSubmit: (values: SectorFormValues, vertices: VerticeUtm[]) => Promise<void>
}) {
  const [vertices, setVertices] = useState<VerticeEditable[]>(verticesIniciales)
  const [aviso, setAviso] = useState<string | null>(null)
  const form = useForm<SectorFormValues>({
    resolver: zodResolver(sectorFormSchema),
    defaultValues: initial
      ? { codigo: initial.codigo, nombre: initial.nombre }
      : { codigo: '', nombre: '' },
  })
  const titulo = initial?.nombre ?? 'el centro poblado'

  return (
    <form
      onSubmit={form.handleSubmit(async (values) => {
        if (vertices.length > 0 && vertices.length < 3) {
          setAviso('El polígono necesita al menos 3 vértices.')
          return
        }
        setAviso(null)
        await onSubmit(values, vertices)
      })}
      noValidate
      className="contents"
    >
      <div className="space-y-3">
        {error || aviso ? (
          <p role="alert" className="text-sm text-destructive">
            {aviso ?? error}
          </p>
        ) : null}
        <FormLayout columns={1}>
          <FormField label="Código" htmlFor="codigo" error={form.formState.errors.codigo?.message}>
            <Input id="codigo" autoComplete="off" {...form.register('codigo')} />
          </FormField>
          <FormField label="Nombre" htmlFor="nombre" error={form.formState.errors.nombre?.message}>
            <Input id="nombre" {...form.register('nombre')} />
          </FormField>
        </FormLayout>
      </div>
      <section className="space-y-3 lg:col-span-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-medium text-foreground">Polígono de {titulo}</h3>
            <p className="text-sm text-muted-foreground">
              Clic en el mapa para agregar un punto en el lado más cercano. Arrastrá un punto para
              moverlo. Clic en un punto para elegirlo y quitarlo. Coordenadas UTM zona {ETIQUETA_ZONA_UTM}.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={vertices.length === 0}
              onClick={() => setVertices((actual) => actual.slice(0, -1))}
            >
              Quitar último
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={vertices.length === 0}
              onClick={() => setVertices([])}
            >
              Limpiar
            </Button>
          </div>
        </div>
        <PoligonoUtmMapa
          vertices={vertices}
          onPlace={(punto, despuesDe) =>
            setVertices((actual) => {
              const siguiente = [...actual]
              siguiente.splice(despuesDe + 1, 0, verticeNuevo(punto))
              return siguiente
            })
          }
          onMove={(index, punto) =>
            setVertices((actual) =>
              actual.map((item, itemIndex) =>
                itemIndex === index ? { ...item, este: punto.este, norte: punto.norte } : item,
              ),
            )
          }
          onRemove={(index) =>
            setVertices((actual) => actual.filter((_, itemIndex) => itemIndex !== index))
          }
        />
        <VerticesUtm vertices={vertices} onChange={setVertices} />
        <Button type="submit" disabled={submitting}>
          {submitting ? <Icon icon={LoaderCircle} className="animate-spin" /> : null}
          {initial ? 'Guardar cambios' : 'Registrar centro poblado'}
        </Button>
      </section>
    </form>
  )
}

function VerticesUtm({
  vertices,
  onChange,
}: {
  vertices: VerticeEditable[]
  onChange: (vertices: VerticeEditable[]) => void
}) {
  if (vertices.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Todavía no hay vértices. El primer clic en el mapa empieza el contorno.
      </p>
    )
  }

  function confirmar(index: number, campo: 'este' | 'norte', texto: string) {
    const valor = Number(texto.replace(',', '.'))
    if (!Number.isFinite(valor)) return
    const redondeado = Math.round(valor * 1000) / 1000
    onChange(
      vertices.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [campo]: redondeado } : item,
      ),
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full text-[13px]">
        <thead className="bg-secondary/50 text-left text-[11px] tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="w-14 px-2.5 py-2 font-semibold">N°</th>
            <th className="px-2.5 py-2 font-semibold">Este (m)</th>
            <th className="px-2.5 py-2 font-semibold">Norte (m)</th>
            <th className="w-24 px-2.5 py-2" />
          </tr>
        </thead>
        <tbody>
          {vertices.map((vertice, index) => (
            <tr key={vertice.clave} className="border-t border-border/70">
              <td className="px-2.5 py-1.5 tabular-nums">{index + 1}</td>
              <td className="px-2.5 py-1.5">
                <Input
                  key={`${vertice.clave}-este-${vertice.este}`}
                  aria-label={`Este del vértice ${index + 1}`}
                  className="h-8 tabular-nums"
                  inputMode="decimal"
                  defaultValue={formatoUtm(vertice.este)}
                  onBlur={(event) => confirmar(index, 'este', event.target.value)}
                />
              </td>
              <td className="px-2.5 py-1.5">
                <Input
                  key={`${vertice.clave}-norte-${vertice.norte}`}
                  aria-label={`Norte del vértice ${index + 1}`}
                  className="h-8 tabular-nums"
                  inputMode="decimal"
                  defaultValue={formatoUtm(vertice.norte)}
                  onBlur={(event) => confirmar(index, 'norte', event.target.value)}
                />
              </td>
              <td className="px-2.5 py-1.5 text-right">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2"
                  onClick={() => onChange(vertices.filter((_, itemIndex) => itemIndex !== index))}
                >
                  Quitar
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
