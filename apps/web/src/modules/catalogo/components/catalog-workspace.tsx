import type { ReactNode } from 'react'
import { RecordWorkspace } from '@/design-system/templates'

export interface CatalogWorkspaceProps {
  title: string
  description: string
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder: string
  filters?: ReactNode
  hasActiveFilters?: boolean
  onResetFilters?: () => void
  onNew: () => void
  list: ReactNode
  formTitle: string
  formDescription: string
  form: ReactNode
  below?: ReactNode
  wide?: boolean
  embedded?: boolean
}

export function CatalogWorkspace(props: CatalogWorkspaceProps) {
  return <RecordWorkspace {...props} />
}
