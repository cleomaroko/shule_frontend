import { api } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { BudgetAccount, BudgetMonitor } from '@/features/requisitions/types/requisition.types'

export const budgetApi = {
  monitor: (params: { termId?: number; campusId?: number; departmentId?: number }) =>
    api.get<BudgetMonitor>(endpoints.budget.monitor, { params }).then((response) => response.data as BudgetMonitor),

  accounts: (costCenterId?: number) =>
    api
      .get<BudgetAccount[]>(endpoints.budget.accounts, {
        params: costCenterId ? { costCenterId } : {},
      })
      .then((response) => response.data ?? []),

  template: () => api.getBlob(endpoints.budget.template),

  import: (termId: number, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return api.postMultipart<{ importedRows: number }>(endpoints.budget.import, body, {
      params: { termId },
    })
  },
}
