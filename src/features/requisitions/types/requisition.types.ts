import type { Campus, Department } from '@/features/lookups/lookups.types'
import type { Staff } from '@/features/staff/types/staff.types'
import type { ItemUnit, StoreItem, StoreLocation } from '@/features/store/types/store.types'
import type { Supplier } from '@/features/suppliers/types/supplier.types'

/** `com.lyrt.shule.requisition.Requisition.RequisitionType` */
export const REQUISITION_TYPES = [
  'INTERNAL_STORE_TRANSFER',
  'STORE_ISSUANCE',
  'PURCHASE_SUPPLIER',
  'SERVICE_EXPENSE',
  'MIXED_CAMPUS_EVENT',
] as const

export type RequisitionType = (typeof REQUISITION_TYPES)[number]

/** `com.lyrt.shule.requisition.Requisition.RequisitionStatus` */
export const REQUISITION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'IN_APPROVAL',
  'REVIEWED',
  'RETURNED',
  'APPROVED',
  'DISBURSED',
  'RECEIVED',
  'COMPLETED',
  'REJECTED',
] as const

export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number]

/** `com.lyrt.shule.requisition.RequisitionItem.FulfillmentSource` */
export const FULFILLMENT_SOURCES = ['STORE_INVENTORY', 'DIRECT_PURCHASE', 'SERVICE'] as const

export type FulfillmentSource = (typeof FULFILLMENT_SOURCES)[number]

/** `com.lyrt.shule.requisition.CostCenter` */
export interface CostCenter {
  id: number
  name: string
  code?: string | null
  active?: boolean
  department?: Department | null
}

export interface BudgetAccount {
  id: number
  code?: string | null
  name: string
  costCenter?: CostCenter | null
}

export interface WorkflowCategory {
  id: number
  code: string
  name: string
  description?: string | null
  active: boolean
}

export interface ExecutionPipeline {
  id: number
  code: string
  name: string
  description?: string | null
  affectsBudget: boolean
  requiresCashAccountability: boolean
  active: boolean
}

export interface WorkflowStep {
  id?: number
  stepOrder: number
  stepTitle: string
  allowedRoles: string
  reviewerInstruction?: string | null
  minAmountThreshold?: number | string | null
  campusScoped: boolean
  departmentScoped: boolean
  canEditAmount: boolean
}

export interface WorkflowDefinition {
  id: number
  category: WorkflowCategory
  pipeline: ExecutionPipeline
  name: string
  description?: string | null
  active: boolean
  steps: WorkflowStep[]
}

export interface WorkflowRole {
  id: number
  name: string
  code?: string | null
  description?: string | null
  defaultScope?: string | null
  permissions?: string[]
}

export type StaffRef = Pick<Staff, 'id' | 'firstName' | 'secondName' | 'lastName' | 'workEmail'>

export interface RequisitionItem {
  id: number
  storeItem?: Pick<StoreItem, 'id' | 'name'> | null
  description?: string | null
  quantity?: number | null
  unit?: Pick<ItemUnit, 'id' | 'name'> | null
  unitPrice?: number | string | null
  totalPrice?: number | string | null
  fulfillmentSource?: FulfillmentSource | null
}

/** `com.lyrt.shule.requisition.Requisition` */
export interface Requisition {
  id: number
  requisitionNumber?: string | null
  requisitionDate?: string | null
  type?: RequisitionType | null
  status?: RequisitionStatus | null
  campus?: Campus | null
  department?: Department | null
  costCenter?: CostCenter | null
  budgetAccount?: BudgetAccount | null
  term?: { id: number; name: string } | null
  workflowCategory?: WorkflowCategory | null
  executionPipeline?: ExecutionPipeline | null
  sourceStore?: Pick<StoreLocation, 'id' | 'name'> | null
  destinationStore?: Pick<StoreLocation, 'id' | 'name'> | null
  supplier?: Pick<Supplier, 'id' | 'name'> | null
  items?: RequisitionItem[] | null
  totalEstimatedAmount?: number | string | null
  approvedAmount?: number | string | null
  disbursedAmount?: number | string | null
  affectsBudget?: boolean
  emergency?: boolean
  currentStepOrder?: number | null
  currentStepTitle?: string | null
  currentAssignedRoles?: string | null
  currentInstructionNote?: string | null
  receiptDueAt?: string | null
  proofOfPaymentUrl?: string | null
  documentUrl?: string | null
  purpose?: string | null
  rejectionReason?: string | null
  createdBy?: StaffRef | null
  createdAt?: string | null
  reviewedBy?: StaffRef | null
  reviewedAt?: string | null
  reviewComment?: string | null
  approvedBy?: StaffRef | null
  approvedAt?: string | null
  approvalComment?: string | null
  receivedBy?: StaffRef | null
  receivedAt?: string | null
}

/** `com.lyrt.shule.requisition.CreateRequisitionRequest` */
export interface CreateRequisitionPayload {
  requisitionDate?: string
  type: RequisitionType
  workflowCategoryCode: string
  executionPipelineCode: string
  termId: number
  campusId?: number
  departmentId?: number
  costCenterId?: number
  budgetAccountId?: number
  sourceStoreId?: number
  destinationStoreId?: number
  supplierId?: number
  purpose: string
  documentUrl?: string
  emergency: boolean
  saveAsDraft: boolean
  items: CreateRequisitionItemPayload[]
}

export interface CreateRequisitionItemPayload {
  storeItemId?: number
  description: string
  quantity: number
  unitId?: number
  unitPrice?: number
  fulfillmentSource?: FulfillmentSource
}

/** `com.lyrt.shule.requisition.WorkflowActionRequest` */
export interface WorkflowActionPayload {
  comment?: string
  approvedAmount?: number
  reason?: string
  returnTarget?: 'INITIATOR' | 'PREVIOUS_STEP'
}

export interface PendingApproval {
  requisition: Requisition
  stepOrder: number
  stepTitle: string
  actionRequiredNote: string
}

export interface CashAccountabilityItem {
  requisitionId: number
  requisitionNumber: string
  campus: string
  requester: string
  amount: number | string
  disbursedAt?: string | null
  receiptDueAt?: string | null
  status: 'OVERDUE' | 'PENDING_RECEIPT' | string
}

export interface RequisitionDetails {
  requisition: Requisition
  steps: RequisitionStepLog[]
  disbursements: RequisitionDisbursement[]
}

export interface RequisitionStepLog {
  id: number
  stepOrder?: number | null
  stepTitle?: string | null
  assignedRoles?: string | null
  instructionNote?: string | null
  status?: string | null
  actedByUsername?: string | null
  actedAt?: string | null
  comment?: string | null
  amountAtAction?: number | string | null
}

export interface RequisitionDisbursement {
  id: number
  amountReleased: number | string
  paymentMethod?: string | null
  referenceNumber?: string | null
  receiptUrl?: string | null
  notes?: string | null
  releasedByUsername?: string | null
  releasedAt?: string | null
}

export interface BudgetBucket {
  name: string
  allocated: number | string
  actual: number | string
  committed: number | string
  pending: number | string
  approved: number | string
  available: number | string
  utilizationPercent: number | string
}

export interface BudgetMonitor {
  term: string
  summary: BudgetBucket
  byCostCenter: BudgetBucket[]
  byAccount: BudgetBucket[]
  byDepartment: BudgetBucket[]
}

/** Query params for `GET /api/requisitions` and `GET /api/requisitions/reports/summary`. */
export interface RequisitionQuery {
  status?: RequisitionStatus
  type?: RequisitionType
  campusId?: number
  departmentId?: number
  costCenterId?: number
  accountId?: number
  categoryId?: number
  pipelineId?: number
  termId?: number
  staffId?: number
  startDate?: string
  endDate?: string
}

/** `com.lyrt.shule.requisition.RequisitionReportSummary` */
export interface RequisitionReportSummary {
  totalRequisitions?: number | null
  grandTotalEstimated?: number | string | null
  grandTotalApproved?: number | string | null
  costByCostCenter?: Record<string, number | string> | null
  costByCampus?: Record<string, number | string> | null
  requisitions?: Requisition[] | null
}

export function requisitionTypeLabel(type: RequisitionType | null | undefined): string {
  switch (type) {
    case 'INTERNAL_STORE_TRANSFER':
      return 'Internal store transfer'
    case 'STORE_ISSUANCE':
      return 'Store issuance'
    case 'PURCHASE_SUPPLIER':
      return 'Purchase (supplier)'
    case 'SERVICE_EXPENSE':
      return 'Service / expense'
    case 'MIXED_CAMPUS_EVENT':
      return 'Mixed campus event'
    default:
      return '—'
  }
}

export function requisitionStatusLabel(status: RequisitionStatus | null | undefined): string {
  switch (status) {
    case 'DRAFT':
      return 'Draft'
    case 'SUBMITTED':
      return 'Submitted'
    case 'IN_APPROVAL':
      return 'In approval'
    case 'REVIEWED':
      return 'Reviewed'
    case 'RETURNED':
      return 'Returned'
    case 'APPROVED':
      return 'Approved'
    case 'DISBURSED':
      return 'Disbursed'
    case 'RECEIVED':
      return 'Received'
    case 'COMPLETED':
      return 'Completed'
    case 'REJECTED':
      return 'Rejected'
    default:
      return '—'
  }
}

export function fulfillmentLabel(source: FulfillmentSource | null | undefined): string {
  switch (source) {
    case 'STORE_INVENTORY':
      return 'Store inventory'
    case 'DIRECT_PURCHASE':
      return 'Direct purchase'
    case 'SERVICE':
      return 'Service'
    default:
      return '—'
  }
}

export function defaultFulfillment(type: RequisitionType): FulfillmentSource {
  switch (type) {
    case 'INTERNAL_STORE_TRANSFER':
    case 'STORE_ISSUANCE':
    case 'MIXED_CAMPUS_EVENT':
      return 'STORE_INVENTORY'
    case 'SERVICE_EXPENSE':
      return 'SERVICE'
    default:
      return 'DIRECT_PURCHASE'
  }
}

export function asMoney(value: number | string | null | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

export function formatKes(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const amount = asMoney(value)
  if (!Number.isFinite(amount)) return '—'
  return `KES ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

export function statusBadgeVariant(status: RequisitionStatus | null | undefined) {
  switch (status) {
    case 'APPROVED':
    case 'RECEIVED':
    case 'COMPLETED':
    case 'DISBURSED':
      return 'success' as const
    case 'REVIEWED':
    case 'IN_APPROVAL':
      return 'warning' as const
    case 'REJECTED':
      return 'destructive' as const
    case 'RETURNED':
      return 'warning' as const
    case 'SUBMITTED':
      return 'primary' as const
    default:
      return 'neutral' as const
  }
}

export function todayIso(from = new Date()): string {
  const month = String(from.getMonth() + 1).padStart(2, '0')
  const day = String(from.getDate()).padStart(2, '0')
  return `${from.getFullYear()}-${month}-${day}`
}
