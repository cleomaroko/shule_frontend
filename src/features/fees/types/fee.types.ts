import type { AcademicTerm } from '@/features/academic/types/academic.types'
import type { Campus, SchoolClassOption } from '@/features/lookups/lookups.types'
import type { Learner } from '@/features/learners/types/learner.types'

/** `com.lyrt.shule.finance.FeeTransaction` */
export const FEE_PAYMENT_METHODS = ['Mpesa', 'Bank', 'Cash'] as const
export type FeePaymentMethod = (typeof FEE_PAYMENT_METHODS)[number]

export interface FeeTransaction {
  id: number
  learner?: Pick<Learner, 'id' | 'firstName' | 'middleName' | 'lastName' | 'admissionNumber'> | null
  term?: Pick<AcademicTerm, 'id' | 'name'> | null
  amountPaid?: number | string | null
  paymentMethod?: string | null
  referenceNumber?: string | null
  transactionDate?: string | null
  remarks?: string | null
  recordedBy?: string | null
}

/** POST `/api/finance/fees/pay` body. `termId` is sent as a query param. */
export interface FeePaymentPayload {
  learner: { id: number }
  amountPaid: number
  paymentMethod: string
  referenceNumber?: string
  remarks?: string
  term?: { id: number }
}

export const FEE_STRUCTURE_SCOPES = [
  'WHOLE_SCHOOL',
  'CAMPUS',
  'SECTION',
  'CAMPUS_SECTION',
  'CLASS',
  'CAMPUS_CLASS',
] as const
export type FeeStructureScope = (typeof FEE_STRUCTURE_SCOPES)[number]

export interface FeeStructure {
  id: number
  term?: Pick<AcademicTerm, 'id' | 'name'> | null
  campus?: Pick<Campus, 'id' | 'name'> | null
  schoolClass?: Pick<SchoolClassOption, 'id' | 'className' | 'section'> | null
  scopeType?: FeeStructureScope | null
  section?: string | null
  tuitionFee?: number | string | null
  transportFee?: number | string | null
  boardingFee?: number | string | null
  otherFees?: number | string | null
  totalFee?: number | string | null
  notes?: string | null
}

export interface FeeStructurePayload {
  termId: number
  scopeType: FeeStructureScope
  campusId?: number
  schoolClassId?: number
  section?: string
  tuitionFee: number
  transportFee: number
  boardingFee: number
  otherFees: number
  notes?: string
}

export interface FeeSetupStatus {
  term?: string | null
  termId?: number
  fullyConfigured?: boolean
  setupMode?: string | null
  structuresCount?: number
  missingCount?: number
  missingCombinations?: Array<{ campus?: string; section?: string; className?: string }>
  structures?: FeeStructure[]
  message?: string
}

export interface CampusBankAccount {
  id: number
  campus?: Pick<Campus, 'id' | 'name'> | null
  bankName: string
  branch?: string | null
  accountName: string
  accountNumber: string
  paybillNumber?: string | null
  accountInstructions?: string | null
  primaryAccount?: boolean
  active?: boolean
}

export interface CampusBankPayload {
  campusId?: number
  bankName: string
  branch?: string
  accountName: string
  accountNumber: string
  paybillNumber?: string
  accountInstructions?: string
  primaryAccount: boolean
}

export interface FeeCatalogItem {
  id: number
  code: string
  name: string
  category?: string | null
  defaultAmount?: number | string | null
  description?: string | null
  active?: boolean
}

export interface FeeCatalogPayload {
  code: string
  name: string
  category: string
  defaultAmount: number
  description?: string
  active: boolean
}

export interface LearnerInvoice {
  id: number
  invoiceNumber?: string | null
  learner?: Pick<Learner, 'id' | 'firstName' | 'middleName' | 'lastName' | 'admissionNumber'> | null
  term?: Pick<AcademicTerm, 'id' | 'name'> | null
  invoiceType?: string | null
  title?: string | null
  dueDate?: string | null
  totalAmount?: number | string | null
  amountPaid?: number | string | null
  balance?: number | string | null
  status?: string | null
}

export interface ExtraSkillInvoicePayload {
  learnerId: number
  termId: number
  catalogItemId?: number
  customTitle?: string
  amount?: number
  dueDate?: string
  notes?: string
}

export const RECEIPT_PAYMENT_METHODS = [
  'MPESA',
  'BANK_DEPOSIT',
  'EFT',
  'BANK_TO_BANK',
  'CHEQUE',
  'CASH',
] as const
export type ReceiptPaymentMethod = (typeof RECEIPT_PAYMENT_METHODS)[number]

export interface FeePaymentReceipt {
  id: number
  receiptNumber?: string | null
  campus?: Pick<Campus, 'id' | 'name'> | null
  campusBankAccount?: Pick<CampusBankAccount, 'id' | 'bankName' | 'accountName'> | null
  payerName?: string | null
  payerPhone?: string | null
  payerEmail?: string | null
  totalAmountReceived?: number | string | null
  allocatedAmount?: number | string | null
  unallocatedAmount?: number | string | null
  paymentMethod?: string | null
  referenceNumber?: string | null
  paymentDate?: string | null
  status?: string | null
  notes?: string | null
}

export interface RecordReceiptPayload {
  campusId?: number
  campusBankId?: number
  payerName: string
  payerPhone?: string
  payerEmail?: string
  amount: number
  paymentMethod: ReceiptPaymentMethod
  referenceNumber?: string
  paymentDate?: string
  notes?: string
}

export const RECEIPT_ALLOCATION_TYPES = [
  'TERM_FEES',
  'EXTRA_SKILL',
  'SIBLING_TRANSFER',
  'GENERAL_FEE',
] as const

export interface FeeAllocationLine {
  learnerId: number
  invoiceId?: number
  termId?: number
  amount: number
  allocationType: (typeof RECEIPT_ALLOCATION_TYPES)[number]
  notes?: string
}

export interface AllocateReceiptPayload {
  allocations: FeeAllocationLine[]
}

export interface RecordAndAllocateReceiptPayload extends RecordReceiptPayload {
  allocations: FeeAllocationLine[]
}

export interface ReceiptAllocationResponse {
  receipt: FeePaymentReceipt
  allocations: Array<{
    id: number
    learner?: Pick<Learner, 'id' | 'firstName' | 'middleName' | 'lastName' | 'admissionNumber'> | null
    invoice?: LearnerInvoice | null
    allocatedAmount?: number | string | null
    allocationType?: string | null
  }>
}

export interface TermInvoiceGenerationResult {
  invoicesProcessed?: number
  skipped?: string[]
}

export interface FeeReportGroup {
  name: string
  totalLearners?: number
  fullyPaidCount?: number
  partiallyPaidCount?: number
  unpaidCount?: number
  totalBilled?: number | string
  totalCollected?: number | string
  totalPending?: number | string
  collectionRatePercent?: number
  is100PercentPaid?: boolean
}

export interface FeeDefaulter {
  learnerId: number
  admissionNumber?: string | null
  studentName?: string | null
  campus?: string | null
  section?: string | null
  className?: string | null
  billed?: number | string | null
  paid?: number | string | null
  balance?: number | string | null
  paidPercent?: number
  parentEmail?: string | null
  parentPhone?: string | null
}

export interface FeeCollectionReport {
  scopeTerm?: string
  summary?: FeeReportGroup
  classesAt100Percent?: string[]
  byCampus?: FeeReportGroup[]
  bySection?: FeeReportGroup[]
  byClass?: FeeReportGroup[]
  defaultersCount?: number
  defaulters?: FeeDefaulter[]
}

export interface FeeTermTrend {
  termId: number
  termLabel: string
  learnersInvoiced?: number
  fullyPaidLearners?: number
  billed?: number | string
  collected?: number | string
  pending?: number | string
  collectionRatePercent?: number
}

export interface FeeTrendsReport {
  termTrends?: FeeTermTrend[]
  nextTermForecast?: {
    activeLearnersCount?: number
    historicalAverageCollectionRatePercent?: number
    projectedGrossBilling?: number | string
    expectedCollection?: number | string
    projectedPendingRisk?: number | string
  }
}

export interface ExtraSkillsReport {
  term?: string
  totalExtraSkillInvoices?: number
  skills?: ExtraSkillReportItem[]
}

export interface ExtraSkillReportItem {
  skillName: string
  totalInvoicedLearners?: number
  fullyPaidCount?: number
  partiallyPaidCount?: number
  unpaidCount?: number
  totalBilled?: number | string
  totalCollected?: number | string
  totalPending?: number | string
  paidParticipants?: string[]
}

export interface FeeReminderPayload {
  termId?: number
  campusId?: number
  section?: string
  className?: string
  invoiceType?: string
  minBalance?: number
  learnerIds?: number[]
  dryRun: boolean
}

export interface FeeReminderResult {
  dryRun?: boolean
  matchedDefaulters?: number
  emailsSent?: number
  skippedNoEmail?: number
  recipients?: Array<{
    learnerId: number
    studentName?: string
    balance?: number | string
    parentEmail?: string
  }>
}
