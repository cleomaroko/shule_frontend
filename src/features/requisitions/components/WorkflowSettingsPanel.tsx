import { Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { ErrorState } from '@/components/feedback/PageStates'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useRequisitionMutations,
  useWorkflowSettings,
} from '@/features/requisitions/hooks/useRequisitions'
import type {
  ExecutionPipeline,
  WorkflowCategory,
  WorkflowDefinition,
  WorkflowRole,
  WorkflowStep,
} from '@/features/requisitions/types/requisition.types'
import type { WorkflowDefinitionPayload } from '@/features/requisitions/api/workflows.api'
import { toUserMessage } from '@/api/errors'
import { displayValue } from '@/lib/format'
import { toast } from 'sonner'

type DeleteTarget = { kind: 'role' | 'category' | 'pipeline' | 'workflow'; id: number; label: string }
type EditorCategory = Omit<WorkflowCategory, 'id'> & { id: number | null }
type EditorPipeline = Omit<ExecutionPipeline, 'id'> & { id: number | null }
type EditorRole = Omit<WorkflowRole, 'id'> & { id: number | null; permissions: string[] }

interface WorkflowEditor {
  id: number | null
  categoryId: string
  pipelineId: string
  name: string
  description: string
  active: boolean
  steps: WorkflowStep[]
}

const blankCategory = (): EditorCategory => ({ id: null, code: '', name: '', description: '', active: true })
const blankPipeline = (): EditorPipeline => ({
  id: null,
  code: '',
  name: '',
  description: '',
  affectsBudget: true,
  requiresCashAccountability: false,
  active: true,
})
const blankRole = (): EditorRole => ({
  id: null,
  name: '',
  code: '',
  description: '',
  defaultScope: 'CAMPUS',
  permissions: [],
})
const blankStep = (order: number): WorkflowStep => ({
  stepOrder: order,
  stepTitle: '',
  allowedRoles: '',
  reviewerInstruction: '',
  minAmountThreshold: null,
  campusScoped: false,
  departmentScoped: false,
  canEditAmount: false,
})

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}): ReactNode {
  return (
    <label className="flex items-center gap-2 type-label">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      {label}
    </label>
  )
}

function LookupEditor<T extends { id: number | null }>({
  title,
  description,
  value,
  onSubmit,
  isSaving,
  onCancel,
  children,
}: {
  title: string
  description: string
  value: T
  onSubmit: (event: FormEvent) => void
  isSaving: boolean
  onCancel: () => void
  children: ReactNode
}): ReactNode {
  return (
    <form className="space-y-3 rounded-xl border border-border bg-muted/30 p-4" onSubmit={onSubmit}>
      <div>
        <h3 className="type-heading">{title}</h3>
        <p className="type-caption text-muted-foreground">{description}</p>
      </div>
      {children}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving}>{isSaving ? 'Saving…' : value.id ? 'Save changes' : 'Create'}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

export function WorkflowSettingsPanel(): ReactNode {
  const settings = useWorkflowSettings()
  const mutations = useRequisitionMutations()
  const [category, setCategory] = useState<EditorCategory | null>(null)
  const [pipeline, setPipeline] = useState<EditorPipeline | null>(null)
  const [role, setRole] = useState<EditorRole | null>(null)
  const [workflow, setWorkflow] = useState<WorkflowEditor | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)

  if (settings.isError) {
    return <ErrorState message={toUserMessage(settings.error)} onRetry={() => void settings.refetch()} />
  }
  const data = settings.data
  const saving = mutations.saveWorkflowRole.isPending
    || mutations.saveWorkflowCategory.isPending
    || mutations.saveWorkflowPipeline.isPending
    || mutations.saveWorkflow.isPending
  const closeEditors = () => { setCategory(null); setPipeline(null); setRole(null) }

  const submitCategory = (event: FormEvent) => {
    event.preventDefault()
    if (!category?.code.trim() || !category.name.trim()) {
      toast.error('Category code and name are required.')
      return
    }
    mutations.saveWorkflowCategory.mutate({
      id: category.id,
      body: { ...category, code: category.code.trim().toUpperCase(), name: category.name.trim() },
    }, { onSuccess: closeEditors })
  }
  const submitPipeline = (event: FormEvent) => {
    event.preventDefault()
    if (!pipeline?.code.trim() || !pipeline.name.trim()) {
      toast.error('Pipeline code and name are required.')
      return
    }
    mutations.saveWorkflowPipeline.mutate({
      id: pipeline.id,
      body: { ...pipeline, code: pipeline.code.trim().toUpperCase(), name: pipeline.name.trim() },
    }, { onSuccess: closeEditors })
  }
  const submitRole = (event: FormEvent) => {
    event.preventDefault()
    if (!role?.name.trim()) {
      toast.error('Role name is required.')
      return
    }
    mutations.saveWorkflowRole.mutate({
      id: role.id,
      body: { ...role, name: role.name.trim(), permissions: role.permissions },
    }, { onSuccess: closeEditors })
  }
  const submitWorkflow = (event: FormEvent) => {
    event.preventDefault()
    if (!workflow || !Number(workflow.categoryId) || !Number(workflow.pipelineId) || !workflow.name.trim()) {
      toast.error('Select a category and pipeline and enter a workflow name.')
      return
    }
    if (workflow.steps.some((step) => !step.stepTitle.trim() || !step.allowedRoles.trim())) {
      toast.error('Every workflow step needs a title and at least one allowed role.')
      return
    }
    const body: WorkflowDefinitionPayload = {
      categoryId: Number(workflow.categoryId),
      pipelineId: Number(workflow.pipelineId),
      name: workflow.name.trim(),
      description: workflow.description.trim(),
      active: workflow.active,
      steps: workflow.steps.map((step, index) => ({
        ...step,
        stepOrder: Number(step.stepOrder) || index + 1,
        stepTitle: step.stepTitle.trim(),
        allowedRoles: step.allowedRoles.trim(),
        reviewerInstruction: step.reviewerInstruction?.trim() || null,
        minAmountThreshold: step.minAmountThreshold === '' || step.minAmountThreshold == null
          ? null
          : Number(step.minAmountThreshold),
      })),
    }
    mutations.saveWorkflow.mutate({ id: workflow.id, body }, { onSuccess: () => setWorkflow(null) })
  }
  const confirmDelete = () => {
    if (!deleteTarget) return
    const callbacks = { onSuccess: () => setDeleteTarget(null) }
    if (deleteTarget.kind === 'role') mutations.deleteWorkflowRole.mutate(deleteTarget.id, callbacks)
    if (deleteTarget.kind === 'category') mutations.deleteWorkflowCategory.mutate(deleteTarget.id, callbacks)
    if (deleteTarget.kind === 'pipeline') mutations.deleteWorkflowPipeline.mutate(deleteTarget.id, callbacks)
    if (deleteTarget.kind === 'workflow') mutations.deleteWorkflow.mutate(deleteTarget.id, callbacks)
  }
  const editWorkflow = (row?: WorkflowDefinition) => setWorkflow(row
    ? {
        id: row.id,
        categoryId: String(row.category.id),
        pipelineId: String(row.pipeline.id),
        name: row.name,
        description: row.description ?? '',
        active: row.active,
        steps: row.steps.map((step) => ({ ...step })),
      }
    : {
        id: null,
        categoryId: String(data?.categories[0]?.id ?? ''),
        pipelineId: String(data?.pipelines[0]?.id ?? ''),
        name: '',
        description: '',
        active: true,
        steps: [blankStep(1)],
      })

  const updateStep = (index: number, patch: Partial<WorkflowStep>) => {
    setWorkflow((current) => current
      ? { ...current, steps: current.steps.map((step, rowIndex) => rowIndex === index ? { ...step, ...patch } : step) }
      : current)
  }

  return (
    <div className="space-y-4">
      <p className="type-caption text-muted-foreground">
        Manage workflow categories, pipelines, approval definitions, steps, and staff roles. The backend enforces access for Super Admin, IT Admin/Officer, HAF, and CEO roles.
      </p>
      {settings.isLoading ? <p className="type-body text-muted-foreground">Loading workflow configuration…</p> : null}
      <Tabs defaultValue="workflows">
        <TabsList>
          <TabsTrigger value="workflows">Workflows</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="pipelines">Pipelines</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="space-y-4">
          <Button type="button" variant="outline" onClick={() => { closeEditors(); setCategory(blankCategory()) }}>
            <Plus aria-hidden="true" /> Add category
          </Button>
          {category ? (
            <LookupEditor
              title={category.id ? 'Edit category' : 'New category'}
              description="Categories identify the workflow scope, such as CAMPUS or SENATE."
              value={category}
              onSubmit={submitCategory}
              isSaving={mutations.saveWorkflowCategory.isPending}
              onCancel={() => setCategory(null)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Category code" placeholder="Code (e.g. CAMPUS)" value={category.code} onChange={(event) => setCategory({ ...category, code: event.target.value })} required />
                <Input aria-label="Category name" placeholder="Name" value={category.name} onChange={(event) => setCategory({ ...category, name: event.target.value })} required />
                <Input aria-label="Category description" placeholder="Description" value={category.description ?? ''} onChange={(event) => setCategory({ ...category, description: event.target.value })} className="sm:col-span-2" />
                <ToggleField label="Active" checked={category.active} onChange={(active) => setCategory({ ...category, active })} />
              </div>
            </LookupEditor>
          ) : null}
          <div className="space-y-2">
            {(data?.categories ?? []).map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                <div><p className="type-label font-semibold">{row.name} <span className="text-muted-foreground">({row.code})</span></p><p className="type-caption text-muted-foreground">{row.description || 'No description'} · {row.active ? 'Active' : 'Inactive'}</p></div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { closeEditors(); setCategory({ ...row }) }}>Edit</Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${row.name}`} onClick={() => setDeleteTarget({ kind: 'category', id: row.id, label: row.name })}><Trash2 aria-hidden="true" /></Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="pipelines" className="space-y-4">
          <Button type="button" variant="outline" onClick={() => { closeEditors(); setPipeline(blankPipeline()) }}>
            <Plus aria-hidden="true" /> Add pipeline
          </Button>
          {pipeline ? (
            <LookupEditor
              title={pipeline.id ? 'Edit pipeline' : 'New pipeline'}
              description="Pipelines control budget impact and cash accountability behavior."
              value={pipeline}
              onSubmit={submitPipeline}
              isSaving={mutations.saveWorkflowPipeline.isPending}
              onCancel={() => setPipeline(null)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Pipeline code" placeholder="Code (e.g. CASH)" value={pipeline.code} onChange={(event) => setPipeline({ ...pipeline, code: event.target.value })} required />
                <Input aria-label="Pipeline name" placeholder="Name" value={pipeline.name} onChange={(event) => setPipeline({ ...pipeline, name: event.target.value })} required />
                <Input aria-label="Pipeline description" placeholder="Description" value={pipeline.description ?? ''} onChange={(event) => setPipeline({ ...pipeline, description: event.target.value })} className="sm:col-span-2" />
                <ToggleField label="Affects budget" checked={pipeline.affectsBudget} onChange={(affectsBudget) => setPipeline({ ...pipeline, affectsBudget })} />
                <ToggleField label="Requires cash accountability" checked={pipeline.requiresCashAccountability} onChange={(requiresCashAccountability) => setPipeline({ ...pipeline, requiresCashAccountability })} />
                <ToggleField label="Active" checked={pipeline.active} onChange={(active) => setPipeline({ ...pipeline, active })} />
              </div>
            </LookupEditor>
          ) : null}
          <div className="space-y-2">
            {(data?.pipelines ?? []).map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                <div><p className="type-label font-semibold">{row.name} <span className="text-muted-foreground">({row.code})</span></p><p className="type-caption text-muted-foreground">{row.description || 'No description'} · {row.affectsBudget ? 'Budget impact' : 'No budget impact'} · {row.requiresCashAccountability ? '48h accountability' : 'No cash clock'}</p></div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { closeEditors(); setPipeline({ ...row }) }}>Edit</Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${row.name}`} onClick={() => setDeleteTarget({ kind: 'pipeline', id: row.id, label: row.name })}><Trash2 aria-hidden="true" /></Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="roles" className="space-y-4">
          <Button type="button" variant="outline" onClick={() => { closeEditors(); setRole(blankRole()) }}>
            <Plus aria-hidden="true" /> Add role
          </Button>
          {role ? (
            <LookupEditor
              title={role.id ? 'Edit staff role' : 'New staff role'}
              description="Set the staff role name, scope, and permission keys."
              value={role}
              onSubmit={submitRole}
              isSaving={mutations.saveWorkflowRole.isPending}
              onCancel={() => setRole(null)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Input aria-label="Role name" placeholder="Name" value={role.name} onChange={(event) => setRole({ ...role, name: event.target.value })} required />
                <Input aria-label="Role code" placeholder="Code" value={role.code ?? ''} onChange={(event) => setRole({ ...role, code: event.target.value })} />
                <Input aria-label="Role description" placeholder="Description" value={role.description ?? ''} onChange={(event) => setRole({ ...role, description: event.target.value })} className="sm:col-span-2" />
                <SelectField
                  label="Default scope"
                  value={role.defaultScope ?? 'CAMPUS'}
                  onChange={(defaultScope) => setRole({ ...role, defaultScope })}
                  options={['ALL_CAMPUSES', 'CAMPUS', 'SECTION', 'CLASS'].map((value) => ({ value, label: value.replaceAll('_', ' ') }))}
                  allowEmpty={false}
                />
                <Input
                  aria-label="Role permissions"
                  placeholder="Permissions (comma-separated)"
                  value={(role.permissions ?? []).join(', ')}
                  onChange={(event) => setRole({ ...role, permissions: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })}
                />
              </div>
            </LookupEditor>
          ) : null}
          <div className="space-y-2">
            {(data?.roles ?? []).map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                <div><p className="type-label font-semibold">{row.name} <span className="text-muted-foreground">{row.code ? `(${row.code})` : ''}</span></p><p className="type-caption text-muted-foreground">{row.defaultScope || 'No scope'} · {row.permissions?.length ?? 0} permissions</p></div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { closeEditors(); setRole({ ...row, permissions: [...(row.permissions ?? [])] }) }}>Edit</Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${row.name}`} onClick={() => setDeleteTarget({ kind: 'role', id: row.id, label: row.name })}><Trash2 aria-hidden="true" /></Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="workflows" className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="type-caption text-muted-foreground">Each workflow is unique to a category and pipeline. Step edits are saved as part of the workflow definition.</p>
            <Button type="button" onClick={() => editWorkflow()} disabled={!data?.categories.length || !data?.pipelines.length}>
              <Plus aria-hidden="true" /> Add workflow
            </Button>
          </div>
          <div className="space-y-2">
            {(data?.workflows ?? []).map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                <div><p className="type-label font-semibold">{row.name}</p><p className="type-caption text-muted-foreground">{row.category?.code} · {row.pipeline?.code} · {row.steps?.length ?? 0} steps · {row.active ? 'Active' : 'Inactive'}</p></div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => editWorkflow(row)}>Edit steps</Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${row.name}`} onClick={() => setDeleteTarget({ kind: 'workflow', id: row.id, label: row.name })}><Trash2 aria-hidden="true" /></Button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={workflow !== null} onOpenChange={(open) => { if (!open) setWorkflow(null) }}>
        <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1rem)] max-w-4xl flex-col overflow-hidden p-0">
          <DialogHeader className="px-5 pt-6 sm:px-6">
            <DialogTitle>{workflow?.id ? 'Edit workflow' : 'Create workflow'}</DialogTitle>
            <DialogDescription>Configure the workflow and all of its approval steps.</DialogDescription>
          </DialogHeader>
          {workflow ? (
            <form className="flex min-h-0 flex-1 flex-col" onSubmit={submitWorkflow}>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-4 sm:px-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField label="Category" value={workflow.categoryId} onChange={(categoryId) => setWorkflow({ ...workflow, categoryId })} options={(data?.categories ?? []).map((item) => ({ value: String(item.id), label: `${item.name} (${item.code})` }))} allowEmpty={false} />
                  <SelectField label="Pipeline" value={workflow.pipelineId} onChange={(pipelineId) => setWorkflow({ ...workflow, pipelineId })} options={(data?.pipelines ?? []).map((item) => ({ value: String(item.id), label: `${item.name} (${item.code})` }))} allowEmpty={false} />
                  <Input aria-label="Workflow name" placeholder="Workflow name" value={workflow.name} onChange={(event) => setWorkflow({ ...workflow, name: event.target.value })} required />
                  <Input aria-label="Workflow description" placeholder="Description" value={workflow.description} onChange={(event) => setWorkflow({ ...workflow, description: event.target.value })} />
                  <ToggleField label="Active" checked={workflow.active} onChange={(active) => setWorkflow({ ...workflow, active })} />
                </div>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="type-heading">Approval steps</h3>
                    <Button type="button" variant="outline" size="sm" onClick={() => setWorkflow({ ...workflow, steps: [...workflow.steps, blankStep(workflow.steps.length + 1)] })}>
                      <Plus aria-hidden="true" /> Add step
                    </Button>
                  </div>
                  {workflow.steps.map((step, index) => (
                    <section key={step.id ?? index} className="space-y-3 rounded-xl border border-border p-3 sm:p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="type-label font-semibold">Step {index + 1}</p>
                        <Button type="button" size="icon" variant="ghost" aria-label={`Remove step ${index + 1}`} onClick={() => setWorkflow({ ...workflow, steps: workflow.steps.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 aria-hidden="true" /></Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input aria-label={`Step ${index + 1} order`} type="number" min="1" placeholder="Order" value={step.stepOrder} onChange={(event) => updateStep(index, { stepOrder: Number(event.target.value) })} />
                        <Input aria-label={`Step ${index + 1} title`} placeholder="Step title" value={step.stepTitle} onChange={(event) => updateStep(index, { stepTitle: event.target.value })} required />
                        <Input aria-label={`Step ${index + 1} allowed roles`} placeholder="Allowed roles (comma-separated)" value={step.allowedRoles} onChange={(event) => updateStep(index, { allowedRoles: event.target.value })} required />
                        <Input aria-label={`Step ${index + 1} threshold`} type="number" min="0" step="any" placeholder="Minimum amount threshold (optional)" value={step.minAmountThreshold ?? ''} onChange={(event) => updateStep(index, { minAmountThreshold: event.target.value === '' ? null : Number(event.target.value) })} />
                        <TextareaField label="Reviewer instruction" name={`step-instruction-${index}`} value={step.reviewerInstruction ?? ''} onChange={(event) => updateStep(index, { reviewerInstruction: event.target.value })} rows={2} />
                        <div className="flex flex-col gap-3 sm:pt-2">
                          <ToggleField label="Campus scoped" checked={step.campusScoped} onChange={(campusScoped) => updateStep(index, { campusScoped })} />
                          <ToggleField label="Department scoped" checked={step.departmentScoped} onChange={(departmentScoped) => updateStep(index, { departmentScoped })} />
                          <ToggleField label="Can edit approved amount" checked={step.canEditAmount} onChange={(canEditAmount) => updateStep(index, { canEditAmount })} />
                        </div>
                      </div>
                    </section>
                  ))}
                </div>
              </div>
              <DialogFooter className="border-t border-border px-5 py-4 sm:px-6">
                <Button type="button" variant="outline" onClick={() => setWorkflow(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving…' : workflow.id ? 'Save workflow' : 'Create workflow'}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title={`Delete ${deleteTarget?.kind ?? 'item'}`}
        description={`Delete ${displayValue(deleteTarget?.label)}? This cannot be undone and may be declined if records still use it.`}
        confirmLabel="Delete"
        confirmVariant="destructive"
        isConfirming={mutations.deleteWorkflowRole.isPending || mutations.deleteWorkflowCategory.isPending || mutations.deleteWorkflowPipeline.isPending || mutations.deleteWorkflow.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
