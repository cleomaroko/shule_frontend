import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { EmptyState, ErrorState } from '@/components/feedback/PageStates'
import { FormSection } from '@/components/forms/FormSection'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSupplierList } from '@/features/suppliers/hooks/useSuppliers'
import { supplierIsActive } from '@/features/suppliers/types/supplier.types'
import { formatKes } from '@/lib/format'
import {
  useProcurementMutations,
  useProcurementNeedsAction,
  usePurchaseOrderDetails,
  usePurchaseOrderList,
  useRfqDetails,
  useRfqList,
} from '@/features/finance/hooks/useProcurement'
import {
  PO_PAYMENT_METHODS,
  poStatusLabel,
  type FinancePoReviewPayload,
  type PurchaseOrder,
  type PurchaseOrderItem,
} from '@/features/finance/types/finance.types'
import type { Requisition } from '@/features/requisitions/types/requisition.types'

interface ProcurementPanelProps {
  canProcurement: boolean
  canFinance: boolean
  ordersOnly?: boolean
}

export function ProcurementPanel({ canProcurement, canFinance, ordersOnly = false }: ProcurementPanelProps): ReactNode {
  const [rfqId, setRfqId] = useState<number | null>(null)
  const [poId, setPoId] = useState<number | null>(null)
  const requests = useProcurementNeedsAction(canProcurement)
  const rfqs = useRfqList(canProcurement)
  const purchaseOrders = usePurchaseOrderList(undefined, canProcurement || canFinance)
  const suppliers = useSupplierList(canProcurement)
  const rfqDetails = useRfqDetails(rfqId, canProcurement)
  const poDetails = usePurchaseOrderDetails(poId, canProcurement || canFinance)
  const mutations = useProcurementMutations()
  const activeSuppliers = (suppliers.data ?? []).filter(supplierIsActive)

  if (!canProcurement && !canFinance) {
    return <EmptyState title="Procurement or finance access required" description="This workspace follows the procurement and finance roles checked by the Java controllers." />
  }

  return (
    <Tabs defaultValue={ordersOnly || !canProcurement ? 'orders' : 'sourcing'}>
      {!ordersOnly ? <TabsList className="flex h-auto flex-wrap">
        {canProcurement ? <TabsTrigger value="sourcing">Sourcing queue</TabsTrigger> : null}
        {canProcurement ? <TabsTrigger value="rfqs">RFQs & quotations</TabsTrigger> : null}
        <TabsTrigger value="orders">LPOs & Receiving</TabsTrigger>
      </TabsList> : null}
      {!ordersOnly ? <TabsContent value="sourcing">
        {!canProcurement ? (
          <EmptyState title="Procurement access required" description="Creating and issuing RFQs requires procurement access." />
        ) : (
          <SourcingPanel
            requests={requests.data ?? []}
            suppliers={activeSuppliers}
            isLoading={requests.isLoading || suppliers.isLoading}
            error={requests.error || suppliers.error}
            onRetry={() => {
              void requests.refetch()
              void suppliers.refetch()
            }}
            onCreate={(body, done) => mutations.createRfq.mutate(body, {
              onSuccess: (saved) => {
                setRfqId(saved.id)
                done()
              },
            })}
            creating={mutations.createRfq.isPending}
          />
        )}
      </TabsContent> : null}
      {!ordersOnly ? <TabsContent value="rfqs">
        <RfqPanel
          canProcurement={canProcurement}
          rfqs={rfqs.data ?? []}
          suppliers={activeSuppliers}
          selectedId={rfqId}
          details={rfqDetails.data ?? null}
          isLoading={rfqs.isLoading || suppliers.isLoading}
          error={rfqs.error || suppliers.error || rfqDetails.error}
          onRetry={() => {
            void rfqs.refetch()
            void suppliers.refetch()
            if (rfqId) void rfqDetails.refetch()
          }}
          onSelect={setRfqId}
          onIssue={(id, manual) => mutations.issueRfq.mutate({ id, manual })}
          onRecord={(id, body, done) => mutations.recordQuotation.mutate({ id, body }, { onSuccess: done })}
          onAward={(id, body) => mutations.awardRfq.mutate({ id, body }, {
            onSuccess: (saved) => {
              setPoId(saved.id)
              setRfqId(null)
            },
          })}
          issuing={mutations.issueRfq.isPending}
          recording={mutations.recordQuotation.isPending}
          awarding={mutations.awardRfq.isPending}
        />
      </TabsContent> : null}
      <TabsContent value="orders">
        <PurchaseOrdersPanel
          canProcurement={ordersOnly ? false : canProcurement}
          canFinance={canFinance}
          orders={purchaseOrders.data ?? []}
          details={poDetails.data ?? null}
          selectedId={poId}
          isLoading={purchaseOrders.isLoading}
          error={purchaseOrders.error || poDetails.error}
          onRetry={() => {
            void purchaseOrders.refetch()
            if (poId) void poDetails.refetch()
          }}
          onSelect={setPoId}
          onReview={(id, body) => mutations.financeReview.mutate({ id, body })}
          onSend={(id) => mutations.sendPurchaseOrder.mutate(id)}
          onReceive={(id, body, done) => mutations.receiveGoods.mutate({ id, body }, { onSuccess: done })}
          reviewPending={mutations.financeReview.isPending}
          sendPending={mutations.sendPurchaseOrder.isPending}
          receivePending={mutations.receiveGoods.isPending}
        />
      </TabsContent>
    </Tabs>
  )
}

function SourcingPanel({
  requests,
  suppliers,
  isLoading,
  error,
  onRetry,
  onCreate,
  creating,
}: {
  requests: Requisition[]
  suppliers: Array<{ id: number; name: string }>
  isLoading: boolean
  error: unknown
  onRetry: () => void
  onCreate: (body: {
    requisitionId: number
    quotationDeadline?: string
    requiredDeliveryDate?: string
    scopeAndSpecifications?: string
    termsAndInstructions?: string
    supplierIds: number[]
  }, done: () => void) => void
  creating: boolean
}): ReactNode {
  const [requisitionId, setRequisitionId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [supplierIds, setSupplierIds] = useState<number[]>([])
  const [quotationDeadline, setQuotationDeadline] = useState('')
  const [requiredDeliveryDate, setRequiredDeliveryDate] = useState('')
  const [scope, setScope] = useState('')
  const [terms, setTerms] = useState('')
  const selectedRequest = requests.find((request) => String(request.id) === requisitionId)

  const addSupplier = () => {
    const id = Number(supplierId)
    if (!id || supplierIds.includes(id)) return
    setSupplierIds((current) => [...current, id])
    setSupplierId('')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!Number(requisitionId) || supplierIds.length === 0) {
      toast.error('Choose an approved requisition and at least one supplier.')
      return
    }
    onCreate({
      requisitionId: Number(requisitionId),
      supplierIds,
      ...(quotationDeadline ? { quotationDeadline } : {}),
      ...(requiredDeliveryDate ? { requiredDeliveryDate } : {}),
      ...(scope.trim() ? { scopeAndSpecifications: scope.trim() } : {}),
      ...(terms.trim() ? { termsAndInstructions: terms.trim() } : {}),
    }, () => {
      setRequisitionId('')
      setSupplierIds([])
      setScope('')
      setTerms('')
      setQuotationDeadline('')
      setRequiredDeliveryDate('')
    })
  }

  if (error) return <ErrorState message={toUserMessage(error)} onRetry={onRetry} />
  if (!isLoading && requests.length === 0) {
    return <EmptyState title="No approved requisitions need sourcing" description="Approved purchase and contracted pipeline requisitions appear here when the backend marks them as needing sourcing." />
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit}>
      <FormSection title="Create RFQ" description="Select an approved requisition and invite one or more active suppliers. The backend creates an open RFQ; use the RFQ tab to issue it.">
        <SelectField
          label="Approved requisition"
          value={requisitionId}
          onChange={setRequisitionId}
          options={requests.map((request) => ({
            value: String(request.id),
            label: `${request.requisitionNumber || `REQ #${request.id}`} · ${formatKes(request.approvedAmount)} · ${request.status || 'APPROVED'}`,
          }))}
          allowEmpty={false}
          placeholder="Select requisition"
        />
        <div className="flex items-end gap-2">
          <SelectField
            label="Invite supplier"
            value={supplierId}
            onChange={setSupplierId}
            options={suppliers.map((supplier) => ({ value: String(supplier.id), label: supplier.name }))}
            placeholder="Select supplier"
            containerClassName="min-w-0 flex-1"
          />
          <Button type="button" variant="outline" onClick={addSupplier} disabled={!supplierId}>Add</Button>
        </div>
        <div className="sm:col-span-2 flex flex-wrap gap-2">
          {supplierIds.map((id) => {
            const supplier = suppliers.find((item) => item.id === id)
            return (
              <Badge key={id} variant="neutral" className="gap-2">
                {supplier?.name ?? `Supplier #${id}`}
                <button type="button" aria-label={`Remove ${supplier?.name ?? 'supplier'}`} onClick={() => setSupplierIds((items) => items.filter((item) => item !== id))}>×</button>
              </Badge>
            )
          })}
          {supplierIds.length === 0 ? <p className="type-caption text-muted-foreground">Add at least one supplier.</p> : null}
        </div>
        <TextField label="Quotation deadline" type="date" value={quotationDeadline} onChange={(event) => setQuotationDeadline(event.target.value)} />
        <TextField label="Required delivery date" type="date" value={requiredDeliveryDate} onChange={(event) => setRequiredDeliveryDate(event.target.value)} />
        <TextareaField label="Scope and specifications" value={scope} onChange={(event) => setScope(event.target.value)} containerClassName="sm:col-span-2" rows={3} />
        <TextareaField label="Terms and instructions" value={terms} onChange={(event) => setTerms(event.target.value)} containerClassName="sm:col-span-2" rows={3} />
        {selectedRequest ? <p className="type-caption text-muted-foreground sm:col-span-2">{selectedRequest.purpose || 'Requisition details'} · Approved {formatKes(selectedRequest.approvedAmount)}</p> : null}
        <div className="sm:col-span-2">
          <Button type="submit" isLoading={creating} loadingLabel="Creating" disabled={isLoading || suppliers.length === 0}>Create RFQ</Button>
        </div>
      </FormSection>
      </form>
      {isLoading ? <p className="type-caption text-muted-foreground">Loading sourcing queue…</p> : null}
    </div>
  )
}

function RfqPanel({
  canProcurement,
  rfqs,
  suppliers,
  selectedId,
  details,
  isLoading,
  error,
  onRetry,
  onSelect,
  onIssue,
  onRecord,
  onAward,
  issuing,
  recording,
  awarding,
}: {
  canProcurement: boolean
  rfqs: Array<{ id: number; rfqNumber?: string | null; status?: string | null; requisition?: { requisitionNumber?: string | null } | null }>
  suppliers: Array<{ id: number; name: string }>
  selectedId: number | null
  details?: { rfq: { id: number; status?: string | null }; invitations: Array<{ id: number; supplier?: { id: number; name: string } | null; deliveryStatus?: string | null; errorMessage?: string | null }>; quotations: Array<{ id: number; supplier?: { id: number; name: string } | null; quotedAmount?: number | string | null; deliveryDays?: number | null; paymentTerms?: string | null; awarded?: boolean }> } | null
  isLoading: boolean
  error: unknown
  onRetry: () => void
  onSelect: (id: number | null) => void
  onIssue: (id: number, manual: boolean) => void
  onRecord: (id: number, body: { supplierId: number; quotedAmount: number; deliveryDays?: number; paymentTerms?: string; quotationDocumentUrl?: string; notes?: string }, done: () => void) => void
  onAward: (id: number, body: { quotationId: number; awardReason?: string; paymentMethod?: string }) => void
  issuing: boolean
  recording: boolean
  awarding: boolean
}): ReactNode {
  const [supplierId, setSupplierId] = useState('')
  const [quotedAmount, setQuotedAmount] = useState('')
  const [deliveryDays, setDeliveryDays] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('')
  const [documentUrl, setDocumentUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [manualIssue, setManualIssue] = useState(false)
  const [quotationId, setQuotationId] = useState('')
  const [awardReason, setAwardReason] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer')
  const selected = rfqs.find((item) => item.id === selectedId)
  const invitationSuppliers = useMemo(() => {
    const invitedIds = new Set((details?.invitations ?? []).map((invite) => invite.supplier?.id).filter((id): id is number => id != null))
    return suppliers.filter((supplier) => invitedIds.has(supplier.id))
  }, [details?.invitations, suppliers])

  if (error) return <ErrorState message={toUserMessage(error)} onRetry={onRetry} />

  const submitQuotation = (event: FormEvent) => {
    event.preventDefault()
    const amount = Number(quotedAmount)
    if (!selectedId || !Number(supplierId) || !Number.isFinite(amount) || amount <= 0) {
      toast.error('Choose the RFQ and supplier, then enter a valid quotation amount.')
      return
    }
    onRecord(selectedId, {
      supplierId: Number(supplierId),
      quotedAmount: amount,
      ...(deliveryDays ? { deliveryDays: Number(deliveryDays) } : {}),
      ...(paymentTerms.trim() ? { paymentTerms: paymentTerms.trim() } : {}),
      ...(documentUrl.trim() ? { quotationDocumentUrl: documentUrl.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }, () => {
      setQuotedAmount('')
      setDeliveryDays('')
      setDocumentUrl('')
      setNotes('')
    })
  }

  const submitAward = (event: FormEvent) => {
    event.preventDefault()
    if (!selectedId || !Number(quotationId)) {
      toast.error('Select a quotation to award.')
      return
    }
    onAward(selectedId, {
      quotationId: Number(quotationId),
      ...(awardReason.trim() ? { awardReason: awardReason.trim() } : {}),
      paymentMethod,
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <FormSection title="RFQs" description="Issue RFQs to invited suppliers and record the quotations they submit.">
        {rfqs.length === 0 && !isLoading ? <p className="type-caption text-muted-foreground sm:col-span-2">No RFQs created yet.</p> : null}
        <div className="sm:col-span-2 grid gap-3 md:grid-cols-2">
          {rfqs.map((rfq) => (
            <div key={rfq.id} className={`rounded-xl border p-4 ${selectedId === rfq.id ? 'border-primary' : 'border-border'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button type="button" className="min-w-0 text-left" onClick={() => onSelect(rfq.id)}>
                  <p className="type-heading">{rfq.rfqNumber || `RFQ #${rfq.id}`}</p>
                  <p className="type-caption text-muted-foreground">{rfq.requisition?.requisitionNumber || 'Requisition'} · {rfq.status || 'OPEN'}</p>
                </button>
                <Badge variant={rfq.status === 'AWARDED' ? 'success' : 'neutral'}>{rfq.status || 'OPEN'}</Badge>
              </div>
              {canProcurement && rfq.status === 'OPEN' ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="type-caption inline-flex items-center gap-2">
                    <input type="checkbox" checked={manualIssue} onChange={(event) => setManualIssue(event.target.checked)} />
                    Mark as manually issued
                  </label>
                  <Button size="sm" variant="outline" onClick={() => onIssue(rfq.id, manualIssue)} isLoading={issuing} loadingLabel="Issuing">Issue RFQ</Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </FormSection>

      {selected ? (
        <>
          {details ? (
            <FormSection title={`${details.rfq.status || 'RFQ'} details`} description={`${selected.rfqNumber || `RFQ #${selected.id}`} · supplier invitation and quotation status`}>
              {details.invitations.map((invite) => (
                <div key={invite.id} className="rounded-lg border border-border p-3">
                  <p className="type-label">{invite.supplier?.name || 'Supplier'}</p>
                  <p className="type-caption text-muted-foreground">{invite.deliveryStatus || 'Not issued'}{invite.errorMessage ? ` · ${invite.errorMessage}` : ''}</p>
                </div>
              ))}
              {details.quotations.length > 0 ? (
                <div className="sm:col-span-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2">Supplier</th><th>Amount</th><th>Delivery</th><th>Terms</th><th>Status</th></tr></thead>
                    <tbody>{details.quotations.map((quote) => <tr key={quote.id} className="border-b border-border/70"><td className="py-2">{quote.supplier?.name || '—'}</td><td>{formatKes(quote.quotedAmount)}</td><td>{quote.deliveryDays ? `${quote.deliveryDays} days` : '—'}</td><td>{quote.paymentTerms || '—'}</td><td>{quote.awarded ? 'Awarded' : 'Received'}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="type-caption text-muted-foreground sm:col-span-2">No quotations recorded.</p>}
            </FormSection>
          ) : isLoading ? <p className="type-caption text-muted-foreground">Loading RFQ details…</p> : null}

          {canProcurement && details && details.rfq.status !== 'AWARDED' ? (
            <>
              <form onSubmit={submitQuotation}>
                <FormSection title="Record quotation" description="Submit the supplier, quoted amount, delivery estimate, and optional supporting document URL.">
                  <SelectField label="Supplier" value={supplierId} onChange={setSupplierId} options={(invitationSuppliers.length ? invitationSuppliers : suppliers).map((supplier) => ({ value: String(supplier.id), label: supplier.name }))} allowEmpty={false} placeholder="Select supplier" />
                  <TextField label="Quoted amount (KES)" type="number" min="0.01" step="0.01" value={quotedAmount} onChange={(event) => setQuotedAmount(event.target.value)} required />
                  <TextField label="Delivery days" type="number" min="1" value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)} />
                  <TextField label="Payment terms" value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} placeholder="Pay after delivery" />
                  <TextField label="Quotation document URL" type="url" value={documentUrl} onChange={(event) => setDocumentUrl(event.target.value)} />
                  <TextareaField label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
                  <div className="sm:col-span-2"><Button type="submit" isLoading={recording} loadingLabel="Saving">Record quotation</Button></div>
                </FormSection>
              </form>

              {details?.quotations.length ? (
                <form onSubmit={submitAward}>
                  <FormSection title="Award quotation" description="Awarding creates an LPO in PENDING_FINANCE_APPROVAL.">
                    <SelectField label="Winning quotation" value={quotationId} onChange={setQuotationId} options={details.quotations.map((quote) => ({ value: String(quote.id), label: `${quote.supplier?.name || `Quote #${quote.id}`} · ${formatKes(quote.quotedAmount)}` }))} allowEmpty={false} placeholder="Select quote" />
                    <SelectField label="Payment method" value={paymentMethod} onChange={setPaymentMethod} options={PO_PAYMENT_METHODS.map((method) => ({ value: method, label: method }))} allowEmpty={false} />
                    <TextField label="Award reason" value={awardReason} onChange={(event) => setAwardReason(event.target.value)} placeholder="Lowest evaluated quotation" />
                    <div className="sm:col-span-2"><Button type="submit" isLoading={awarding} loadingLabel="Awarding">Award and create LPO</Button></div>
                  </FormSection>
                </form>
              ) : null}
            </>
          ) : null}
        </>
      ) : <EmptyState title="Select an RFQ" description="Choose an RFQ above to view invited suppliers and quotations." />}
    </div>
  )
}

function PurchaseOrdersPanel({
  canProcurement,
  canFinance,
  orders,
  details,
  selectedId,
  isLoading,
  error,
  onRetry,
  onSelect,
  onReview,
  onSend,
  onReceive,
  reviewPending,
  sendPending,
  receivePending,
}: {
  canProcurement: boolean
  canFinance: boolean
  orders: PurchaseOrder[]
  details?: { po: PurchaseOrder; items: PurchaseOrderItem[]; deliveries: Array<{ id: number; grnNumber?: string | null; receivedAt?: string | null; itemsSummary?: string | null }> } | null
  selectedId: number | null
  isLoading: boolean
  error: unknown
  onRetry: () => void
  onSelect: (id: number | null) => void
  onReview: (id: number, body: FinancePoReviewPayload) => void
  onSend: (id: number) => void
  onReceive: (id: number, body: { deliveryNoteNumber?: string; supportingDocumentUrl?: string; notes?: string; acceptedByItemId: Record<number, number> }, done: () => void) => void
  reviewPending: boolean
  sendPending: boolean
  receivePending: boolean
}): ReactNode {
  const [comment, setComment] = useState('')
  const [decision, setDecision] = useState<FinancePoReviewPayload['decision']>('APPROVE')
  const [deliveryNote, setDeliveryNote] = useState('')
  const [supportingDocumentUrl, setSupportingDocumentUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [quantities, setQuantities] = useState<Record<number, string>>({})
  const selected = orders.find((order) => order.id === selectedId)

  useEffect(() => {
    if (!details?.items) return
    setQuantities(Object.fromEntries(details.items.map((item) => [
      item.id,
      String(Math.max(0, (item.quantityOrdered ?? 0) - (item.quantityReceived ?? 0))),
    ])))
  }, [details?.po.id, details?.items])

  const rows: Array<DataColumn<PurchaseOrder>> = [
    { id: 'po', header: 'LPO', cell: (row) => row.poNumber || `PO #${row.id}` },
    { id: 'supplier', header: 'Supplier', cell: (row) => row.supplier?.name || '—' },
    { id: 'total', header: 'Total', cell: (row) => formatKes(row.totalAmount) },
    { id: 'status', header: 'Status', cell: (row) => <Badge variant={row.status === 'APPROVED' || row.status === 'RECEIVED' ? 'success' : row.status === 'REJECTED' ? 'destructive' : 'warning'}>{poStatusLabel(row.status)}</Badge> },
    { id: 'actions', header: 'Details', cell: (row) => <Button size="sm" variant="outline" onClick={() => onSelect(row.id)}>{selectedId === row.id ? 'Selected' : 'Open'}</Button> },
  ]

  const submitReview = (event: FormEvent) => {
    event.preventDefault()
    if (!selectedId) return
    if (decision !== 'APPROVE' && !comment.trim()) {
      toast.error('Add a comment when returning or rejecting an LPO.')
      return
    }
    onReview(selectedId, { decision, ...(comment.trim() ? { comment: comment.trim() } : {}) })
    setComment('')
  }

  const submitReceipt = (event: FormEvent) => {
    event.preventDefault()
    if (!selectedId || !details) return
    const acceptedByItemId = Object.fromEntries(details.items.map((item) => {
      const value = Number(quantities[item.id] ?? '0')
      return [item.id, Number.isFinite(value) ? value : 0]
    }))
    if (Object.values(acceptedByItemId).every((quantity) => quantity <= 0)) {
      toast.error('Enter a received quantity greater than zero.')
      return
    }
    onReceive(selectedId, {
      acceptedByItemId,
      ...(deliveryNote.trim() ? { deliveryNoteNumber: deliveryNote.trim() } : {}),
      ...(supportingDocumentUrl.trim() ? { supportingDocumentUrl: supportingDocumentUrl.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }, () => {
      setDeliveryNote('')
      setSupportingDocumentUrl('')
      setNotes('')
    })
  }

  if (error) return <ErrorState message={toUserMessage(error)} onRetry={onRetry} />

  return (
    <div className="flex flex-col gap-6">
      {orders.length === 0 && !isLoading ? <EmptyState title="No purchase orders" description="LPOs appear here after an RFQ award and remain listed through finance review, sending, and receiving." /> : (
        <DataTable columns={rows} rows={orders} getRowId={(row) => row.id} isLoading={isLoading} page={1} pageSize={orders.length || 1} total={orders.length} onPageChange={() => undefined} mobileCard={(row) => (
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-heading">{row.poNumber || `PO #${row.id}`}</p><p className="type-caption text-muted-foreground">{row.supplier?.name || 'Supplier'} · {formatKes(row.totalAmount)}</p></div><Badge variant="neutral">{poStatusLabel(row.status)}</Badge></div>
        )} />
      )}
      {selected ? (
        <>
          <FormSection title={`${selected.poNumber || `LPO #${selected.id}`} · ${poStatusLabel(selected.status)}`} description={`${selected.supplier?.name || 'Supplier'} · ${formatKes(selected.totalAmount)}${selected.financeComment ? ` · Finance: ${selected.financeComment}` : ''}`}>
            {details?.items.map((item) => (
              <div key={item.id} className="rounded-lg border border-border p-3">
                <p className="type-label">{item.description || `Line item #${item.id}`}</p>
                <p className="type-caption text-muted-foreground">Ordered {item.quantityOrdered ?? 0} {item.unitName || ''} · received {item.quantityReceived ?? 0}</p>
              </div>
            ))}
            {details?.deliveries.map((receipt) => (
              <div key={receipt.id} className="rounded-lg border border-border p-3">
                <p className="type-label">{receipt.grnNumber || `GRN #${receipt.id}`}</p>
                <p className="type-caption text-muted-foreground">{receipt.receivedAt || 'Received'} · {receipt.itemsSummary || 'Goods receipt'}</p>
              </div>
            ))}
            {!details ? <p className="type-caption text-muted-foreground">Loading LPO details…</p> : null}
            {canProcurement && selected.status === 'APPROVED' ? <div className="sm:col-span-2"><Button onClick={() => onSend(selected.id)} isLoading={sendPending} loadingLabel="Sending">Send LPO to supplier</Button></div> : null}
          </FormSection>

          {canFinance && selected.status === 'PENDING_FINANCE_APPROVAL' ? (
            <form onSubmit={submitReview}>
              <FormSection title="Finance LPO review" description="Choose approve, return to procurement, or reject. A note is required for returns and rejections.">
                <SelectField label="Decision" value={decision} onChange={(value) => setDecision(value as FinancePoReviewPayload['decision'])} options={[{ value: 'APPROVE', label: 'Approve' }, { value: 'RETURN', label: 'Return to procurement' }, { value: 'REJECT', label: 'Reject' }]} allowEmpty={false} />
                <TextareaField label="Comment" value={comment} onChange={(event) => setComment(event.target.value)} rows={3} />
                <div className="sm:col-span-2"><Button type="submit" isLoading={reviewPending} loadingLabel="Saving review">Submit finance review</Button></div>
              </FormSection>
            </form>
          ) : null}

          {canProcurement && (selected.status === 'SENT_TO_SUPPLIER' || selected.status === 'PARTIALLY_RECEIVED') ? (
            <form onSubmit={submitReceipt}>
              <FormSection title="Goods receiving / GRN" description="Enter quantities accepted now for each LPO line. The backend records a GoodsReceipt and updates the LPO received status.">
                {details?.items.map((item) => <TextField key={item.id} label={`${item.description || `Item #${item.id}`} · remaining ${Math.max(0, (item.quantityOrdered ?? 0) - (item.quantityReceived ?? 0))}`} type="number" min="0" max={Math.max(0, (item.quantityOrdered ?? 0) - (item.quantityReceived ?? 0))} step="0.01" value={quantities[item.id] ?? ''} onChange={(event) => setQuantities((current) => ({ ...current, [item.id]: event.target.value }))} />)}
                <TextField label="Delivery note number" value={deliveryNote} onChange={(event) => setDeliveryNote(event.target.value)} />
                <TextField label="Supporting document URL" type="url" value={supportingDocumentUrl} onChange={(event) => setSupportingDocumentUrl(event.target.value)} />
                <TextareaField label="Receiving notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
                <div className="sm:col-span-2"><Button type="submit" isLoading={receivePending} loadingLabel="Recording" disabled={!details?.items.length}>Record GRN</Button></div>
              </FormSection>
            </form>
          ) : null}
        </>
      ) : <EmptyState title="Select an LPO" description="Open an LPO to review it, send it to the supplier, or record goods received." />}
    </div>
  )
}
