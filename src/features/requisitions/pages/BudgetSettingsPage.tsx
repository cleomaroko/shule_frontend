import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { EmptyState, ErrorState, PageHeader } from '@/components/feedback/PageStates'
import { FormSection } from '@/components/forms/FormSection'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAcademicTermList } from '@/features/academic/hooks/useAcademic'
import { calendarIsCurrent, academicTermLabel, type AcademicTerm } from '@/features/academic/types/academic.types'
import { budgetApi } from '@/features/requisitions/api/budget.api'
import type { BudgetAccountNode, BudgetAllocation, BudgetAllocationPayload, CostCenterTreeNode } from '@/features/requisitions/types/budget-settings.types'
import { requisitionsApi } from '@/features/requisitions/api/requisitions.api'
import { useCostCenters } from '@/features/requisitions/hooks/useRequisitions'
import type { CostCenter } from '@/features/requisitions/types/requisition.types'
import { useCampuses, useDepartments } from '@/features/lookups/useLookups'
import { formatKes } from '@/lib/format'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

function flattenAccounts(nodes: BudgetAccountNode[], parentLabel = ''): Array<{ id: number; label: string }> {
  return nodes.flatMap((node) => {
    const label = `${parentLabel}${node.code ? `${node.code} · ` : ''}${node.name}`
    return [{ id: node.id, label }, ...flattenAccounts(node.subAccounts ?? [], `${label} / `)]
  })
}

function AccountNodes({
  nodes,
  depth = 0,
  onEdit,
  onDelete,
  canWrite,
  deletingId,
}: {
  nodes: BudgetAccountNode[]
  depth?: number
  onEdit: (account: BudgetAccountNode) => void
  onDelete: (account: BudgetAccountNode) => void
  canWrite: boolean
  deletingId?: number | undefined
}): ReactNode {
  if (!nodes.length) return null
  return (
    <ul className="flex flex-col gap-2">
      {nodes.map((account) => (
        <li key={account.id} className="rounded-lg border border-border p-3" style={{ marginLeft: `${depth * 12}px` }}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="type-label">{account.code ? `${account.code} · ` : ''}{account.name}</p>
              {account.description ? <p className="type-caption text-muted-foreground">{account.description}</p> : null}
              {account.fullPath ? <p className="type-caption mt-1 text-muted-foreground">{account.fullPath}</p> : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={account.active === false ? 'neutral' : 'success'}>{account.active === false ? 'Inactive' : 'Active'}</Badge>
              {canWrite ? <>
                <Button type="button" size="sm" variant="outline" onClick={() => onEdit(account)}>Edit</Button>
                <Button type="button" size="sm" variant="outline" isLoading={deletingId === account.id} onClick={() => onDelete(account)}>Delete</Button>
              </> : null}
            </div>
          </div>
          <div className="mt-2">
            <AccountNodes nodes={account.subAccounts ?? []} depth={depth + 1} onEdit={onEdit} onDelete={onDelete} canWrite={canWrite} deletingId={deletingId} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function BudgetSettingsPage(): ReactNode {
  useDocumentTitle('Budget Settings')
  const { user } = useAuth()
  const canWrite = can(user?.role, 'finance:access', user?.permissions)
    || can(user?.role, 'workflow:configure', user?.permissions)
  const queryClient = useQueryClient()
  const tree = useQuery({ queryKey: queryKeys.budget.tree, queryFn: budgetApi.tree })
  const centers = useCostCenters()
  const campuses = useCampuses()
  const departments = useDepartments()
  const terms = useAcademicTermList()
  const currentTerm = (terms.data ?? []).find(calendarIsCurrent)

  const invalidateBudget = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.budget.tree }),
      queryClient.invalidateQueries({ queryKey: queryKeys.budget.accounts() }),
      queryClient.invalidateQueries({ queryKey: ['budget', 'allocations'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.requisitions.costCenters }),
      queryClient.invalidateQueries({ queryKey: ['budget', 'monitor'] }),
    ])
  }
  const saveCenter = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: { code?: string | undefined; name: string; department?: { id: number } | null; active?: boolean } }) =>
      id ? requisitionsApi.updateCostCenter(id, body) : requisitionsApi.createCostCenter(body),
    onSuccess: async () => {
      await invalidateBudget()
      setCenterEditingId(null)
      setCenterCode('')
      setCenterName('')
      setCenterDepartmentId('')
      toast.success('Cost center saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const deleteCenter = useMutation({
    mutationFn: (id: number) => requisitionsApi.deleteCostCenter(id),
    onSuccess: async () => { await invalidateBudget(); toast.success('Cost center deleted.') },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const saveAccount = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: Parameters<typeof budgetApi.saveAccount>[1] }) =>
      budgetApi.saveAccount(id, body),
    onSuccess: async () => {
      await invalidateBudget()
      setAccountEditingId(null)
      setAccountCode('')
      setAccountName('')
      setAccountDescription('')
      setParentAccountId('')
      toast.success('Budget account saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const deleteAccount = useMutation({
    mutationFn: budgetApi.deleteAccount,
    onSuccess: async () => { await invalidateBudget(); toast.success('Budget account deleted.') },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const [centerEditingId, setCenterEditingId] = useState<number | null>(null)
  const [centerCode, setCenterCode] = useState('')
  const [centerName, setCenterName] = useState('')
  const [centerDepartmentId, setCenterDepartmentId] = useState('')
  const [centerActive, setCenterActive] = useState(true)
  const [accountEditingId, setAccountEditingId] = useState<number | null>(null)
  const [accountCenterId, setAccountCenterId] = useState('')
  const [parentAccountId, setParentAccountId] = useState('')
  const [accountCode, setAccountCode] = useState('')
  const [accountName, setAccountName] = useState('')
  const [accountDescription, setAccountDescription] = useState('')
  const [accountActive, setAccountActive] = useState(true)

  const selectedCenter = (tree.data ?? []).find((center) => String(center.id) === accountCenterId)
  const parentOptions = useMemo(() => flattenAccounts(selectedCenter?.accounts ?? []), [selectedCenter])
  const accountNodes = (center: CostCenterTreeNode) => center.accounts ?? []

  const submitCenter = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !centerName.trim()) return
    saveCenter.mutate({
      id: centerEditingId,
      body: {
        ...(centerCode.trim() ? { code: centerCode.trim() } : {}),
        name: centerName.trim(),
        department: Number(centerDepartmentId) ? { id: Number(centerDepartmentId) } : null,
        active: centerActive,
      },
    })
  }
  const submitAccount = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !Number(accountCenterId) || !accountCode.trim() || !accountName.trim()) {
      toast.error('Choose a cost center and enter an account code and name.')
      return
    }
    saveAccount.mutate({
      id: accountEditingId,
      body: {
        costCenterId: Number(accountCenterId),
        parentAccountId: Number(parentAccountId) || null,
        code: accountCode.trim(),
        name: accountName.trim(),
        ...(accountDescription.trim() ? { description: accountDescription.trim() } : {}),
        active: accountActive,
      },
    })
  }

  const editCenter = (center: CostCenter) => {
    setCenterEditingId(center.id)
    setCenterCode(center.code ?? '')
    setCenterName(center.name)
    setCenterDepartmentId(center.department?.id ? String(center.department.id) : '')
    setCenterActive(center.active !== false)
  }
  const editAccount = (centerId: number, account: BudgetAccountNode) => {
    setAccountEditingId(account.id)
    setAccountCenterId(String(centerId))
    setParentAccountId(String(account.parentAccountId ?? ''))
    setAccountCode(account.code ?? '')
    setAccountName(account.name)
    setAccountDescription(account.description ?? '')
    setAccountActive(account.active !== false)
  }
  const confirmDeleteCenter = (center: CostCenter) => {
    if (window.confirm(`Delete cost center "${center.name}"?`)) deleteCenter.mutate(center.id)
  }
  const confirmDeleteAccount = (account: BudgetAccountNode) => {
    if (window.confirm(`Delete budget account "${account.name}"?`)) deleteAccount.mutate(account.id)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Budget Settings" description="Manage cost centers, the chart of accounts, sub-accounts, and term allocations." />
      {!canWrite ? <p className="type-caption text-muted-foreground">Read-only view. Finance access or workflow configuration permission is required to make changes.</p> : null}

      <form onSubmit={submitCenter}>
      <FormSection title={centerEditingId ? 'Edit cost center' : 'Add cost center'} description="Each cost center can be assigned to a department and contains accounts.">
        <TextField label="Code" value={centerCode} onChange={(event) => setCenterCode(event.target.value)} />
        <TextField label="Name" value={centerName} onChange={(event) => setCenterName(event.target.value)} required />
        <SelectField label="Department" value={centerDepartmentId} onChange={setCenterDepartmentId} options={(departments.data ?? []).map((department) => ({ value: String(department.id), label: department.name }))} emptyLabel="No department" />
        <label className="type-body flex items-center gap-2"><input type="checkbox" checked={centerActive} onChange={(event) => setCenterActive(event.target.checked)} /> Active</label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" isLoading={saveCenter.isPending} loadingLabel="Saving" disabled={!canWrite}>Save cost center</Button>
          {centerEditingId ? <Button type="button" variant="outline" onClick={() => { setCenterEditingId(null); setCenterCode(''); setCenterName(''); setCenterDepartmentId(''); setCenterActive(true) }}>Cancel edit</Button> : null}
        </div>
      </FormSection>
      </form>

      {centers.isError ? <ErrorState message={toUserMessage(centers.error)} onRetry={() => void centers.refetch()} /> : null}
      <FormSection title="Cost centers" description="Edit the code, name, department, or active state; delete only when the center is no longer in use.">
        <div className="sm:col-span-2">
          {(centers.data ?? []).length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {(centers.data ?? []).map((center) => (
                <div key={center.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="type-label">{center.code ? `${center.code} · ` : ''}{center.name}</p><p className="type-caption text-muted-foreground">{center.department?.name || 'No department'}</p></div>
                  <div className="flex shrink-0 gap-2"><Button type="button" size="sm" variant="outline" onClick={() => editCenter(center)}>Edit</Button><Button type="button" size="sm" variant="outline" isLoading={deleteCenter.isPending} onClick={() => confirmDeleteCenter(center)}>Delete</Button></div>
                </div>
              ))}
            </div>
          ) : !centers.isLoading ? <EmptyState title="No cost centers" description="Create a cost center to start organizing accounts." /> : null}
        </div>
      </FormSection>

      <form onSubmit={submitAccount}>
      <FormSection title={accountEditingId ? 'Edit account' : 'Add account or sub-account'} description="Select a parent account to create a sub-account; leave it empty for a top-level account.">
        <SelectField label="Cost center" value={accountCenterId} onChange={(value) => { setAccountCenterId(value); setParentAccountId('') }} options={(tree.data ?? []).map((center) => ({ value: String(center.id), label: `${center.code ? `${center.code} · ` : ''}${center.name}` }))} allowEmpty={false} placeholder="Select cost center" />
        <SelectField label="Parent account (optional)" value={parentAccountId} onChange={setParentAccountId} options={parentOptions.filter((item) => item.id !== accountEditingId).map((item) => ({ value: String(item.id), label: item.label }))} emptyLabel="Top-level account" disabled={!accountCenterId || accountEditingId !== null} />
        <TextField label="Account code" value={accountCode} onChange={(event) => setAccountCode(event.target.value)} required />
        <TextField label="Account name" value={accountName} onChange={(event) => setAccountName(event.target.value)} required />
        <TextareaField label="Description" value={accountDescription} onChange={(event) => setAccountDescription(event.target.value)} rows={2} />
        <label className="type-body flex items-center gap-2"><input type="checkbox" checked={accountActive} onChange={(event) => setAccountActive(event.target.checked)} /> Active</label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" isLoading={saveAccount.isPending} loadingLabel="Saving" disabled={!canWrite}>Save account</Button>
          {accountEditingId ? <Button type="button" variant="outline" onClick={() => { setAccountEditingId(null); setParentAccountId(''); setAccountCode(''); setAccountName(''); setAccountDescription(''); setAccountActive(true) }}>Cancel edit</Button> : null}
        </div>
      </FormSection>
      </form>

      {tree.isError ? <ErrorState message={toUserMessage(tree.error)} onRetry={() => void tree.refetch()} /> : null}
      <FormSection title="Chart of accounts" description="Cost Center → Account → optional Sub-Account.">
        <div className="sm:col-span-2">
          {(tree.data ?? []).map((center) => (
            <section key={center.id} className="mb-4 rounded-xl border border-border p-4">
              <h3 className="type-heading">{center.code ? `${center.code} · ` : ''}{center.name}</h3>
              <p className="type-caption mb-3 text-muted-foreground">{center.department?.name || 'No department'} · {center.active === false ? 'Inactive' : 'Active'}</p>
              <AccountNodes nodes={accountNodes(center)} onEdit={(account) => editAccount(center.id, account)} onDelete={confirmDeleteAccount} canWrite={canWrite} deletingId={deleteAccount.isPending ? Number(deleteAccount.variables) : undefined} />
              {!center.accounts?.length ? <p className="type-caption text-muted-foreground">No accounts in this cost center.</p> : null}
            </section>
          ))}
          {!tree.isLoading && !(tree.data ?? []).length ? <EmptyState title="Chart of accounts is empty" description="Add cost centers and accounts to build the budget hierarchy." /> : null}
        </div>
      </FormSection>

      <TermAllocationsPanel
        canWrite={canWrite}
        centers={tree.data ?? []}
        terms={terms.data ?? []}
        campuses={campuses.data ?? []}
        departments={departments.data ?? []}
        currentTermId={currentTerm?.id}
        invalidate={invalidateBudget}
      />
    </div>
  )
}

function TermAllocationsPanel({
  canWrite,
  centers,
  terms,
  campuses,
  departments,
  currentTermId,
  invalidate,
}: {
  canWrite: boolean
  centers: CostCenterTreeNode[]
  terms: AcademicTerm[]
  campuses: Array<{ id: number; name: string }>
  departments: Array<{ id: number; name: string }>
  currentTermId?: number | undefined
  invalidate: () => Promise<void>
}): ReactNode {
  const queryClient = useQueryClient()
  const [termIdValue, setTermIdValue] = useState(currentTermId ? String(currentTermId) : '')
  const [campusIdValue, setCampusIdValue] = useState('')
  const [departmentIdValue, setDepartmentIdValue] = useState('')
  const [costCenterId, setCostCenterId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [subAccountId, setSubAccountId] = useState('')
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const selectedCenter = centers.find((item) => String(item.id) === costCenterId)
  const accountOptions = (selectedCenter?.accounts ?? []).map((account) => ({
    id: account.id,
    label: `${account.code ? `${account.code} · ` : ''}${account.name}`,
  }))
  const selectedAccount = selectedCenter?.accounts.find((item) => String(item.id) === accountId)
  useEffect(() => {
    if (!termIdValue && currentTermId) setTermIdValue(String(currentTermId))
  }, [currentTermId, termIdValue])
  const allocationFilters = useMemo(() => ({
    ...(Number(termIdValue) ? { termId: Number(termIdValue) } : {}),
    ...(Number(campusIdValue) ? { campusId: Number(campusIdValue) } : {}),
  }), [campusIdValue, termIdValue])
  const allocations = useQuery({
    queryKey: queryKeys.budget.allocations(allocationFilters),
    queryFn: () => budgetApi.allocations(allocationFilters),
    enabled: Boolean(Number(termIdValue)),
  })
  const save = useMutation({
    mutationFn: ({ id, body }: { id: number | null; body: BudgetAllocationPayload }) => budgetApi.saveAllocation(id, body),
    onSuccess: async () => {
      await invalidate()
      await queryClient.invalidateQueries({ queryKey: queryKeys.budget.allocations(allocationFilters) })
      setEditingId(null)
      setAmount('')
      setNotes('')
      toast.success('Term allocation saved.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const remove = useMutation({
    mutationFn: budgetApi.deleteAllocation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['budget', 'allocations'] })
      await queryClient.invalidateQueries({ queryKey: ['budget', 'monitor'] })
      toast.success('Term allocation deleted.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const edit = (row: BudgetAllocation) => {
    setEditingId(row.id)
    setTermIdValue(row.term?.id ? String(row.term.id) : termIdValue)
    setCampusIdValue(row.campus?.id ? String(row.campus.id) : '')
    setDepartmentIdValue(row.department?.id ? String(row.department.id) : '')
    setCostCenterId(row.costCenter?.id ? String(row.costCenter.id) : '')
    const rootAccount = centers.find((center) => center.id === row.costCenter?.id)?.accounts
      .find((account) => account.id === row.account?.id || account.subAccounts.some((subAccount) => subAccount.id === row.account?.id))
    const selectedSubAccount = rootAccount?.subAccounts.find((account) => account.id === row.account?.id)
    setAccountId(rootAccount ? String(rootAccount.id) : '')
    setSubAccountId(selectedSubAccount ? String(selectedSubAccount.id) : '')
    setAmount(String(row.allocatedAmount ?? ''))
    setNotes(row.notes ?? '')
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(amount)
    if (!canWrite || !Number(termIdValue) || !Number(costCenterId) || !Number(accountId) || !Number.isFinite(value) || value < 0) {
      toast.error('Select a term, cost center, account, and a valid allocation amount.')
      return
    }
    save.mutate({
      id: editingId,
      body: {
        termId: Number(termIdValue),
        ...(Number(campusIdValue) ? { campusId: Number(campusIdValue) } : {}),
        ...(Number(departmentIdValue) ? { departmentId: Number(departmentIdValue) } : {}),
        costCenterId: Number(costCenterId),
        accountId: Number(accountId),
        ...(Number(subAccountId) ? { subAccountId: Number(subAccountId) } : {}),
        allocatedAmount: value,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      },
    })
  }
  const columns: Array<DataColumn<BudgetAllocation>> = [
    { id: 'center', header: 'Cost center', cell: (row) => row.costCenter?.name || '—' },
    { id: 'account', header: 'Account', cell: (row) => row.account?.fullPath || row.account?.name || '—' },
    { id: 'department', header: 'Department', cell: (row) => row.department?.name || '—', hideOnMobile: true },
    { id: 'amount', header: 'Allocated', cell: (row) => formatKes(row.allocatedAmount) },
    { id: 'actions', header: 'Actions', cell: (row) => <div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={() => edit(row)}>Edit</Button><Button type="button" size="sm" variant="outline" onClick={() => { if (window.confirm('Delete this term allocation?')) remove.mutate(row.id) }}>Delete</Button></div> },
  ]

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h2 className="type-section-title">Term Budget Allocations</h2>
        <p className="type-caption mt-1 text-muted-foreground">Set or adjust manual term allocations alongside Excel imports.</p>
      </header>
      <form onSubmit={submit}>
      <FormSection title={editingId ? 'Edit allocation' : 'Add allocation'} description="Choose the term, optional campus/department, cost center, and account target.">
        <SelectField label="Term" value={termIdValue} onChange={setTermIdValue} options={terms.map((item) => ({ value: String(item.id), label: academicTermLabel(item) }))} allowEmpty={false} placeholder="Select term" />
        <SelectField label="Campus" value={campusIdValue} onChange={setCampusIdValue} options={campuses.map((item) => ({ value: String(item.id), label: item.name }))} emptyLabel="Group / HQ" />
        <SelectField label="Department" value={departmentIdValue} onChange={setDepartmentIdValue} options={departments.map((item) => ({ value: String(item.id), label: item.name }))} emptyLabel="No department" />
        <SelectField label="Cost center" value={costCenterId} onChange={(value) => { setCostCenterId(value); setAccountId(''); setSubAccountId('') }} options={centers.map((item) => ({ value: String(item.id), label: `${item.code ? `${item.code} · ` : ''}${item.name}` }))} allowEmpty={false} placeholder="Select cost center" />
        <SelectField label="Account" value={accountId} onChange={(value) => { setAccountId(value); setSubAccountId('') }} options={accountOptions.map((item) => ({ value: String(item.id), label: item.label }))} allowEmpty={false} placeholder="Select account" disabled={!costCenterId} />
        {selectedAccount?.subAccounts?.length ? <SelectField label="Sub-account (optional)" value={subAccountId} onChange={setSubAccountId} options={selectedAccount.subAccounts.map((item) => ({ value: String(item.id), label: `${item.code ? `${item.code} · ` : ''}${item.name}` }))} emptyLabel="Allocate to main account" /> : null}
        <TextField label="Allocated amount (KES)" type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        <TextareaField label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" isLoading={save.isPending} loadingLabel="Saving" disabled={!canWrite}>Save allocation</Button>{editingId ? <Button type="button" variant="outline" onClick={() => { setEditingId(null); setAmount(''); setNotes('') }}>Cancel edit</Button> : null}</div>
      </FormSection>
      </form>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="List term" value={termIdValue} onChange={setTermIdValue} options={terms.map((item) => ({ value: String(item.id), label: academicTermLabel(item) }))} placeholder="Select term" />
        <SelectField label="List campus" value={campusIdValue} onChange={setCampusIdValue} options={campuses.map((item) => ({ value: String(item.id), label: item.name }))} emptyLabel="All campuses / HQ" />
      </div>
      {allocations.isError ? <ErrorState message={toUserMessage(allocations.error)} onRetry={() => void allocations.refetch()} /> : null}
      {(allocations.data ?? []).length ? <DataTable columns={columns} rows={allocations.data ?? []} getRowId={(row) => row.id} isLoading={allocations.isLoading} page={1} pageSize={allocations.data?.length ?? 1} total={allocations.data?.length ?? 0} onPageChange={() => undefined} mobileCard={(row) => <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-label">{row.costCenter?.name || 'Cost center'} · {row.account?.name || 'Account'}</p><p className="type-caption text-muted-foreground">{row.department?.name || 'No department'} · {formatKes(row.allocatedAmount)}</p></div><Button size="sm" variant="outline" onClick={() => edit(row)}>Edit</Button></div>} /> : <EmptyState title={Number(termIdValue) ? 'No allocations found' : 'Choose a term'} description={Number(termIdValue) ? 'Create a manual allocation above or import an Excel budget.' : 'Select a term to view its allocations.'} />}
    </div>
  )
}
