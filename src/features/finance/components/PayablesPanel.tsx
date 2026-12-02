import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { EmptyState, ErrorState } from '@/components/feedback/PageStates'
import { FormSection } from '@/components/forms/FormSection'
import {
  GoogleDriveDocumentField,
  type GoogleDriveDocumentFieldHandle,
} from '@/components/forms/GoogleDriveDocumentField'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { BreakdownCard, StatGrid } from '@/features/reports/components/ReportPrimitives'
import { useCampuses } from '@/features/lookups/useLookups'
import { usePayablesDashboard, usePayablesMutations } from '@/features/finance/hooks/usePayables'
import { usePurchaseOrderList } from '@/features/finance/hooks/useProcurement'
import {
  invoiceBadgeVariant,
  invoiceStatusLabel,
  type CaptureInvoicePayload,
  type Invoice,
  type SupplierPaymentPayload,
} from '@/features/finance/types/finance.types'
import { formatKes, todayIso } from '@/lib/format'

const PAYMENT_METHODS = ['Bank Transfer', 'Mpesa', 'Cash', 'Cheque']

export function PayablesPanel(): ReactNode {
  const { user } = useAuth()
  const canFinance = can(user?.role, 'finance:payables', user?.permissions)
  const campuses = useCampuses()
  const purchaseOrders = usePurchaseOrderList(undefined, canFinance)
  const [campusValue, setCampusValue] = useState('')
  const campusId = Number(campusValue) || undefined
  const dashboard = usePayablesDashboard(campusId, canFinance)
  const { captureInvoice, recordPayment } = usePayablesMutations()
  const documentRef = useRef<GoogleDriveDocumentFieldHandle>(null)
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [recentInvoice, setRecentInvoice] = useState<Invoice | null>(null)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [poId, setPoId] = useState('')
  const [totalAmount, setTotalAmount] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(todayIso())
  const [dueDate, setDueDate] = useState('')
  const [documentLink, setDocumentLink] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayIso())
  const [paymentNotes, setPaymentNotes] = useState('')
  const invoices = dashboard.data?.invoices ?? []
  const ageingRows = useMemo(() => [
    { label: 'Not yet due', count: Number(dashboard.data?.ageing?.notYetDue ?? 0) },
    { label: '1–30 days overdue', count: Number(dashboard.data?.ageing?.days1to30 ?? 0) },
    { label: '31–60 days overdue', count: Number(dashboard.data?.ageing?.days31to60 ?? 0) },
    { label: 'Over 60 days overdue', count: Number(dashboard.data?.ageing?.days60Plus ?? 0) },
  ], [dashboard.data?.ageing])

  const handleCapture = async (event: FormEvent) => {
    event.preventDefault()
    if (!canFinance) return
    const amount = Number(totalAmount)
    if (!invoiceNumber.trim()) {
      toast.error('Enter the supplier invoice number.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter an invoice total greater than zero.')
      return
    }
    let link = documentLink
    try {
      link = (await documentRef.current?.commit()) ?? documentLink
    } catch (error) {
      toast.error(toUserMessage(error))
      return
    }
    const body: CaptureInvoicePayload = {
      invoiceNumber: invoiceNumber.trim(),
      totalAmount: amount,
      invoiceDate,
      ...(Number(poId) > 0 ? { purchaseOrderId: Number(poId) } : {}),
      ...(dueDate ? { dueDate } : {}),
      ...(link.trim() ? { documentLink: link.trim() } : {}),
    }
    captureInvoice.mutate(body, {
      onSuccess: (saved) => {
        setRecentInvoice(saved)
        setInvoiceNumber('')
        setPoId('')
        setTotalAmount('')
        setDocumentLink('')
      },
    })
  }

  const openPayment = (invoice: Invoice) => {
    setSelectedInvoice(invoice)
    const balance = Math.max(0, Number(invoice.totalAmount ?? 0) - Number(invoice.amountPaid ?? 0))
    setPaymentAmount(balance ? String(balance) : '')
    setPaymentMethod('Bank Transfer')
    setPaymentReference('')
    setPaymentDate(todayIso())
    setPaymentNotes('')
  }

  const handlePayment = (event: FormEvent) => {
    event.preventDefault()
    if (!canFinance || !selectedInvoice) return
    const amount = Number(paymentAmount)
    const balance = Math.max(0, Number(selectedInvoice.totalAmount ?? 0) - Number(selectedInvoice.amountPaid ?? 0))
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter a payment amount greater than zero.')
      return
    }
    if (amount > balance) {
      toast.error(`Payment cannot exceed the remaining invoice balance of ${formatKes(balance)}.`)
      return
    }
    const body: SupplierPaymentPayload = {
      amount,
      paymentMethod,
      paymentDate,
      ...(paymentReference.trim() ? { referenceNumber: paymentReference.trim() } : {}),
      ...(paymentNotes.trim() ? { notes: paymentNotes.trim() } : {}),
    }
    recordPayment.mutate({ id: selectedInvoice.id, body }, {
      onSuccess: () => setSelectedInvoice(null),
    })
  }

  const columns: Array<DataColumn<Invoice>> = [
    { id: 'invoice', header: 'Invoice', cell: (row) => row.invoiceNumber || `#${row.id}` },
    { id: 'supplier', header: 'Supplier', cell: (row) => row.supplier?.name || '—' },
    { id: 'total', header: 'Total', cell: (row) => formatKes(row.totalAmount) },
    { id: 'paid', header: 'Paid', cell: (row) => formatKes(row.amountPaid), hideOnMobile: true },
    { id: 'due', header: 'Due', cell: (row) => row.dueDate || '—', hideOnMobile: true },
    { id: 'status', header: 'Status', cell: (row) => <Badge variant={invoiceBadgeVariant(row.status)}>{invoiceStatusLabel(row.status)}</Badge> },
    { id: 'match', header: 'Match', cell: (row) => row.threeWayMatchWarning ? <Badge variant="warning">Review required</Badge> : row.purchaseOrder ? <Badge variant="success">No warning</Badge> : <Badge variant="neutral">No LPO</Badge> },
    { id: 'payment', header: 'Action', cell: (row) => row.status !== 'PAID' && canFinance ? <Button size="sm" onClick={() => openPayment(row)}>Pay</Button> : '—' },
  ]

  if (!canFinance) {
    return <EmptyState title="Finance access required" description="Invoice capture, payment, and payables dashboard access require finance access." />
  }

  return (
    <div className="flex flex-col gap-6">
      {dashboard.isError ? <ErrorState message={toUserMessage(dashboard.error)} onRetry={() => void dashboard.refetch()} /> : null}
      <FormSection title="Supplier payables dashboard" description="Outstanding and overdue supplier invoices, ageing bands, and three-way match exceptions from the finance payables API.">
        <SelectField label="Campus" value={campusValue} onChange={setCampusValue} options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))} emptyLabel="All campuses" />
        <div className="sm:col-span-2">
          <StatGrid loading={dashboard.isLoading} items={[
            { label: 'Outstanding', value: formatKes(dashboard.data?.outstanding) },
            { label: 'Overdue', value: formatKes(dashboard.data?.overdue) },
            { label: 'Paid to date', value: formatKes(dashboard.data?.paidToDate) },
            { label: 'Invoices', value: String(dashboard.data?.invoiceCount ?? 0) },
            { label: 'Match warnings', value: String(dashboard.data?.threeWayMatchWarnings ?? 0) },
          ]} />
        </div>
        <div className="sm:col-span-2"><BreakdownCard title="Invoice ageing" rows={ageingRows} empty="No ageing figures available." /></div>
      </FormSection>
      {campuses.isError ? <ErrorState message={toUserMessage(campuses.error)} onRetry={() => void campuses.refetch()} /> : null}
      {purchaseOrders.isError ? <ErrorState message={toUserMessage(purchaseOrders.error)} onRetry={() => void purchaseOrders.refetch()} /> : null}

      <form onSubmit={(event) => void handleCapture(event)}>
        <FormSection title="Capture supplier invoice" description="POST /api/finance/payables/invoices. Linking an LPO enables the backend’s invoice-versus-PO-versus-GRN warning check.">
          <SelectField label="Purchase order (optional)" value={poId} onChange={setPoId} options={(purchaseOrders.data ?? []).map((po) => ({ value: String(po.id), label: `${po.poNumber || `LPO #${po.id}`} · ${po.supplier?.name || 'Supplier'} · ${formatKes(po.totalAmount)}` }))} emptyLabel="Not linked to an LPO" />
          <TextField label="Invoice number" value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} required />
          <TextField label="Invoice total (KES)" type="number" min="0.01" step="0.01" value={totalAmount} onChange={(event) => setTotalAmount(event.target.value)} required />
          <TextField label="Invoice date" type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} required />
          <TextField label="Due date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <div className="sm:col-span-2">
            <GoogleDriveDocumentField ref={documentRef} label="Supplier invoice document" value={documentLink} onChange={setDocumentLink} hint="Optional. The resulting URL is stored as documentLink." />
          </div>
          <div className="sm:col-span-2"><Button type="submit" isLoading={captureInvoice.isPending} loadingLabel="Capturing">Capture invoice</Button></div>
        </FormSection>
      </form>

      {recentInvoice?.threeWayMatchWarning ? (
        <Alert variant="warning">
          <AlertTitle><span className="inline-flex items-center gap-2"><Badge variant="warning">Three-way match warning</Badge> Invoice captured with an exception</span></AlertTitle>
          <AlertDescription>{recentInvoice.threeWayMatchNotes || 'Review the purchase order and goods receipt before payment.'}</AlertDescription>
        </Alert>
      ) : null}

      {invoices.length === 0 && !dashboard.isLoading ? (
        <EmptyState title="No supplier invoices" description="Captured invoices appear here with payment status and match warnings." />
      ) : (
        <DataTable columns={columns} rows={invoices} getRowId={(row) => row.id} isLoading={dashboard.isLoading} page={1} pageSize={invoices.length || 1} total={invoices.length} onPageChange={() => undefined} mobileCard={(row) => (
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-heading">{row.invoiceNumber || `Invoice #${row.id}`}</p><p className="type-caption text-muted-foreground">{row.supplier?.name || 'Supplier'} · due {row.dueDate || '—'}</p></div><Badge variant={invoiceBadgeVariant(row.status)}>{invoiceStatusLabel(row.status)}</Badge></div>
            <p className="type-body">{formatKes(row.amountPaid)} paid of {formatKes(row.totalAmount)}</p>
            {row.threeWayMatchWarning ? <Alert variant="warning"><AlertDescription>{row.threeWayMatchNotes || 'Three-way match requires review.'}</AlertDescription></Alert> : null}
            {row.status !== 'PAID' ? <Button size="sm" onClick={() => openPayment(row)}>Pay invoice</Button> : null}
          </div>
        )} />
      )}

      <Dialog open={selectedInvoice !== null} onOpenChange={(open) => { if (!open) setSelectedInvoice(null) }}>
        <DialogContent>
          {selectedInvoice ? (
            <form onSubmit={handlePayment} className="space-y-5">
              <DialogHeader>
                <DialogTitle>Pay supplier invoice</DialogTitle>
                <DialogDescription>{selectedInvoice.invoiceNumber || `Invoice #${selectedInvoice.id}`} · {selectedInvoice.supplier?.name || 'Supplier'} · balance {formatKes(Math.max(0, Number(selectedInvoice.totalAmount ?? 0) - Number(selectedInvoice.amountPaid ?? 0)))}{selectedInvoice.threeWayMatchWarning ? ' · three-way match warning' : ''}</DialogDescription>
              </DialogHeader>
              {selectedInvoice.threeWayMatchWarning ? <Alert variant="warning"><AlertTitle>Match exception</AlertTitle><AlertDescription>{selectedInvoice.threeWayMatchNotes || 'Confirm the invoice against the LPO and GRN before paying.'}</AlertDescription></Alert> : null}
              <TextField label="Payment amount (KES)" type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} required />
              <SelectField label="Payment method" value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_METHODS.map((method) => ({ value: method, label: method }))} allowEmpty={false} />
              <TextField label="Payment reference" value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} />
              <TextField label="Payment date" type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required />
              <TextareaField label="Notes" value={paymentNotes} onChange={(event) => setPaymentNotes(event.target.value)} rows={2} />
              <div className="flex justify-end"><Button type="submit" className="w-full sm:w-auto" isLoading={recordPayment.isPending} loadingLabel="Recording">Record payment</Button></div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
