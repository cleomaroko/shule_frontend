import type { Requisition } from "@/features/requisitions/types/requisition.types";
import type { Staff } from "@/features/staff/types/staff.types";
import type { Supplier } from "@/features/suppliers/types/supplier.types";

/** `com.lyrt.shule.finance.PurchaseOrder.status` */
export const PO_STATUSES = [
  "DRAFT",
  "PENDING_FINANCE_APPROVAL",
  "RETURNED_TO_PROCUREMENT",
  "APPROVED",
  "REJECTED",
  "SENT_TO_SUPPLIER",
  "PARTIALLY_RECEIVED",
  "RECEIVED",
] as const;
export type PurchaseOrderStatus = (typeof PO_STATUSES)[number];

/** `com.lyrt.shule.finance.Invoice.status` */
export const INVOICE_STATUSES = ["UNPAID", "PARTIALLY_PAID", "PAID"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PO_PAYMENT_METHODS = [
  "Bank Transfer",
  "Mpesa",
  "Cash",
  "Cheque",
] as const;

/** `com.lyrt.shule.finance.PurchaseOrder` */
export interface PurchaseOrder {
  id: number;
  poNumber?: string | null;
  requisition?: Pick<
    Requisition,
    | "id"
    | "requisitionNumber"
    | "approvedAmount"
    | "totalEstimatedAmount"
    | "status"
  > | null;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  campus?: { id: number; name?: string | null } | null;
  status?: string | null;
  totalAmount?: number | string | null;
  paymentTerms?: string | null;
  paymentMethod?: string | null;
  comments?: string | null;
  financeComment?: string | null;
  awardReason?: string | null;
  approvedBy?: Pick<Staff, "id" | "firstName" | "lastName"> | null;
  approvedAt?: string | null;
  createdAt?: string | null;
}

export interface PurchaseOrderItem {
  id: number;
  description?: string | null;
  unitName?: string | null;
  quantityOrdered?: number | null;
  quantityReceived?: number | null;
  unitPrice?: number | string | null;
  totalPrice?: number | string | null;
}

export interface GoodsReceipt {
  id: number;
  grnNumber?: string | null;
  deliveryNoteNumber?: string | null;
  supportingDocumentUrl?: string | null;
  itemsSummary?: string | null;
  totalQuantityAccepted?: number | null;
  receivedByUsername?: string | null;
  receivedAt?: string | null;
}

export interface PurchaseOrderDetails {
  po: PurchaseOrder;
  items: PurchaseOrderItem[];
  deliveries: GoodsReceipt[];
}

/** Legacy `POST /api/finance` request, retained for the existing finance form. */
export interface CreatePurchaseOrderPayload {
  requisition: { id: number };
  supplier: { id: number };
  comments?: string;
  paymentMethod?: string;
}

export interface RequestForQuotation {
  id: number;
  rfqNumber?: string | null;
  requisition?: Pick<Requisition, "id" | "requisitionNumber" | "purpose"> | null;
  status?: string | null;
  scopeAndSpecifications?: string | null;
  termsAndInstructions?: string | null;
  quotationDeadline?: string | null;
  requiredDeliveryDate?: string | null;
}

export interface RfqQuotation {
  id: number;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  quotedAmount?: number | string | null;
  deliveryDays?: number | null;
  paymentTerms?: string | null;
  quotationDocumentUrl?: string | null;
  notes?: string | null;
  awarded?: boolean;
}

export interface RfqInvitation {
  id: number;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  deliveryStatus?: string | null;
  errorMessage?: string | null;
}

export interface RequestForQuotationDetails {
  rfq: RequestForQuotation;
  invitations: RfqInvitation[];
  quotations: RfqQuotation[];
}

export interface CreateRfqPayload {
  requisitionId: number;
  quotationDeadline?: string;
  requiredDeliveryDate?: string;
  scopeAndSpecifications?: string;
  termsAndInstructions?: string;
  supplierIds: number[];
}

export interface RecordQuotationPayload {
  supplierId: number;
  quotedAmount: number;
  deliveryDays?: number;
  paymentTerms?: string;
  quotationDocumentUrl?: string;
  notes?: string;
}

export interface AwardRfqPayload {
  quotationId: number;
  awardReason?: string;
  paymentMethod?: string;
}

export interface FinancePoReviewPayload {
  decision: "APPROVE" | "RETURN" | "REJECT";
  comment?: string;
}

export interface ReceiveGoodsPayload {
  deliveryNoteNumber?: string;
  supportingDocumentUrl?: string;
  notes?: string;
  acceptedByItemId: Record<number, number>;
}

/** `com.lyrt.shule.finance.Invoice` */
export interface Invoice {
  id: number;
  purchaseOrder?: Pick<PurchaseOrder, "id" | "poNumber" | "status"> | null;
  invoiceNumber?: string | null;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  campus?: { id: number; name?: string | null } | null;
  totalAmount?: number | string | null;
  amountPaid?: number | string | null;
  invoiceDate?: string | null;
  dueDate?: string | null;
  status?: string | null;
  documentLink?: string | null;
  threeWayMatchWarning?: boolean;
  threeWayMatchNotes?: string | null;
}

/** POST `/api/finance/payables/invoices`. */
export interface CaptureInvoicePayload {
  purchaseOrderId?: number;
  invoiceNumber: string;
  totalAmount: number;
  invoiceDate?: string;
  dueDate?: string;
  documentLink?: string;
}

/** Legacy `POST /api/finance/invoices` request kept for the compatibility tab. */
export interface LegacyCaptureInvoicePayload {
  purchaseOrder: { id: number };
  invoiceNumber: string;
  totalAmount: number;
  dueDate?: string;
  documentLink?: string;
}

export interface SupplierPaymentPayload {
  amount: number;
  paymentMethod?: string;
  referenceNumber?: string;
  paymentDate?: string;
  notes?: string;
}

export interface SupplierPayment {
  id: number;
  invoice?: Pick<Invoice, "id" | "invoiceNumber"> | null;
  supplier?: Pick<Supplier, "id" | "name"> | null;
  amount?: number | string | null;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  paymentDate?: string | null;
  notes?: string | null;
}

export interface PayablesAgeing {
  notYetDue?: number | string | null;
  days1to30?: number | string | null;
  days31to60?: number | string | null;
  days60Plus?: number | string | null;
}

export interface PayablesDashboard {
  outstanding?: number | string | null;
  overdue?: number | string | null;
  paidToDate?: number | string | null;
  invoiceCount?: number | null;
  threeWayMatchWarnings?: number | null;
  ageing?: PayablesAgeing | null;
  invoices?: Invoice[] | null;
}

export interface SupplierPaymentsResponse {
  totalPaid?: number | string | null;
  count?: number | null;
  lastPaymentDate?: string | null;
  payments?: SupplierPayment[] | null;
}

/** GET `/api/finance/reports/summary` data map */
export interface FinanceSummary {
  totalApprovedCommitments?: number | string | null;
  totalCashOutflow?: number | string | null;
  pendingPayments?: number | string | null;
}

export function poStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "PENDING_FINANCE_APPROVAL":
      return "Pending finance approval";
    case "RETURNED_TO_PROCUREMENT":
      return "Returned to procurement";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    case "SENT_TO_SUPPLIER":
      return "Sent to supplier";
    case "PARTIALLY_RECEIVED":
      return "Partially received";
    case "RECEIVED":
      return "Received";
    case "DRAFT":
      return "Draft";
    default:
      return status?.trim() || "—";
  }
}

export function invoiceStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "UNPAID":
      return "Unpaid";
    case "PARTIALLY_PAID":
      return "Partially paid";
    case "PAID":
      return "Paid";
    default:
      return status?.trim() || "—";
  }
}

export function invoiceBadgeVariant(status: string | null | undefined) {
  switch (status) {
    case "PAID":
      return "success" as const;
    case "PARTIALLY_PAID":
      return "warning" as const;
    case "UNPAID":
      return "destructive" as const;
    default:
      return "neutral" as const;
  }
}

export function poBadgeVariant(status: string | null | undefined) {
  switch (status) {
    case "APPROVED":
      return "success" as const;
    case "PENDING_FINANCE_APPROVAL":
      return "warning" as const;
    case "REJECTED":
      return "destructive" as const;
    default:
      return "neutral" as const;
  }
}
