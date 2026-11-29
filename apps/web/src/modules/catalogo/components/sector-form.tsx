import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button, Icon, Input, Select } from '@/design-system/atoms'
import { FormField } from '@/design-system/molecules'
import { FormLayout } from '@/design-system/templates'
import type { SectorCentroItem } from '@/modules/catalogo/api'
import {
  sectorCentroFormSchema,
  toSectorCentroPayload,
  type SectorCentroFormValues,
  type SectorCentroPayload,
} from '@/modules/catalogo/schemas'
import type { CatSector } from '@/shared/types/database'

export interface SectorFormProps {
  initial?: SectorCentroItem | null
  centros: CatSector[]
  centroInicial?: string
  submitting?: boolean
  onSubmit: (payload: SectorCentroPayload) => void
}

export function SectorForm({ initial, centros, centroInicial = '', submitting, onSubmit }: SectorFormProps) {
  const opciones = [...centros].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const form = useForm<SectorCentroFormValues>({
    resolver: zodResolver(sectorCentroFormSchema),
    defaultValues: initial
      ? { centro_id: initial.centro_id, nombre: initial.nombre }
      : { centro_id: centroInicial, nombre: '' },
  })

  return (
    <form onSubmit={form.handleSubmit((values) => onSubmit(toSectorCentroPayload(values)))} noValidate>
      <FormLayout
        columns={1}
        footer={
          <Button type="submit" disabled={submitting || opciones.length === 0}>
            {submitting ? <Icon icon={LoaderCircle} className="animate-spin" /> : null}
            {initial ? 'Guardar cambios' : 'Registrar sector'}
          </Button>
        }
      >
        <FormField
          label="Centro poblado"
          htmlFor="centro-sector"
          error={form.formState.errors.centro_id?.message}
        >
          <Select id="centro-sector" {...form.register('centro_id')}>
            <option value="">Seleccionar centro poblado</option>
            {opciones.map((centro) => (
              <option key={centro.id} value={centro.id}>
                {centro.codigo} · {centro.nombre}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label="Sector"
          htmlFor="nombre-sector"
          hint="Por ejemplo: Sector Sur, Sector Norte o Sector Centro."
          error={form.formState.errors.nombre?.message}
        >
          <Input id="nombre-sector" {...form.register('nombre')} />
        </FormField>
      </FormLayout>
    </form>
  )
}
