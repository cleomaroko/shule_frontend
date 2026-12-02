import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { GoogleDriveDocumentField, type GoogleDriveDocumentFieldHandle } from '@/components/forms/GoogleDriveDocumentField'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Requisition } from '@/features/requisitions/types/requisition.types'
import { asMoney } from '@/features/requisitions/types/requisition.types'

export type RequisitionOperation = 'release' | 'support'

interface RequisitionOperationDialogProps {
  operation: RequisitionOperation | null
  requisition: Requisition | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onRelease: (body: {
    amount: number
    paymentMethod: string
    referenceNumber?: string
    receiptUrl?: string
    notes?: string
  }) => void
  onAttachSupport: (url: string) => void
}

export function RequisitionOperationDialog({
  operation,
  requisition,
  isSaving,
  onOpenChange,
  onRelease,
  onAttachSupport,
}: RequisitionOperationDialogProps): ReactNode {
  const [amount, setAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH_TENDE')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [receiptUrl, setReceiptUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const documentField = useRef<GoogleDriveDocumentFieldHandle>(null)

  useEffect(() => {
    if (!operation || !requisition) return
    setAmount(String(asMoney(requisition.approvedAmount || requisition.totalEstimatedAmount)))
    setPaymentMethod('CASH_TENDE')
    setReferenceNumber('')
    setReceiptUrl(requisition.proofOfPaymentUrl ?? '')
    setNotes('')
    setError('')
  }, [operation, requisition])

  if (!operation || !requisition) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    let documentUrl = receiptUrl.trim()
    try {
      documentUrl = (await documentField.current?.commit()) ?? documentUrl
    } catch {
      setError('Document upload failed. Check the upload message and try again, or remove the attachment.')
      return
    }
    if (operation === 'support') {
      if (!documentUrl) {
        setError('Enter the supporting document or proof-of-payment URL.')
        return
      }
      onAttachSupport(documentUrl)
      return
    }

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    onRelease({
      amount: parsedAmount,
      paymentMethod,
      ...(referenceNumber.trim() ? { referenceNumber: referenceNumber.trim() } : {}),
      ...(documentUrl ? { receiptUrl: documentUrl } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    })
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-xl">
        <DialogHeader>
          <DialogTitle>{operation === 'release' ? 'Release funds' : 'Attach support / POP'}</DialogTitle>
          <DialogDescription>
            {requisition.requisitionNumber ?? `Requisition ${requisition.id}`}
            {operation === 'release'
              ? ' — record a disbursement. CASH pipelines start the 48-hour accountability clock.'
              : ' — add a proof-of-payment or other supporting document.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {operation === 'release' ? (
            <>
              <TextField
                label="Amount released (KES)"
                type="number"
                min="0.01"
                step="any"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <SelectField
                label="Payment method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={[
                  { value: 'CASH_TENDE', label: 'Cash / Tende' },
                  { value: 'MPESA', label: 'M-Pesa' },
                  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
                  { value: 'EFT', label: 'EFT' },
                ]}
                allowEmpty={false}
              />
              <TextField
                label="Reference number (optional)"
                value={referenceNumber}
                onChange={(event) => setReferenceNumber(event.target.value)}
              />
              <GoogleDriveDocumentField
                ref={documentField}
                label="Receipt / POP attachment (optional)"
                value={receiptUrl}
                onChange={setReceiptUrl}
                hint="Optional. Attach a PDF or Word receipt; the Google Drive link is stored with this disbursement."
              />
              <TextField
                label="Or paste receipt URL"
                value={receiptUrl}
                onChange={(event) => setReceiptUrl(event.target.value)}
              />
              <TextareaField
                label="Notes (optional)"
                name="disbursement-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
              />
            </>
          ) : (
            <>
              <GoogleDriveDocumentField
                ref={documentField}
                label="Supporting document / POP"
                value={receiptUrl}
                onChange={setReceiptUrl}
                hint="Choose a PDF or Word file. You can also paste a previously stored document URL below."
              />
              <TextField
                label="Or paste supporting document URL"
                value={receiptUrl}
                onChange={(event) => setReceiptUrl(event.target.value)}
              />
            </>
          )}
          {error ? <p className="type-caption text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving…' : operation === 'release' ? 'Release funds' : 'Attach support'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
