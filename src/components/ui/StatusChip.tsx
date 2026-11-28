import type { Project } from '@/content/schema'

const statusLabels = {
  shipped: '✓ Shipped',
  'in-progress': 'In progress',
  design: 'Design',
  experiment: 'Experiment',
} as const satisfies Record<Project['status'], string>

export function StatusChip({ status }: { status: Project['status'] }) {
  return <span className="ui-chip ui-status-chip">{statusLabels[status]}</span>
}
