import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { payablesApi } from '@/features/finance/api/finance.api'
import type { CaptureInvoicePayload, SupplierPaymentPayload } from '@/features/finance/types/finance.types'
import { logger } from '@/lib/logger'

export function usePayablesDashboard(campusId?: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.finance.payablesDashboard(campusId),
    queryFn: () => payablesApi.dashboard(campusId),
    enabled,
  })
}

export function useSupplierPayments() {
  return useQuery({
    queryKey: queryKeys.finance.payablesPayments,
    queryFn: payablesApi.payments,
  })
}

export function usePayablesMutations() {
  const queryClient = useQueryClient()
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['finance', 'payables-dashboard'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.payablesPayments }),
    ])
  }

  const captureInvoice = useMutation({
    mutationFn: (body: CaptureInvoicePayload) => payablesApi.captureInvoice(body),
    onSuccess: async (saved) => {
      await invalidate()
      toast.success(saved.invoiceNumber ? `Invoice ${saved.invoiceNumber} captured.` : 'Invoice captured.')
    },
    onError: (error: unknown) => {
      logger.error('Capture supplier invoice failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const recordPayment = useMutation({
    mutationFn: ({ id, body }: { id: number; body: SupplierPaymentPayload }) =>
      payablesApi.recordPayment(id, body),
    onSuccess: async (saved) => {
      await invalidate()
      toast.success(`Payment recorded for ${saved.invoice.invoiceNumber || 'invoice'}.`)
    },
    onError: (error: unknown) => {
      logger.error('Supplier invoice payment failed', error)
      toast.error(toUserMessage(error))
    },
  })

  return { captureInvoice, recordPayment }
}
