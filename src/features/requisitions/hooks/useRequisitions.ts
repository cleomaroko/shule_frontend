import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { useAuth } from '@/auth/useAuth'
import {
  compactRequisitionQuery,
  requisitionsApi,
} from '@/features/requisitions/api/requisitions.api'
import { budgetApi } from '@/features/requisitions/api/budget.api'
import { workflowsApi } from '@/features/requisitions/api/workflows.api'
import type {
  CreateRequisitionPayload,
  RequisitionQuery,
  WorkflowActionPayload,
} from '@/features/requisitions/types/requisition.types'
import type { WorkflowDefinitionPayload } from '@/features/requisitions/api/workflows.api'
import { logger } from '@/lib/logger'

export function useRequisitionList(params?: RequisitionQuery) {
  const compact = compactRequisitionQuery(params)
  return useQuery({
    queryKey: queryKeys.requisitions.list(compact),
    queryFn: () => requisitionsApi.list(params),
  })
}

export function useMyRequisitions(enabled = true) {
  const { user } = useAuth()
  const username = user?.username ?? ''
  return useQuery({
    queryKey: queryKeys.requisitions.mine(username),
    queryFn: requisitionsApi.mine,
    enabled: enabled && Boolean(username),
  })
}

export function useRequisition(id: number | null) {
  return useQuery({
    queryKey: queryKeys.requisitions.detail(id ?? 0),
    queryFn: () => requisitionsApi.getById(id as number),
    enabled: id != null,
  })
}

export function useRequisitionDetails(id: number | null) {
  return useQuery({
    queryKey: queryKeys.requisitions.details(id ?? 0),
    queryFn: () => requisitionsApi.getDetails(id as number),
    enabled: id != null,
  })
}

export function usePendingApprovals(enabled = true) {
  return useQuery({
    queryKey: queryKeys.requisitions.pendingApprovals,
    queryFn: requisitionsApi.pendingApprovals,
    enabled,
  })
}

export function useCashAccountability(campusId?: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.requisitions.cashAccountability(campusId),
    queryFn: () => requisitionsApi.cashAccountability(campusId),
    enabled,
  })
}

export function useBudgetMonitor(params: { termId?: number; campusId?: number; departmentId?: number }) {
  const compact = Object.fromEntries(
    Object.entries(params).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
  )
  return useQuery({
    queryKey: queryKeys.budget.monitor(compact),
    queryFn: () => budgetApi.monitor(params),
  })
}

export function useBudgetAccounts(costCenterId?: number) {
  return useQuery({
    queryKey: queryKeys.budget.accounts(costCenterId),
    queryFn: () => budgetApi.accounts(costCenterId),
  })
}

export function useWorkflowSettings() {
  return useQuery({
    queryKey: queryKeys.workflows.all,
    queryFn: async () => {
      const [roles, categories, pipelines, workflows] = await Promise.all([
        workflowsApi.roles(),
        workflowsApi.categories(),
        workflowsApi.pipelines(),
        workflowsApi.list(),
      ])
      return { roles, categories, pipelines, workflows }
    },
  })
}

export function useWorkflowCatalogs() {
  const { categories, pipelines } = workflowsApi
  return {
    categories: useQuery({
      queryKey: queryKeys.workflows.categories,
      queryFn: categories,
      staleTime: 60_000,
    }),
    pipelines: useQuery({
      queryKey: queryKeys.workflows.pipelines,
      queryFn: pipelines,
      staleTime: 60_000,
    }),
  }
}

export function useRequisitionSummary(params?: RequisitionQuery) {
  const compact = compactRequisitionQuery(params)
  return useQuery({
    queryKey: queryKeys.requisitions.summary(compact),
    queryFn: () => requisitionsApi.summary(params),
  })
}

export function useCostCenters() {
  return useQuery({
    queryKey: queryKeys.requisitions.costCenters,
    queryFn: requisitionsApi.listCostCenters,
  })
}

export function useRequisitionMutations() {
  const queryClient = useQueryClient()
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.requisitions.all }),
      queryClient.invalidateQueries({ queryKey: ['budget', 'monitor'] }),
    ])
  }

  const create = useMutation({
    mutationFn: (body: CreateRequisitionPayload) => requisitionsApi.create(body),
    onSuccess: async (saved) => {
      await invalidate()
      if (saved.status === 'DRAFT') {
        toast.success(saved.requisitionNumber ? `Saved ${saved.requisitionNumber} as a draft.` : 'Requisition draft saved.')
      } else {
        toast.success(saved.requisitionNumber ? `Submitted ${saved.requisitionNumber}.` : 'Requisition submitted.')
      }
    },
    onError: (error: unknown) => {
      logger.error('Create requisition failed', error)
      toast.error(toUserMessage(error))
    },
  })

  const review = useMutation({
    mutationFn: ({ id, body }: { id: number; body: WorkflowActionPayload }) =>
      requisitionsApi.review(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Requisition reviewed.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const approve = useMutation({
    mutationFn: ({ id, body }: { id: number; body: WorkflowActionPayload }) =>
      requisitionsApi.approve(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Requisition approved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const receive = useMutation({
    mutationFn: (id: number) => requisitionsApi.receive(id),
    onSuccess: async () => {
      await invalidate()
      toast.success('Requisition marked as received.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const reject = useMutation({
    mutationFn: ({ id, body }: { id: number; body: WorkflowActionPayload }) =>
      requisitionsApi.reject(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Requisition rejected.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const sendBack = useMutation({
    mutationFn: ({ id, body }: { id: number; body: WorkflowActionPayload }) =>
      requisitionsApi.sendBack(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Requisition sent back for revision.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const release = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number
      body: { amount: number; paymentMethod: string; referenceNumber?: string; receiptUrl?: string; notes?: string }
    }) => requisitionsApi.release(id, body),
    onSuccess: async () => {
      await invalidate()
      queryClient.invalidateQueries({ queryKey: ['requisitions', 'cash-accountability'] })
      toast.success('Funds released.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const attachSupport = useMutation({
    mutationFn: ({ id, url }: { id: number; url?: string }) => requisitionsApi.attachSupport(id, url),
    onSuccess: async () => {
      await invalidate()
      queryClient.invalidateQueries({ queryKey: ['requisitions', 'cash-accountability'] })
      toast.success('Supporting document attached.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const saveWorkflowRole = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: Record<string, unknown> }) =>
      workflowsApi.saveRole(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Role saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const deleteWorkflowRole = useMutation({
    mutationFn: (id: number) => workflowsApi.deleteRole(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Role deleted.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const saveWorkflowCategory = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: Record<string, unknown> }) =>
      workflowsApi.saveCategory(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Workflow category saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const deleteWorkflowCategory = useMutation({
    mutationFn: (id: number) => workflowsApi.deleteCategory(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Workflow category deleted.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const saveWorkflowPipeline = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: Record<string, unknown> }) =>
      workflowsApi.savePipeline(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Pipeline saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const deleteWorkflowPipeline = useMutation({
    mutationFn: (id: number) => workflowsApi.deletePipeline(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Pipeline deleted.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const saveWorkflow = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: WorkflowDefinitionPayload }) =>
      workflowsApi.saveWorkflow(id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Workflow saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const deleteWorkflow = useMutation({
    mutationFn: (id: number) => workflowsApi.deleteWorkflow(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.workflows.all })
      toast.success('Workflow deleted.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const createCostCenter = useMutation({
    mutationFn: (body: { code?: string | undefined; name: string; department?: { id: number } | null; active?: boolean }) => requisitionsApi.createCostCenter(body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Cost center added.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const updateCostCenter = useMutation({
    mutationFn: ({ id, body }: { id: number; body: { code?: string | undefined; name: string; department?: { id: number } | null; active?: boolean } }) =>
      requisitionsApi.updateCostCenter(id, body),
    onSuccess: async () => {
      await invalidate()
      toast.success('Cost center updated.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const deleteCostCenter = useMutation({
    mutationFn: (id: number) => requisitionsApi.deleteCostCenter(id),
    onSuccess: async () => {
      await invalidate()
      toast.success('Cost center removed.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  return {
    create,
    review,
    approve,
    sendBack,
    receive,
    reject,
    release,
    attachSupport,
    saveWorkflowRole,
    deleteWorkflowRole,
    saveWorkflowCategory,
    deleteWorkflowCategory,
    saveWorkflowPipeline,
    deleteWorkflowPipeline,
    saveWorkflow,
    deleteWorkflow,
    createCostCenter,
    updateCostCenter,
    deleteCostCenter,
  }
}
