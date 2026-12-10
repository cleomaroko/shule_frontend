import { PageHeader } from '@/components/feedback/PageStates'
import { WorkflowSettingsPanel } from '@/features/requisitions/components/WorkflowSettingsPanel'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function WorkflowSettingsPage() {
  useDocumentTitle('Workflow Settings')
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Workflow Settings" description="Configure requisition categories, pipelines, workflows, steps, and roles." />
      <WorkflowSettingsPanel />
    </div>
  )
}
