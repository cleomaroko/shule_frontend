import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { procurementApi } from '@/features/finance/api/finance.api'
import type {
  AwardRfqPayload,
  CreateRfqPayload,
  FinancePoReviewPayload,
  ReceiveGoodsPayload,
  RecordQuotationPayload,
} from '@/features/finance/types/finance.types'
import { logger } from '@/lib/logger'

export function useProcurementNeedsAction(enabled = true) {
  return useQuery({
    queryKey: queryKeys.procurement.needsAction,
    queryFn: procurementApi.needsAction,
    enabled,
  })
}

export function useRfqList(enabled = true) {
  return useQuery({
    queryKey: queryKeys.procurement.rfqs,
    queryFn: procurementApi.listRfqs,
    enabled,
  })
}

export function useRfqDetails(id: number | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.procurement.rfq(id ?? 0),
    queryFn: () => procurementApi.rfqDetails(id as number),
    enabled: id != null && enabled,
  })
}

export function usePurchaseOrderList(status?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.procurement.purchaseOrders(status),
    queryFn: () => procurementApi.listPurchaseOrders(status),
    enabled,
  })
}

export function usePurchaseOrderDetails(id: number | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.procurement.purchaseOrder(id ?? 0),
    queryFn: () => procurementApi.purchaseOrderDetails(id as number),
    enabled: id != null && enabled,
  })
}

export function useProcurementMutations() {
  const queryClient = useQueryClient()
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.procurement.needsAction }),
      queryClient.invalidateQueries({ queryKey: queryKeys.procurement.rfqs }),
      queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['procurement', 'rfq'] }),
      queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-order'] }),
    ])
  }

  const createRfq = useMutation({
    mutationFn: (body: CreateRfqPayload) => procurementApi.createRfq(body),
    onSuccess: async (saved) => {
      await invalidate()
      toast.success(saved.rfqNumber ? `${saved.rfqNumber} created.` : 'RFQ created.')
    },
    onError: (error: unknown) => {
      logger.error('Create RFQ failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const issueRfq = useMutation({
    mutationFn: ({ id, manual }: { id: number; manual: boolean }) => procurementApi.issueRfq(id, manual),
    onSuccess: async () => {
      await invalidate()
      toast.success('RFQ issue recorded.')
    },
    onError: (error: unknown) => {
      logger.error('Issue RFQ failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const recordQuotation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: RecordQuotationPayload }) =>
      procurementApi.recordQuotation(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Quotation recorded.')
    },
    onError: (error: unknown) => {
      logger.error('Record quotation failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const awardRfq = useMutation({
    mutationFn: ({ id, body }: { id: number; body: AwardRfqPayload }) => procurementApi.awardRfq(id, body),
    onSuccess: async (saved) => {
      await invalidate()
      toast.success(saved.poNumber ? `${saved.poNumber} created for Finance review.` : 'RFQ awarded; LPO created.')
    },
    onError: (error: unknown) => {
      logger.error('Award RFQ failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const financeReview = useMutation({
    mutationFn: ({ id, body }: { id: number; body: FinancePoReviewPayload }) =>
      procurementApi.financeReview(id, body),
    onSuccess: async (saved) => {
      await invalidate()
      toast.success(`${saved.poNumber || 'LPO'} review saved.`)
    },
    onError: (error: unknown) => {
      logger.error('Finance LPO review failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const sendPurchaseOrder = useMutation({
    mutationFn: (id: number) => procurementApi.sendPurchaseOrder(id),
    onSuccess: async () => {
      await invalidate()
      toast.success('LPO sent to supplier.')
    },
    onError: (error: unknown) => {
      logger.error('Send LPO failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const receiveGoods = useMutation({
    mutationFn: ({ id, body }: { id: number; body: ReceiveGoodsPayload }) => procurementApi.receiveGoods(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Goods receipt recorded.')
    },
    onError: (error: unknown) => {
      logger.error('Goods receipt failed', error)
      toast.error(toUserMessage(error))
    },
  })

  return { createRfq, issueRfq, recordQuotation, awardRfq, financeReview, sendPurchaseOrder, receiveGoods }
}
