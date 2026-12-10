import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { feesApi } from '@/features/fees/api/fees.api'
import type {
  AllocateReceiptPayload,
  CampusBankPayload,
  ExtraSkillInvoicePayload,
  FeeCatalogPayload,
  FeeStructurePayload,
  RecordReceiptPayload,
  FeeReminderPayload,
} from '@/features/fees/types/fee.types'
import { logger } from '@/lib/logger'

export function useFeeStructures(termId?: number) {
  return useQuery({
    queryKey: queryKeys.fees.structures(termId),
    queryFn: () => feesApi.structures(termId),
  })
}

export function useFeeSetupStatus(termId?: number) {
  return useQuery({
    queryKey: queryKeys.fees.setupStatus(termId),
    queryFn: () => feesApi.setupStatus(termId),
  })
}

export function useCampusBankAccounts(campusId?: number) {
  return useQuery({
    queryKey: queryKeys.fees.campusBanks(campusId),
    queryFn: () => feesApi.campusBanks(campusId),
  })
}

export function useFeeCatalog() {
  return useQuery({
    queryKey: queryKeys.fees.catalog,
    queryFn: feesApi.catalog,
  })
}

export function useFeeReceipts(filters: { campusId?: number; status?: string } = {}) {
  return useQuery({
    queryKey: queryKeys.fees.receipts(filters),
    queryFn: () => feesApi.receipts(filters),
  })
}

export function useLearnerInvoices(learnerId: number | null) {
  return useQuery({
    queryKey: queryKeys.fees.learnerInvoices(learnerId ?? 0),
    queryFn: () => feesApi.learnerInvoices(learnerId as number),
    enabled: learnerId != null,
  })
}

export function useFeeCollectionReport(params: Record<string, string | number>) {
  return useQuery({
    queryKey: queryKeys.fees.collectionReport(params),
    queryFn: () => feesApi.collectionReport(params),
  })
}

export function useFeeTrendsReport(params: Record<string, string | number>) {
  return useQuery({
    queryKey: queryKeys.fees.trendsAndForecast(params),
    queryFn: () => feesApi.trendsAndForecast(params),
  })
}

export function useExtraSkillsReport(params: Record<string, string | number>) {
  return useQuery({
    queryKey: queryKeys.fees.extraSkillsReport(params),
    queryFn: () => feesApi.extraSkillsReport(params),
  })
}

export function useFeeLearnerHistory(learnerId: number | null) {
  return useQuery({
    queryKey: queryKeys.fees.learnerHistory(learnerId ?? 0),
    queryFn: () => feesApi.learnerHistory(learnerId as number),
    enabled: learnerId != null,
  })
}

export function useFeeOperationMutations() {
  const queryClient = useQueryClient()
  const invalidateSetup = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fees', 'structures'] }),
      queryClient.invalidateQueries({ queryKey: ['fees', 'setup-status'] }),
    ])
  }
  const invalidateReceipts = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fees', 'receipts'] }),
      queryClient.invalidateQueries({ queryKey: ['fees', 'learner-invoices'] }),
      queryClient.invalidateQueries({ queryKey: ['fees', 'balance'] }),
    ])
  }

  const saveStructure = useMutation({
    mutationFn: (body: FeeStructurePayload) => feesApi.saveStructure(body),
    onSuccess: async () => {
      await invalidateSetup()
      toast.success('Fee structure saved.')
    },
    onError: (error: unknown) => {
      logger.error('Save fee structure failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const deleteStructure = useMutation({
    mutationFn: (id: number) => feesApi.deleteStructure(id),
    onSuccess: async () => {
      await invalidateSetup()
      toast.success('Fee structure deleted.')
    },
    onError: (error: unknown) => {
      logger.error('Delete fee structure failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const saveCampusBank = useMutation({
    mutationFn: (body: CampusBankPayload) => feesApi.saveCampusBank(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['fees', 'campus-banks'] })
      toast.success('Campus bank account saved.')
    },
    onError: (error: unknown) => {
      logger.error('Save campus bank account failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const saveCatalogItem = useMutation({
    mutationFn: (body: FeeCatalogPayload) => feesApi.saveCatalogItem(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.fees.catalog })
      toast.success('Fee catalog item saved.')
    },
    onError: (error: unknown) => {
      logger.error('Save fee catalog item failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const generateTermInvoices = useMutation({
    mutationFn: (params: {
      termId: number
      campusId?: number
      learnerId?: number
      dueDate?: string
      notifyParents: boolean
    }) => feesApi.generateTermInvoices(params),
    onSuccess: (result) => {
      toast.success(`${result.invoicesProcessed ?? 0} term invoice(s) processed.`)
    },
    onError: (error: unknown) => {
      logger.error('Generate term invoices failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const createExtraSkillInvoice = useMutation({
    mutationFn: (body: ExtraSkillInvoicePayload) => feesApi.createExtraSkillInvoice(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['fees', 'learner-invoices'] })
      toast.success('Extra-skill invoice created and parent notified.')
    },
    onError: (error: unknown) => {
      logger.error('Create extra-skill invoice failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const createReceipt = useMutation({
    mutationFn: (body: RecordReceiptPayload) => feesApi.createReceipt(body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['fees', 'receipts'] })
      toast.success('Payment receipt recorded.')
    },
    onError: (error: unknown) => {
      logger.error('Record fee receipt failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const recordAndAllocate = useMutation({
    mutationFn: (body: Parameters<typeof feesApi.recordAndAllocate>[0]) => feesApi.recordAndAllocate(body),
    onSuccess: async () => {
      await invalidateReceipts()
      toast.success('Payment recorded, allocated, and receipt emailed to guardians.')
    },
    onError: (error: unknown) => {
      logger.error('Record and allocate fee receipt failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const allocateReceipt = useMutation({
    mutationFn: ({ id, body }: { id: number; body: AllocateReceiptPayload }) =>
      feesApi.allocateReceipt(id, body),
    onSuccess: async () => {
      await invalidateReceipts()
      toast.success('Receipt allocated. The backend has emailed the receipt to affected guardians.')
    },
    onError: (error: unknown) => {
      logger.error('Allocate fee receipt failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const sendReminders = useMutation({
    mutationFn: (body: FeeReminderPayload) => feesApi.sendReminders(body),
    onSuccess: (result) => {
      toast.success(result.dryRun
        ? `${result.matchedDefaulters ?? 0} reminder(s) matched for preview.`
        : `${result.emailsSent ?? 0} reminder(s) sent; ${result.skippedNoEmail ?? 0} skipped for missing email.`)
    },
    onError: (error: unknown) => {
      logger.error('Send fee reminders failed', error)
      toast.error(toUserMessage(error))
    },
  })

  return {
    saveStructure,
    deleteStructure,
    saveCampusBank,
    saveCatalogItem,
    generateTermInvoices,
    createExtraSkillInvoice,
    createReceipt,
    recordAndAllocate,
    allocateReceipt,
    sendReminders,
  }
}
