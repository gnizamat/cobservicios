import { Building2, MapPin, Spline } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Icon } from '@/design-system/atoms'
import { AppShell } from '@/design-system/templates'
import {
  useOrganizacion,
  useRemoveLogo,
  useSaveDatosJass,
  useSaveUbicacion,
  useUploadLogo,
} from '@/modules/configuracion/api'
import { MapaEstiloPanel } from '@/modules/configuracion/components/mapa-estilo-panel'
import { DatosJassForm } from '@/modules/configuracion/components/datos-jass-form'
import { UbicacionForm } from '@/modules/configuracion/components/ubicacion-form'
import { cn } from '@/shared/lib/utils'

const secciones = [
  { id: 'datos', label: 'Datos de la JASS', icon: Building2 },
  { id: 'ubicacion', label: 'Ubicación', icon: MapPin },
  { id: 'mapa', label: 'Trazo y centroides', icon: Spline },
] as const

type SeccionId = (typeof secciones)[number]['id']

function seccionDesde(valor: string | null): SeccionId {
  return secciones.some((item) => item.id === valor) ? (valor as SeccionId) : 'datos'
}

export function OrganizacionPage() {
  const [params, setParams] = useSearchParams()
  const pedido = params.get('seccion')
  const seccion = seccionDesde(pedido)
  const [notice, setNotice] = useState<string | null>(null)
  const organizacion = useOrganizacion()
  const saveDatos = useSaveDatosJass()
  const saveUbicacion = useSaveUbicacion()
  const uploadLogo = useUploadLogo()
  const removeLogo = useRemoveLogo()
  const error =
    (organizacion.error as Error | null)?.message ??
    (saveDatos.error as Error | null)?.message ??
    (saveUbicacion.error as Error | null)?.message ??
    (uploadLogo.error as Error | null)?.message ??
    (removeLogo.error as Error | null)?.message ??
    null

  if (pedido === 'centros') return <Navigate to="/catalogo/centros-poblados" replace />
  if (pedido === 'calles') return <Navigate to="/catalogo/calles" replace />

  return (
    <AppShell>
      <header className="mb-6 space-y-1">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">
          Configuración de la JASS
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Nombre, logo y contacto de la junta, la sede en el mapa y el estilo del trazo.
        </p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Secciones de configuración" className="flex flex-col gap-1">
          {secciones.map((item) => {
            const active = seccion === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setNotice(null)
                  if (item.id === 'datos') setParams({}, { replace: true })
                  else setParams({ seccion: item.id }, { replace: true })
                }}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-muted-foreground hover:bg-secondary hover:text-foreground',
                  active && 'bg-secondary font-medium text-foreground',
                )}
              >
                <Icon icon={item.icon} size={16} />
                {item.label}
              </button>
            )
          })}
        </nav>
        <section className="min-w-0">
          {notice ? (
            <p role="status" className="mb-3 text-sm text-foreground">
              {notice}
            </p>
          ) : null}
          {(seccion === 'datos' || seccion === 'ubicacion') && error ? (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {seccion === 'mapa' ? (
            <MapaEstiloPanel onSaved={() => setNotice('Se guardó el estilo del mapa.')} />
          ) : organizacion.isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando la configuración…</p>
          ) : organizacion.data && seccion === 'datos' ? (
            <DatosJassForm
              key={`${organizacion.data.updated_at}-${organizacion.data.logo_path}`}
              organizacion={organizacion.data}
              submitting={saveDatos.isPending}
              uploading={uploadLogo.isPending}
              removing={removeLogo.isPending}
              onSubmit={(values) => {
                saveDatos.mutate(values, { onSuccess: () => setNotice('Se guardaron los datos de la JASS.') })
              }}
              onUploadLogo={(file) => {
                uploadLogo.mutate(file, { onSuccess: () => setNotice('Se actualizó el logo.') })
              }}
              onRemoveLogo={() => {
                removeLogo.mutate(undefined, { onSuccess: () => setNotice('Se quitó el logo.') })
              }}
            />
          ) : organizacion.data ? (
            <UbicacionForm
              key={`${organizacion.data.latitud}-${organizacion.data.longitud}`}
              organizacion={organizacion.data}
              submitting={saveUbicacion.isPending}
              onSubmit={(values) => {
                saveUbicacion.mutate(values, { onSuccess: () => setNotice('Se guardó la ubicación.') })
              }}
            />
          ) : null}
        </section>
      </div>
    </AppShell>
  )
}
