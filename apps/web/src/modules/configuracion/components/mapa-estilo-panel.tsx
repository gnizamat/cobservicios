import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button, Icon } from '@/design-system/atoms'
import { FormField } from '@/design-system/molecules'
import { FormLayout } from '@/design-system/templates'
import { useEstiloMapa, useGuardarEstiloMapa, type MapaEstilo } from '@/modules/configuracion/api'
import { mapaEstiloSchema, type MapaEstiloValues } from '@/modules/configuracion/schemas'
import { SIMBOLOS_CENTROIDE, svgCentroide, type SimboloCentroide } from '@/shared/maps/estilo-mapa'

const ETIQUETAS: Record<SimboloCentroide, string> = {
  circulo: 'Círculo',
  cuadrado: 'Cuadrado',
  rombo: 'Rombo',
  triangulo: 'Triángulo',
  pin: 'Pin',
}

export function MapaEstiloPanel({ onSaved }: { onSaved: () => void }) {
  const estilo = useEstiloMapa()
  const guardar = useGuardarEstiloMapa()

  if (estilo.isLoading) {
    return <p className="text-sm text-muted-foreground">Cargando el estilo del mapa…</p>
  }
  if (estilo.isError || !estilo.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        No se pudo cargar el estilo del mapa.
      </p>
    )
  }

  return (
    <MapaEstiloForm
      key={estilo.data.updatedAt}
      estilo={estilo.data}
      submitting={guardar.isPending}
      error={guardar.isError ? 'No se pudo guardar el estilo del mapa.' : null}
      onSubmit={(values) => {
        guardar.mutate(values, { onSuccess: onSaved })
      }}
    />
  )
}

function MapaEstiloForm({
  estilo,
  submitting,
  error,
  onSubmit,
}: {
  estilo: MapaEstilo
  submitting: boolean
  error: string | null
  onSubmit: (values: MapaEstiloValues) => void
}) {
  const form = useForm<MapaEstiloValues>({
    resolver: zodResolver(mapaEstiloSchema),
    defaultValues: {
      calleColor: estilo.calleColor,
      calleGrosor: estilo.calleGrosor,
      centroideSimbolo: estilo.centroideSimbolo,
      centroideColor: estilo.centroideColor,
    },
  })
  const color = useWatch({ control: form.control, name: 'calleColor' })
  const grosor = useWatch({ control: form.control, name: 'calleGrosor' })
  const colorCentroide = useWatch({ control: form.control, name: 'centroideColor' })

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="max-w-xl space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Trazo y centroides</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          El color y el grosor se aplican a las líneas de las calles. El símbolo y su color marcan el centroide de cada predio.
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <FormLayout
        columns={1}
        footer={
          <Button type="submit" disabled={submitting}>
            {submitting ? <Icon icon={LoaderCircle} className="animate-spin" /> : null}
            Guardar estilo
          </Button>
        }
      >
        <FormField label="Color de la línea" htmlFor="calle-color" error={form.formState.errors.calleColor?.message}>
          <Controller
            name="calleColor"
            control={form.control}
            render={({ field }) => (
              <div className="flex items-center gap-3">
                <input
                  id="calle-color"
                  type="color"
                  className="h-10 w-14 cursor-pointer rounded-lg border border-border bg-card p-1"
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
                <span className="text-sm tabular-nums text-muted-foreground">{field.value}</span>
              </div>
            )}
          />
        </FormField>
        <FormField
          label="Grosor de la línea"
          htmlFor="calle-grosor"
          hint={`${grosor} px`}
          error={form.formState.errors.calleGrosor?.message}
        >
          <Controller
            name="calleGrosor"
            control={form.control}
            render={({ field }) => (
              <input
                id="calle-grosor"
                type="range"
                min={1}
                max={12}
                step={1}
                className="w-full accent-primary"
                value={field.value}
                onChange={(event) => field.onChange(event.target.valueAsNumber)}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </FormField>
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-3" aria-hidden="true">
          <div className="h-8 w-full" style={{ background: color, height: Math.max(grosor, 1) }} />
        </div>
        <Controller
          name="centroideSimbolo"
          control={form.control}
          render={({ field }) => (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Símbolo del centroide</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {SIMBOLOS_CENTROIDE.map((opcion) => {
                  const activo = field.value === opcion
                  return (
                    <label
                      key={opcion}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2 text-xs ${
                        activo
                          ? 'border-primary bg-secondary font-medium text-foreground'
                          : 'border-border text-muted-foreground'
                      }`}
                    >
                      <input
                        type="radio"
                        className="sr-only"
                        name={field.name}
                        value={opcion}
                        checked={activo}
                        onChange={() => field.onChange(opcion)}
                        onBlur={field.onBlur}
                        ref={opcion === 'circulo' ? field.ref : undefined}
                      />
                      <span dangerouslySetInnerHTML={{ __html: svgCentroide(opcion, 28, colorCentroide) }} />
                      {ETIQUETAS[opcion]}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )}
        />
        {form.formState.errors.centroideSimbolo?.message ? (
          <p className="text-sm text-destructive">{form.formState.errors.centroideSimbolo.message}</p>
        ) : null}
        <FormField
          label="Color del símbolo"
          htmlFor="centroide-color"
          error={form.formState.errors.centroideColor?.message}
        >
          <Controller
            name="centroideColor"
            control={form.control}
            render={({ field }) => (
              <div className="flex items-center gap-3">
                <input
                  id="centroide-color"
                  type="color"
                  className="h-10 w-14 cursor-pointer rounded-lg border border-border bg-card p-1"
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
                <span className="text-sm tabular-nums text-muted-foreground">{field.value}</span>
              </div>
            )}
          />
        </FormField>
      </FormLayout>
    </form>
  )
}
