import type { Campus, Department } from '@/features/lookups/lookups.types'
import type { AcademicTerm } from '@/features/academic/types/academic.types'
import type { CostCenter } from '@/features/requisitions/types/requisition.types'

export interface BudgetAccountNode {
  id: number
  code?: string | null
  name: string
  description?: string | null
  active?: boolean
  parentAccountId?: number | null
  fullPath?: string | null
  subAccounts: BudgetAccountNode[]
}

export interface CostCenterTreeNode extends CostCenter {
  accounts: BudgetAccountNode[]
}

export interface BudgetAllocation {
  id: number
  term?: Pick<AcademicTerm, 'id' | 'name'> | null
  campus?: Pick<Campus, 'id' | 'name'> | null
  department?: Pick<Department, 'id' | 'name'> | null
  costCenter?: CostCenter | null
  account?: BudgetAccountNode | null
  allocatedAmount?: number | string | null
  notes?: string | null
  updatedAt?: string | null
}

export interface BudgetAccountPayload {
  costCenterId: number
  parentAccountId: number | null
  code: string
  name: string
  description?: string
  active?: boolean
}

export interface BudgetAllocationPayload {
  termId: number
  campusId?: number
  departmentId?: number
  costCenterId: number
  accountId: number
  subAccountId?: number | null
  allocatedAmount: number
  notes?: string
}
