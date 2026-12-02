import { api } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type {
  AwardRfqPayload,
  CaptureInvoicePayload,
  CreatePurchaseOrderPayload,
  CreateRfqPayload,
  FinancePoReviewPayload,
  FinanceSummary,
  Invoice,
  LegacyCaptureInvoicePayload,
  PayablesDashboard,
  PurchaseOrder,
  PurchaseOrderDetails,
  ReceiveGoodsPayload,
  RecordQuotationPayload,
  RequestForQuotation,
  RequestForQuotationDetails,
  SupplierPaymentPayload,
  SupplierPaymentsResponse,
} from "@/features/finance/types/finance.types";
import type { Requisition } from "@/features/requisitions/types/requisition.types";
import type { PayrollRecord } from "@/features/hr/types/hr.types";

export const financeApi = {
  createPo: (body: CreatePurchaseOrderPayload) =>
    api
      .post<PurchaseOrder>(endpoints.finance.createPo, body)
      .then((r) => r.data as PurchaseOrder),

  approvePo: (id: number) =>
    api
      .patch<PurchaseOrder>(endpoints.finance.approvePo(id))
      .then((r) => r.data as PurchaseOrder),

  captureInvoice: (body: LegacyCaptureInvoicePayload) =>
    api
      .post<Invoice>(endpoints.finance.invoices, body)
      .then((r) => r.data as Invoice),

  recordInvoicePayment: (id: number, amount: number) =>
    api
      .post<Invoice>(endpoints.finance.invoicePayment(id), undefined, {
        params: { amount },
      })
      .then((r) => r.data as Invoice),

  summary: () =>
    api
      .get<FinanceSummary>(endpoints.finance.summary)
      .then((r) => r.data as FinanceSummary),

  updatePayrollStatus: (id: number, status: "PAID") =>
    api
      .patch<PayrollRecord>(endpoints.finance.payrollStatus(id), undefined, {
        params: { status },
      })
      .then((r) => r.data as PayrollRecord),
};

export const procurementApi = {
  needsAction: () =>
    api.get<Requisition[]>(endpoints.procurement.needsAction).then((r) => r.data ?? []),
  listRfqs: () =>
    api.get<RequestForQuotation[]>(endpoints.procurement.rfqs).then((r) => r.data ?? []),
  rfqDetails: (id: number) =>
    api.get<RequestForQuotationDetails>(endpoints.procurement.rfqById(id)).then((r) => r.data as RequestForQuotationDetails),
  createRfq: (body: CreateRfqPayload) =>
    api.post<RequestForQuotation>(endpoints.procurement.rfqs, body).then((r) => r.data as RequestForQuotation),
  issueRfq: (id: number, manual: boolean) =>
    api.post<unknown>(endpoints.procurement.issueRfq(id), undefined, { params: { manual } }).then((r) => r.data),
  recordQuotation: (id: number, body: RecordQuotationPayload) =>
    api.post(endpoints.procurement.rfqQuotations(id), body).then((r) => r.data),
  awardRfq: (id: number, body: AwardRfqPayload) =>
    api.post<PurchaseOrder>(endpoints.procurement.awardRfq(id), body).then((r) => r.data as PurchaseOrder),
  listPurchaseOrders: (status?: string) =>
    api.get<PurchaseOrder[]>(endpoints.procurement.purchaseOrders, {
      params: status ? { status } : {},
    }).then((r) => r.data ?? []),
  purchaseOrderDetails: (id: number) =>
    api.get<PurchaseOrderDetails>(endpoints.procurement.purchaseOrderById(id)).then((r) => r.data as PurchaseOrderDetails),
  financeReview: (id: number, body: FinancePoReviewPayload) =>
    api.patch<PurchaseOrder>(endpoints.procurement.financeReview(id), body).then((r) => r.data as PurchaseOrder),
  sendPurchaseOrder: (id: number) =>
    api.post<PurchaseOrder>(endpoints.procurement.sendPurchaseOrder(id)).then((r) => r.data as PurchaseOrder),
  receiveGoods: (id: number, body: ReceiveGoodsPayload) =>
    api.post(endpoints.procurement.receiveGoods(id), body).then((r) => r.data),
};

export const payablesApi = {
  dashboard: (campusId?: number) =>
    api.get<PayablesDashboard>(endpoints.finance.payablesDashboard, {
      params: campusId ? { campusId } : {},
    }).then((r) => r.data as PayablesDashboard),
  captureInvoice: (body: CaptureInvoicePayload) =>
    api.post<Invoice>(endpoints.finance.payablesInvoices, body).then((r) => r.data as Invoice),
  recordPayment: (id: number, body: SupplierPaymentPayload) =>
    api.post<{ invoice: Invoice; payment: unknown }>(endpoints.finance.payablesInvoicePayment(id), body)
      .then((r) => r.data as { invoice: Invoice; payment: unknown }),
  payments: () =>
    api.get<SupplierPaymentsResponse>(endpoints.finance.payablesPayments)
      .then((r) => r.data as SupplierPaymentsResponse),
};
