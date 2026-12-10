import { api } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  AllocateReceiptPayload,
  CampusBankAccount,
  CampusBankPayload,
  FeeCatalogItem,
  FeeCatalogPayload,
  FeePaymentPayload,
  FeePaymentReceipt,
  FeeStructure,
  FeeStructurePayload,
  FeeSetupStatus,
  ExtraSkillInvoicePayload,
  LearnerInvoice,
  ReceiptAllocationResponse,
  RecordReceiptPayload,
  TermInvoiceGenerationResult,
  FeeTransaction,
  FeeCollectionReport,
  FeeTrendsReport,
  ExtraSkillsReport,
  FeeReminderPayload,
  FeeReminderResult,
  RecordAndAllocateReceiptPayload,
} from '@/features/fees/types/fee.types'

export const feesApi = {
  structures: (termId?: number) =>
    api.get<FeeStructure[]>(endpoints.fees.structures, {
      params: termId ? { termId } : {},
    }).then((r) => r.data ?? []),
  saveStructure: (body: FeeStructurePayload) =>
    api.post<FeeStructure>(endpoints.fees.structures, body).then((r) => r.data as FeeStructure),
  deleteStructure: (id: number) =>
    api.delete(endpoints.fees.structureById(id)).then(() => undefined),
  setupStatus: (termId?: number, notifyIfMissing = false) =>
    api.get<FeeSetupStatus>(endpoints.fees.setupStatus, {
      params: { ...(termId ? { termId } : {}), notifyIfMissing },
    }).then((r) => r.data as FeeSetupStatus),
  campusBanks: (campusId?: number) =>
    api.get<CampusBankAccount[]>(endpoints.fees.campusBanks, {
      params: campusId ? { campusId } : {},
    }).then((r) => r.data ?? []),
  saveCampusBank: (body: CampusBankPayload) =>
    api.post<CampusBankAccount>(endpoints.fees.campusBanks, body).then((r) => r.data as CampusBankAccount),
  catalog: () =>
    api.get<FeeCatalogItem[]>(endpoints.fees.catalog).then((r) => r.data ?? []),
  saveCatalogItem: (body: FeeCatalogPayload) =>
    api.post<FeeCatalogItem>(endpoints.fees.catalog, body).then((r) => r.data as FeeCatalogItem),
  generateTermInvoices: (params: {
    termId: number
    campusId?: number
    learnerId?: number
    dueDate?: string
    notifyParents: boolean
  }) =>
    api.post<TermInvoiceGenerationResult>(endpoints.fees.generateTermInvoices, undefined, { params })
      .then((r) => r.data as TermInvoiceGenerationResult),
  createExtraSkillInvoice: (body: ExtraSkillInvoicePayload) =>
    api.post<LearnerInvoice>(endpoints.fees.extraSkillInvoice, body).then((r) => r.data as LearnerInvoice),
  learnerInvoices: (learnerId: number) =>
    api.get<LearnerInvoice[]>(endpoints.fees.learnerInvoices(learnerId)).then((r) => r.data ?? []),
  receipts: (filters: { campusId?: number; status?: string } = {}) =>
    api.get<FeePaymentReceipt[]>(endpoints.fees.receipts, { params: filters }).then((r) => r.data ?? []),
  createReceipt: (body: RecordReceiptPayload) =>
    api.post<FeePaymentReceipt>(endpoints.fees.createReceipt, body).then((r) => r.data as FeePaymentReceipt),
  allocateReceipt: (id: number, body: AllocateReceiptPayload) =>
    api.post<ReceiptAllocationResponse>(endpoints.fees.allocateReceipt(id), body)
      .then((r) => r.data as ReceiptAllocationResponse),
  recordAndAllocate: (body: RecordAndAllocateReceiptPayload) =>
    api.post<ReceiptAllocationResponse>(endpoints.fees.recordAndAllocate, body)
      .then((r) => r.data as ReceiptAllocationResponse),
  collectionReport: (params: Record<string, string | number>) =>
    api.get<FeeCollectionReport>(endpoints.fees.collectionReport, { params }).then((r) => r.data as FeeCollectionReport),
  trendsAndForecast: (params: Record<string, string | number>) =>
    api.get<FeeTrendsReport>(endpoints.fees.trendsAndForecast, { params }).then((r) => r.data as FeeTrendsReport),
  extraSkillsReport: (params: Record<string, string | number>) =>
    api.get<ExtraSkillsReport>(endpoints.fees.extraSkillsReport, { params }).then((r) => r.data as ExtraSkillsReport),
  learnerHistory: (learnerId: number) =>
    api.get<Record<string, unknown>>(endpoints.fees.learnerHistory(learnerId)).then((r) => r.data as Record<string, unknown>),
  sendReminders: (body: FeeReminderPayload) =>
    api.post<FeeReminderResult>(endpoints.fees.sendReminders, body).then((r) => r.data as FeeReminderResult),
  /**
   * GET `/api/finance/fees/balance/{learnerId}`.
   * The controller does not accept `termId` and always uses term `1L`.
   */
  balance: (learnerId: number) =>
    api.get<number | string>(endpoints.fees.balance(learnerId)).then((r) => r.data),

  pay: (body: FeePaymentPayload, termId?: number) =>
    api
      .post<FeeTransaction>(endpoints.fees.pay, body, termId ? { params: { termId } } : undefined)
      .then((r) => r.data as FeeTransaction),
}
