import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { SelectField } from '@/components/forms/SelectField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  asMoney,
  formatKes,
  type Requisition,
  type WorkflowActionPayload,
} from '@/features/requisitions/types/requisition.types'

export type WorkflowKind = 'review' | 'approve' | 'send-back' | 'reject'

export interface WorkflowActionDialogProps {
  kind: WorkflowKind | null
  requisition: Requisition | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (body: WorkflowActionPayload) => void
}

const COPY: Record<WorkflowKind, { title: string; description: string; confirm: string }> = {
  review: {
    title: 'Approve current step',
    description: 'Approves this workflow step and routes the requisition to the next approver.',
    confirm: 'Approve step',
  },
  approve: {
    title: 'Approve current step',
    description: 'If you leave the amount blank, the backend uses the estimated total.',
    confirm: 'Approve step',
  },
  'send-back': {
    title: 'Send back for revision',
    description: 'Choose who should receive this requisition and explain what must be revised.',
    confirm: 'Send back',
  },
  reject: {
    title: 'Reject requisition',
    description: 'A reason is stored on the requisition and shown to the requester.',
    confirm: 'Reject',
  },
}

export function WorkflowActionDialog({
  kind,
  requisition,
  isSaving,
  onOpenChange,
  onSubmit,
}: WorkflowActionDialogProps): ReactNode {
  const [comment, setComment] = useState('')
  const [amount, setAmount] = useState('')
  const [returnTarget, setReturnTarget] = useState<'INITIATOR' | 'PREVIOUS_STEP'>('INITIATOR')
  const [error, setError] = useState('')

  useEffect(() => {
    if (kind && requisition) {
      setComment('')
      setAmount(requisition.totalEstimatedAmount != null ? String(asMoney(requisition.totalEstimatedAmount)) : '')
      setReturnTarget('INITIATOR')
      setError('')
    }
  }, [kind, requisition])

  if (!kind || !requisition) return null

  const copy = COPY[kind]

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = comment.trim()
    if ((kind === 'reject' || kind === 'send-back') && !trimmed) {
      setError(kind === 'reject' ? 'A rejection reason is required.' : 'A reason is required.')
      return
    }
    setError('')
    if (kind === 'reject') {
      onSubmit({ reason: trimmed })
      return
    }
    if (kind === 'send-back') {
      onSubmit({ reason: trimmed, returnTarget })
      return
    }
    const body: WorkflowActionPayload = {}
    if (trimmed) body.comment = trimmed
    if (kind === 'approve') {
      const parsed = amount.trim() ? Number(amount) : undefined
      if (amount.trim() && (parsed === undefined || !Number.isFinite(parsed) || parsed < 0)) {
        setError('Approved amount must be a valid number.')
        return
      }
      if (parsed !== undefined) body.approvedAmount = parsed
    }
    onSubmit(body)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            {requisition.requisitionNumber ?? `Requisition ${requisition.id}`}. {copy.description}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {kind === 'approve' ? (
            <TextField
              label="Approved amount"
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              hint={`Estimated ${formatKes(requisition.totalEstimatedAmount)}`}
            />
          ) : null}
          {kind === 'send-back' ? (
            <SelectField
              label="Return to"
              value={returnTarget}
              onChange={(value) => setReturnTarget(value as 'INITIATOR' | 'PREVIOUS_STEP')}
              options={[
                { value: 'INITIATOR', label: 'Initiator' },
                { value: 'PREVIOUS_STEP', label: 'Previous workflow step' },
              ]}
              allowEmpty={false}
            />
          ) : null}
          <TextareaField
            label={kind === 'reject' || kind === 'send-back' ? 'Reason' : 'Comment'}
            name="workflow-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={4}
          />
          {error ? <p className="type-caption text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={kind === 'reject' ? 'destructive' : 'primary'} disabled={isSaving}>
              {isSaving ? 'Saving…' : copy.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
