import { useState, type ReactNode } from 'react'

import { toUserMessage } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/feedback/PageStates'
import { WorkflowActionDialog, type WorkflowKind } from '@/features/requisitions/components/WorkflowActionDialog'
import {
  useCashAccountability,
  usePendingApprovals,
  useRequisitionDetails,
  useRequisitionMutations,
} from '@/features/requisitions/hooks/useRequisitions'
import { RequisitionDetailDialog } from '@/features/requisitions/components/RequisitionDetailDialog'
import { RequisitionOperationDialog } from '@/features/requisitions/components/RequisitionOperationDialog'
import type {
  CashAccountabilityItem,
  PendingApproval,
  Requisition,
  WorkflowActionPayload,
} from '@/features/requisitions/types/requisition.types'
import { formatKes, statusBadgeVariant, requisitionStatusLabel } from '@/features/requisitions/types/requisition.types'
import { useCampuses } from '@/features/lookups/useLookups'
import { SelectField } from '@/components/forms/SelectField'
import { displayValue, formatDateTime, formatPersonName } from '@/lib/format'

export function PendingApprovalsPanel(): ReactNode {
  const approvals = usePendingApprovals()
  const mutations = useRequisitionMutations()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [workflow, setWorkflow] = useState<WorkflowKind | null>(null)
  const details = useRequisitionDetails(selectedId)
  const selected = details.data?.requisition
    ?? approvals.data?.find((row) => row.requisition.id === selectedId)?.requisition
    ?? null
  const selectedApproval = approvals.data?.find((row) => row.requisition.id === selectedId)
  const isSaving = mutations.approve.isPending || mutations.sendBack.isPending || mutations.reject.isPending

  const runAction = (body: WorkflowActionPayload) => {
    if (!selected) return
    const callbacks = { onSuccess: () => { setWorkflow(null); setSelectedId(null) } }
    if (workflow === 'approve') mutations.approve.mutate({ id: selected.id, body }, callbacks)
    if (workflow === 'send-back') mutations.sendBack.mutate({ id: selected.id, body }, callbacks)
    if (workflow === 'reject') mutations.reject.mutate({ id: selected.id, body }, callbacks)
  }

  if (approvals.isError) {
    return <ErrorState message={toUserMessage(approvals.error)} onRetry={() => void approvals.refetch()} />
  }
  if (!approvals.isLoading && !(approvals.data?.length)) {
    return <EmptyState title="No pending approvals" description="Requisitions assigned to your workflow role will appear here." />
  }

  return (
    <div className="space-y-3">
      {approvals.isLoading ? <p className="type-body text-muted-foreground">Loading your approval inbox…</p> : null}
      {(approvals.data ?? []).map((approval: PendingApproval) => (
        <Card key={approval.requisition.id}>
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="type-heading">{approval.requisition.requisitionNumber ?? `Requisition ${approval.requisition.id}`}</h2>
                <Badge variant={statusBadgeVariant(approval.requisition.status)}>
                  {requisitionStatusLabel(approval.requisition.status)}
                </Badge>
              </div>
              <p className="type-body">{displayValue(approval.requisition.purpose)}</p>
              <p className="type-caption text-muted-foreground">
                Step {approval.stepOrder} · {approval.stepTitle} · {formatKes(approval.requisition.totalEstimatedAmount)}
                {approval.requisition.createdBy ? ` · ${formatPersonName(approval.requisition.createdBy)}` : ''}
              </p>
              <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
                <p className="type-caption font-semibold text-foreground">Action required</p>
                <p className="type-body mt-1">{approval.actionRequiredNote}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setSelectedId(approval.requisition.id)}>
                View timeline
              </Button>
              <Button type="button" onClick={() => { setSelectedId(approval.requisition.id); setWorkflow('approve') }}>
                Approve step
              </Button>
              <Button type="button" variant="outline" onClick={() => { setSelectedId(approval.requisition.id); setWorkflow('send-back') }}>
                Send back
              </Button>
              <Button type="button" variant="destructive" onClick={() => { setSelectedId(approval.requisition.id); setWorkflow('reject') }}>
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
      <RequisitionDetailDialog
        requisition={selected}
        {...(details.data ? { details: details.data } : {})}
        onOpenChange={(open) => { if (!open) setSelectedId(null) }}
      />
      <WorkflowActionDialog
        kind={workflow}
        requisition={selected ?? selectedApproval?.requisition ?? null}
        isSaving={isSaving}
        onOpenChange={(open) => { if (!open) setWorkflow(null) }}
        onSubmit={runAction}
      />
    </div>
  )
}

export function CashAccountabilityPanel(): ReactNode {
  const [campusId, setCampusId] = useState('')
  const campuses = useCampuses()
  const queue = useCashAccountability(campusId ? Number(campusId) : undefined)
  const mutations = useRequisitionMutations()
  const [selected, setSelected] = useState<Requisition | null>(null)
  const [operation, setOperation] = useState<'support' | null>(null)

  const queueItem = (item: CashAccountabilityItem): Requisition => ({
    id: item.requisitionId,
    requisitionNumber: item.requisitionNumber,
    status: 'DISBURSED',
    disbursedAmount: item.amount,
    ...(item.receiptDueAt !== undefined ? { receiptDueAt: item.receiptDueAt } : {}),
  })

  if (queue.isError) {
    return <ErrorState message={toUserMessage(queue.error)} onRetry={() => void queue.refetch()} />
  }

  return (
    <div className="space-y-4">
      <SelectField
        label="Campus"
        value={campusId}
        onChange={setCampusId}
        options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))}
        placeholder="All campuses"
      />
      {queue.isLoading ? <p className="type-body text-muted-foreground">Loading cash accountability…</p> : null}
      {!queue.isLoading && !queue.data?.length ? (
        <EmptyState title="No outstanding cash accountability" description="Cash disbursements awaiting a proof of payment will appear here." />
      ) : (
        <div className="space-y-3">
          {(queue.data ?? []).map((item) => (
            <Card key={item.requisitionId}>
              <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="type-heading">{item.requisitionNumber}</h2>
                    <Badge variant={item.status === 'OVERDUE' ? 'destructive' : 'warning'}>
                      {item.status === 'OVERDUE' ? 'Overdue' : 'Awaiting receipt'}
                    </Badge>
                  </div>
                  <p className="type-caption text-muted-foreground">
                    {item.campus} · {item.requester} · {formatKes(item.amount)}
                  </p>
                  <p className="type-caption text-muted-foreground">
                    Released {item.disbursedAt ? formatDateTime(item.disbursedAt) : 'date unavailable'}
                    {item.receiptDueAt ? ` · Due ${formatDateTime(item.receiptDueAt)}` : ' · 48-hour due date not recorded'}
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => { setSelected(queueItem(item)); setOperation('support') }}
                >
                  Attach support / POP
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <RequisitionOperationDialog
        operation={operation}
        requisition={selected}
        isSaving={mutations.attachSupport.isPending}
        onOpenChange={(open) => { if (!open) { setOperation(null); setSelected(null) } }}
        onRelease={() => undefined}
        onAttachSupport={(url) => {
          if (!selected) return
          mutations.attachSupport.mutate({ id: selected.id, url }, {
            onSuccess: () => { setOperation(null); setSelected(null) },
          })
        }}
      />
    </div>
  )
}
