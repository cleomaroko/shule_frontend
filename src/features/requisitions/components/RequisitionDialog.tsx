import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'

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
import type { Campus, Department } from '@/features/lookups/lookups.types'
import {
  FULFILLMENT_SOURCES,
  REQUISITION_TYPES,
  asMoney,
  defaultFulfillment,
  fulfillmentLabel,
  formatKes,
  requisitionTypeLabel,
  todayIso,
  type CostCenter,
  type CreateRequisitionPayload,
  type FulfillmentSource,
  type RequisitionType,
} from '@/features/requisitions/types/requisition.types'
import { useBudgetAccounts, useWorkflowCatalogs } from '@/features/requisitions/hooks/useRequisitions'
import type { ItemUnit, StoreItem, StoreLocation } from '@/features/store/types/store.types'
import type { Supplier } from '@/features/suppliers/types/supplier.types'

export interface RequisitionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSaving: boolean
  campuses: Campus[]
  departments: Department[]
  costCenters: CostCenter[]
  terms: Array<{ id: number; name: string }>
  stores: StoreLocation[]
  items: StoreItem[]
  units: ItemUnit[]
  suppliers: Supplier[]
  onSubmit: (body: CreateRequisitionPayload) => void
}

interface LineForm {
  key: string
  storeItemId: string
  description: string
  quantity: string
  unitId: string
  unitPrice: string
  fulfillmentSource: FulfillmentSource
}

interface FormState {
  requisitionDate: string
  type: RequisitionType
  workflowCategoryCode: string
  executionPipelineCode: string
  termId: string
  campusId: string
  departmentId: string
  costCenterId: string
  budgetAccountId: string
  sourceStoreId: string
  destinationStoreId: string
  supplierId: string
  purpose: string
  documentUrl: string
  emergency: boolean
  saveAsDraft: boolean
  lines: LineForm[]
}

function newLine(type: RequisitionType): LineForm {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    storeItemId: '',
    description: '',
    quantity: '1',
    unitId: '',
    unitPrice: '0',
    fulfillmentSource: defaultFulfillment(type),
  }
}

function emptyForm(): FormState {
  const type: RequisitionType = 'PURCHASE_SUPPLIER'
  return {
    requisitionDate: todayIso(),
    type,
    workflowCategoryCode: 'CAMPUS',
    executionPipelineCode: 'PROCUREMENT',
    termId: '',
    campusId: '',
    departmentId: '',
    costCenterId: '',
    budgetAccountId: '',
    sourceStoreId: '',
    destinationStoreId: '',
    supplierId: '',
    purpose: '',
    documentUrl: '',
    emergency: false,
    saveAsDraft: false,
    lines: [newLine(type)],
  }
}

function optionalId(value: string): number | undefined {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

function lineTotal(line: LineForm): number {
  const qty = Number(line.quantity)
  const price = Number(line.unitPrice)
  if (!Number.isFinite(qty) || !Number.isFinite(price)) return 0
  return qty * price
}

export function RequisitionDialog({
  open,
  onOpenChange,
  isSaving,
  campuses,
  departments,
  costCenters,
  terms,
  stores,
  items,
  units,
  suppliers,
  onSubmit,
}: RequisitionDialogProps): ReactNode {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState('')
  const documentField = useRef<GoogleDriveDocumentFieldHandle>(null)
  const workflowCatalogs = useWorkflowCatalogs()
  const accounts = useBudgetAccounts(optionalId(form.costCenterId))

  const showPrice = form.type !== 'INTERNAL_STORE_TRANSFER'
  const showSourceStore =
    form.type === 'INTERNAL_STORE_TRANSFER' ||
    form.type === 'STORE_ISSUANCE' ||
    form.type === 'MIXED_CAMPUS_EVENT'
  const showDestStore = form.type === 'INTERNAL_STORE_TRANSFER'
  const showSupplier = form.type === 'PURCHASE_SUPPLIER'
  const showFulfillment = form.type === 'MIXED_CAMPUS_EVENT'
  const showStoreItem =
    form.type === 'INTERNAL_STORE_TRANSFER' ||
    form.type === 'STORE_ISSUANCE' ||
    form.type === 'MIXED_CAMPUS_EVENT'

  const estimated = useMemo(
    () => form.lines.reduce((sum, line) => sum + lineTotal(line), 0),
    [form.lines],
  )

  useEffect(() => {
    if (open) {
      setForm(emptyForm())
      setError('')
    }
  }, [open])

  const setType = (value: string) => {
    const type = value as RequisitionType
    const defaultPipeline: Record<RequisitionType, string> = {
      INTERNAL_STORE_TRANSFER: 'STORES',
      STORE_ISSUANCE: 'STORES',
      PURCHASE_SUPPLIER: 'PROCUREMENT',
      SERVICE_EXPENSE: 'CASH',
      MIXED_CAMPUS_EVENT: 'CASH',
    }
    setForm((current) => ({
      ...current,
      type,
      executionPipelineCode: defaultPipeline[type],
      sourceStoreId: showSourceFor(type) ? current.sourceStoreId : '',
      destinationStoreId: type === 'INTERNAL_STORE_TRANSFER' ? current.destinationStoreId : '',
      supplierId: type === 'PURCHASE_SUPPLIER' ? current.supplierId : '',
      lines: current.lines.map((line) => ({
        ...line,
        unitPrice: type === 'INTERNAL_STORE_TRANSFER' ? '0' : line.unitPrice,
        fulfillmentSource: type === 'MIXED_CAMPUS_EVENT' ? line.fulfillmentSource : defaultFulfillment(type),
      })),
    }))
  }

  const updateLine = (key: string, patch: Partial<LineForm>) => {
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }))
  }

  const pickStoreItem = (key: string, storeItemId: string) => {
    const item = items.find((row) => String(row.id) === storeItemId)
    updateLine(key, {
      storeItemId,
      description: item?.name ?? '',
      unitId: item?.unit?.id ? String(item.unit.id) : '',
    })
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const purpose = form.purpose.trim()
    const termId = optionalId(form.termId)
    const costCenterId = optionalId(form.costCenterId)
    const budgetAccountId = optionalId(form.budgetAccountId)
    if (!purpose) {
      setError('Purpose is required.')
      return
    }
    if (!form.workflowCategoryCode || !form.executionPipelineCode || !termId) {
      setError('Select a workflow category, pipeline, and term.')
      return
    }
    if (!costCenterId || !budgetAccountId) {
      setError('Select a cost center and budget account.')
      return
    }
    if (form.type === 'INTERNAL_STORE_TRANSFER' && (!form.sourceStoreId || !form.destinationStoreId)) {
      setError('Source and destination stores are required for a transfer.')
      return
    }
    if ((form.type === 'STORE_ISSUANCE' || form.type === 'MIXED_CAMPUS_EVENT') && !form.sourceStoreId) {
      setError('Select the source store.')
      return
    }
    if (form.type === 'PURCHASE_SUPPLIER' && !form.supplierId) {
      setError('Select a supplier.')
      return
    }

    const itemsPayload = form.lines
      .map((line) => {
        const description = line.description.trim()
        const quantity = Number(line.quantity)
        if (!description || !Number.isFinite(quantity) || quantity <= 0) return null
        const item: CreateRequisitionPayload['items'][number] = {
          description,
          quantity,
          unitPrice: showPrice ? asMoney(line.unitPrice) : 0,
          fulfillmentSource: showFulfillment ? line.fulfillmentSource : defaultFulfillment(form.type),
        }
        const storeItemId = optionalId(line.storeItemId)
        const unitId = optionalId(line.unitId)
        if (storeItemId) item.storeItemId = storeItemId
        if (unitId) item.unitId = unitId
        return item
      })
      .filter((line): line is NonNullable<typeof line> => line != null)

    if (itemsPayload.length === 0) {
      setError('Add at least one line with a description and quantity.')
      return
    }

    setError('')
    const body: CreateRequisitionPayload = {
      requisitionDate: form.requisitionDate || todayIso(),
      type: form.type,
      workflowCategoryCode: form.workflowCategoryCode,
      executionPipelineCode: form.executionPipelineCode,
      termId,
      costCenterId,
      budgetAccountId,
      emergency: form.emergency,
      saveAsDraft: form.saveAsDraft,
      purpose,
      items: itemsPayload,
    }
    const campusId = optionalId(form.campusId)
    const departmentId = optionalId(form.departmentId)
    const sourceStoreId = showSourceStore ? optionalId(form.sourceStoreId) : undefined
    const destinationStoreId = showDestStore ? optionalId(form.destinationStoreId) : undefined
    const supplierId = showSupplier ? optionalId(form.supplierId) : undefined
    let documentUrl = form.documentUrl.trim()
    try {
      documentUrl = (await documentField.current?.commit()) ?? documentUrl
    } catch {
      setError('Document upload failed. Check the upload message and try again, or remove the attachment.')
      return
    }
    if (campusId) body.campusId = campusId
    if (departmentId) body.departmentId = departmentId
    if (sourceStoreId) body.sourceStoreId = sourceStoreId
    if (destinationStoreId) body.destinationStoreId = destinationStoreId
    if (supplierId) body.supplierId = supplierId
    if (documentUrl) body.documentUrl = documentUrl
    onSubmit(body)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl flex-col overflow-hidden p-0">
        <DialogHeader className="px-5 pt-6 sm:px-6">
          <DialogTitle>New requisition</DialogTitle>
          <DialogDescription>
            Submit into the configured approval workflow or save as a draft. The requester is taken from your signed-in staff profile.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-4 sm:px-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Type"
                value={form.type}
                onChange={setType}
                options={REQUISITION_TYPES.map((type) => ({
                  value: type,
                  label: requisitionTypeLabel(type),
                }))}
                allowEmpty={false}
              />
              <TextField
                label="Date"
                type="date"
                value={form.requisitionDate}
                onChange={(event) => setForm((current) => ({ ...current, requisitionDate: event.target.value }))}
              />
              <SelectField
                label="Workflow category"
                value={form.workflowCategoryCode}
                onChange={(value) => setForm((current) => ({ ...current, workflowCategoryCode: value }))}
                options={(workflowCatalogs.categories.data ?? [])
                  .filter((row) => row.active)
                  .map((row) => ({ value: row.code, label: `${row.name} (${row.code})` }))}
                placeholder="Select category"
                allowEmpty={false}
                emptyMessage="No active workflow categories configured."
              />
              <SelectField
                label="Execution pipeline"
                value={form.executionPipelineCode}
                onChange={(value) => setForm((current) => ({ ...current, executionPipelineCode: value }))}
                options={(workflowCatalogs.pipelines.data ?? [])
                  .filter((row) => row.active)
                  .map((row) => ({ value: row.code, label: `${row.name} (${row.code})` }))}
                placeholder="Select pipeline"
                allowEmpty={false}
                emptyMessage="No active execution pipelines configured."
              />
              <SelectField
                label="Term"
                value={form.termId}
                onChange={(value) => setForm((current) => ({ ...current, termId: value }))}
                options={terms.map((row) => ({ value: String(row.id), label: row.name }))}
                placeholder="Select term"
                emptyMessage="No academic terms available."
              />
              <SelectField
                label="Campus"
                value={form.campusId}
                onChange={(value) => setForm((current) => ({ ...current, campusId: value }))}
                options={campuses.map((row) => ({ value: String(row.id), label: row.name }))}
                placeholder="Select campus"
              />
              <SelectField
                label="Department"
                value={form.departmentId}
                onChange={(value) => setForm((current) => ({ ...current, departmentId: value }))}
                options={departments.map((row) => ({ value: String(row.id), label: row.name }))}
                placeholder="Select department"
              />
              <SelectField
                label="Cost center"
                value={form.costCenterId}
                onChange={(value) => setForm((current) => ({ ...current, costCenterId: value, budgetAccountId: '' }))}
                options={costCenters.map((row) => ({ value: String(row.id), label: row.name }))}
                placeholder="Select cost center"
              />
              <SelectField
                label="Budget account"
                value={form.budgetAccountId}
                onChange={(value) => setForm((current) => ({ ...current, budgetAccountId: value }))}
                options={(accounts.data ?? []).map((row) => ({
                  value: String(row.id),
                  label: `${row.code ? `${row.code} · ` : ''}${row.name}`,
                }))}
                placeholder={form.costCenterId ? 'Select budget account' : 'Select cost center first'}
                disabled={!form.costCenterId}
                emptyMessage={
                  form.costCenterId
                    ? 'No budget accounts are configured for this cost center.'
                    : 'Choose a cost center to load accounts.'
                }
              />
              {showSourceStore ? (
                <SelectField
                  label="Source store"
                  value={form.sourceStoreId}
                  onChange={(value) => setForm((current) => ({ ...current, sourceStoreId: value }))}
                  options={stores.map((row) => ({ value: String(row.id), label: row.name }))}
                  placeholder="Select store"
                />
              ) : null}
              {showDestStore ? (
                <SelectField
                  label="Destination store"
                  value={form.destinationStoreId}
                  onChange={(value) => setForm((current) => ({ ...current, destinationStoreId: value }))}
                  options={stores.map((row) => ({ value: String(row.id), label: row.name }))}
                  placeholder="Select store"
                />
              ) : null}
              {showSupplier ? (
                <SelectField
                  label="Supplier"
                  value={form.supplierId}
                  onChange={(value) => setForm((current) => ({ ...current, supplierId: value }))}
                  options={suppliers.map((row) => ({ value: String(row.id), label: row.name }))}
                  placeholder="Select supplier"
                />
              ) : null}
            </div>
            <TextareaField
              label="Purpose"
              name="purpose"
              value={form.purpose}
              onChange={(event) => setForm((current) => ({ ...current, purpose: event.target.value }))}
              rows={3}
            />
            <GoogleDriveDocumentField
              ref={documentField}
              label="Supporting document (optional)"
              value={form.documentUrl}
              onChange={(documentUrl) => setForm((current) => ({ ...current, documentUrl }))}
              hint="Optional. Attach a PDF or Word file; the saved Google Drive link is sent as documentUrl."
            />
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 type-label">
                <input
                  type="checkbox"
                  checked={form.emergency}
                  onChange={(event) => setForm((current) => ({ ...current, emergency: event.target.checked }))}
                  className="size-4 accent-primary"
                />
                Emergency requisition
              </label>
              <label className="flex items-center gap-2 type-label">
                <input
                  type="checkbox"
                  checked={form.saveAsDraft}
                  onChange={(event) => setForm((current) => ({ ...current, saveAsDraft: event.target.checked }))}
                  className="size-4 accent-primary"
                />
                Save as draft
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="type-heading">Line items</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setForm((current) => ({ ...current, lines: [...current.lines, newLine(current.type)] }))}
                >
                  <Plus aria-hidden="true" />
                  Add line
                </Button>
              </div>
              {form.lines.map((line, index) => (
                <div key={line.key} className="rounded-xl border border-border p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="type-caption font-medium text-muted-foreground">Line {index + 1}</p>
                    {form.lines.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove line ${index + 1}`}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            lines: current.lines.filter((row) => row.key !== line.key),
                          }))
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {showStoreItem ? (
                      <SelectField
                        label="Catalogue item"
                        value={line.storeItemId}
                        onChange={(value) => pickStoreItem(line.key, value)}
                        options={items.map((row) => ({ value: String(row.id), label: row.name }))}
                        placeholder="Optional catalogue link"
                      />
                    ) : null}
                    <TextField
                      label="Description"
                      value={line.description}
                      onChange={(event) => updateLine(line.key, { description: event.target.value })}
                      {...(showStoreItem ? {} : { containerClassName: 'sm:col-span-2' })}
                    />
                    <TextField
                      label="Quantity"
                      type="number"
                      min="0"
                      step="any"
                      value={line.quantity}
                      onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                    />
                    <SelectField
                      label="Unit"
                      value={line.unitId}
                      onChange={(value) => updateLine(line.key, { unitId: value })}
                      options={units.map((row) => ({ value: String(row.id), label: row.name }))}
                      placeholder="Select unit"
                    />
                    {showPrice ? (
                      <TextField
                        label={form.type === 'SERVICE_EXPENSE' ? 'Cost' : 'Unit price'}
                        type="number"
                        min="0"
                        step="any"
                        value={line.unitPrice}
                        onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })}
                      />
                    ) : null}
                    {showFulfillment ? (
                      <SelectField
                        label="Fulfillment"
                        value={line.fulfillmentSource}
                        onChange={(value) =>
                          updateLine(line.key, { fulfillmentSource: value as FulfillmentSource })
                        }
                        options={FULFILLMENT_SOURCES.map((source) => ({
                          value: source,
                          label: fulfillmentLabel(source),
                        }))}
                        allowEmpty={false}
                      />
                    ) : null}
                  </div>
                  <p className="type-caption mt-2 text-muted-foreground">
                    Line total {formatKes(lineTotal(line))}
                  </p>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => setForm((current) => ({ ...current, lines: [...current.lines, newLine(current.type)] }))}
              >
                <Plus aria-hidden="true" />
                Add another line
              </Button>
              <p className="type-heading">Estimated total {formatKes(estimated)}</p>
            </div>
            {error ? <p className="type-caption text-destructive">{error}</p> : null}
          </div>
          <DialogFooter className="border-t border-border px-5 py-4 sm:px-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Submitting…' : 'Submit requisition'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function showSourceFor(type: RequisitionType): boolean {
  return type === 'INTERNAL_STORE_TRANSFER' || type === 'STORE_ISSUANCE' || type === 'MIXED_CAMPUS_EVENT'
}
