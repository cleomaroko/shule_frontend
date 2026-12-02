import { api } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  ExecutionPipeline,
  WorkflowCategory,
  WorkflowDefinition,
  WorkflowRole,
} from '@/features/requisitions/types/requisition.types'

export interface WorkflowDefinitionPayload {
  categoryId: number
  pipelineId: number
  name: string
  description?: string
  active: boolean
  steps: WorkflowDefinition['steps']
}

export const workflowsApi = {
  roles: () => api.get<WorkflowRole[]>(endpoints.workflows.roles).then((response) => response.data ?? []),
  categories: () =>
    api.get<WorkflowCategory[]>(endpoints.workflows.categories).then((response) => response.data ?? []),
  pipelines: () =>
    api.get<ExecutionPipeline[]>(endpoints.workflows.pipelines).then((response) => response.data ?? []),
  list: () =>
    api.get<WorkflowDefinition[]>(endpoints.workflows.list).then((response) => response.data ?? []),
  saveRole: (id: number | null, body: Partial<WorkflowRole>) =>
    id
      ? api.put<WorkflowRole>(endpoints.workflows.roleById(id), body).then((response) => response.data as WorkflowRole)
      : api.post<WorkflowRole>(endpoints.workflows.roles, body).then((response) => response.data as WorkflowRole),
  deleteRole: (id: number) => api.delete(endpoints.workflows.roleById(id)),
  saveCategory: (id: number | null, body: Partial<WorkflowCategory>) =>
    id
      ? api.put<WorkflowCategory>(endpoints.workflows.categoryById(id), body).then((response) => response.data as WorkflowCategory)
      : api.post<WorkflowCategory>(endpoints.workflows.categories, body).then((response) => response.data as WorkflowCategory),
  deleteCategory: (id: number) => api.delete(endpoints.workflows.categoryById(id)),
  savePipeline: (id: number | null, body: Partial<ExecutionPipeline>) =>
    id
      ? api.put<ExecutionPipeline>(endpoints.workflows.pipelineById(id), body).then((response) => response.data as ExecutionPipeline)
      : api.post<ExecutionPipeline>(endpoints.workflows.pipelines, body).then((response) => response.data as ExecutionPipeline),
  deletePipeline: (id: number) => api.delete(endpoints.workflows.pipelineById(id)),
  saveWorkflow: (id: number | null, body: WorkflowDefinitionPayload) =>
    id
      ? api.put<WorkflowDefinition>(endpoints.workflows.byId(id), body).then((response) => response.data as WorkflowDefinition)
      : api.post<WorkflowDefinition>(endpoints.workflows.list, body).then((response) => response.data as WorkflowDefinition),
  deleteWorkflow: (id: number) => api.delete(endpoints.workflows.byId(id)),
}
