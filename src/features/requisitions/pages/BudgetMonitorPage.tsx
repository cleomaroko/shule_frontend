import { PageHeader } from '@/components/feedback/PageStates'
import { BudgetMonitorPanel } from '@/features/requisitions/components/BudgetMonitorPanel'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function BudgetMonitorPage() {
  useDocumentTitle('Budget Monitor')
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Budget Monitor" description="Review term allocations, actuals, commitments, approvals, and available budget." />
      <BudgetMonitorPanel />
    </div>
  )
}
