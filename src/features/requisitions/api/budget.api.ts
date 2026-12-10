import { api } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { BudgetAccount, BudgetMonitor } from '@/features/requisitions/types/requisition.types'
import type {
  BudgetAccountPayload,
  BudgetAllocation,
  BudgetAllocationPayload,
  CostCenterTreeNode,
} from '@/features/requisitions/types/budget-settings.types'

export interface BudgetAccountFilters {
  costCenterId?: number
  parentAccountId?: number
  topLevelOnly?: boolean
}

export interface BudgetAllocationFilters {
  termId?: number
  campusId?: number
}

export const budgetApi = {
  monitor: (params: { termId?: number; campusId?: number; departmentId?: number }) =>
    api.get<BudgetMonitor>(endpoints.budget.monitor, { params }).then((response) => response.data as BudgetMonitor),

  accounts: (costCenterId?: number) =>
    api
      .get<BudgetAccount[]>(endpoints.budget.accounts, {
        params: costCenterId ? { costCenterId } : {},
      })
      .then((response) => response.data ?? []),

  tree: () =>
    api.get<CostCenterTreeNode[]>(endpoints.budget.tree).then((response) => response.data ?? []),

  listAccounts: (filters: BudgetAccountFilters = {}) =>
    api.get<BudgetAccount[]>(endpoints.budget.accounts, { params: filters }).then((response) => response.data ?? []),

  saveAccount: (id: number | null, body: BudgetAccountPayload) =>
    id
      ? api.put<BudgetAccount>(endpoints.budget.accountById(id), body).then((response) => response.data as BudgetAccount)
      : api.post<BudgetAccount>(endpoints.budget.accounts, body).then((response) => response.data as BudgetAccount),

  deleteAccount: (id: number) => api.delete(endpoints.budget.accountById(id)).then(() => undefined),

  allocations: (filters: BudgetAllocationFilters = {}) =>
    api.get<BudgetAllocation[]>(endpoints.budget.allocations, { params: filters }).then((response) => response.data ?? []),

  saveAllocation: (id: number | null, body: BudgetAllocationPayload) =>
    id
      ? api.put<BudgetAllocation>(endpoints.budget.allocationById(id), body).then((response) => response.data as BudgetAllocation)
      : api.post<BudgetAllocation>(endpoints.budget.allocations, body).then((response) => response.data as BudgetAllocation),

  deleteAllocation: (id: number) => api.delete(endpoints.budget.allocationById(id)).then(() => undefined),

  template: () => api.getBlob(endpoints.budget.template),

  import: (termId: number, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return api.postMultipart<{ importedRows: number }>(endpoints.budget.import, body, {
      params: { termId },
    })
  },
}
