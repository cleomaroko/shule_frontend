import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/feedback/PageStates'
import { ProcurementPanel } from '@/features/finance/components/ProcurementPanel'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function ProcurementPage() {
  useDocumentTitle('Procurement')
  const { user } = useAuth()
  const canProcurement = can(user?.role, 'procurement:access', user?.permissions)
  const canFinance = can(user?.role, 'finance:access', user?.permissions)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Procurement" description="Manage sourcing, requests for quotation, LPOs, and goods receiving." />
      <ProcurementPanel canProcurement={canProcurement} canFinance={canFinance} />
    </div>
  )
}
