import { AppShell } from '@/design-system/templates'
import { CentrosPobladosPanel } from '@/modules/configuracion/components/centros-poblados-panel'

export function CentrosPobladosPage() {
  return (
    <AppShell className="max-w-none">
      <CentrosPobladosPanel />
    </AppShell>
  )
}
