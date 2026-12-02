import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, Upload } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { can, hasPermission } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { SelectField } from '@/components/forms/SelectField'
import { ErrorState, EmptyState } from '@/components/feedback/PageStates'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAcademicTermList } from '@/features/academic/hooks/useAcademic'
import { useCampuses, useDepartments } from '@/features/lookups/useLookups'
import { budgetApi } from '@/features/requisitions/api/budget.api'
import { useBudgetMonitor } from '@/features/requisitions/hooks/useRequisitions'
import type { BudgetBucket } from '@/features/requisitions/types/requisition.types'
import { asMoney, formatKes } from '@/features/requisitions/types/requisition.types'

const BUDGET_METRICS = [
  { key: 'allocated', label: 'Allocated' },
  { key: 'actual', label: 'Actual' },
  { key: 'committed', label: 'Committed' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'available', label: 'Available' },
] as const

type BreakdownKey = 'byCostCenter' | 'byAccount' | 'byDepartment'

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function BreakdownTable({ rows }: { rows: BudgetBucket[] }): ReactNode {
  if (!rows.length) {
    return <EmptyState title="No budget lines" description="No budget breakdown is available for these filters." />
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[760px] border-collapse text-left type-caption">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Name</th>
            {BUDGET_METRICS.map((metric) => (
              <th key={metric.key} className="px-4 py-3 text-right font-medium">{metric.label}</th>
            ))}
            <th className="px-4 py-3 text-right font-medium">Utilization</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-border">
              <th scope="row" className="px-4 py-3 font-medium">{row.name}</th>
              {BUDGET_METRICS.map((metric) => (
                <td key={metric.key} className="px-4 py-3 text-right tabular-nums">{formatKes(row[metric.key])}</td>
              ))}
              <td className="px-4 py-3 text-right">
                <Badge variant={asMoney(row.utilizationPercent) > 100 ? 'destructive' : 'neutral'}>
                  {asMoney(row.utilizationPercent).toFixed(1)}%
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function BudgetMonitorPanel(): ReactNode {
  const { user } = useAuth()
  const terms = useAcademicTermList()
  const campuses = useCampuses()
  const departments = useDepartments()
  const [termId, setTermId] = useState('')
  const [campusId, setCampusId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const queryClient = useQueryClient()
  const canImport = hasPermission(user?.permissions, 'FINANCE_BUDGETS')
    || can(user?.role, 'workflow:configure', user?.permissions)
  const filters = useMemo(() => ({
    ...(Number(termId) > 0 ? { termId: Number(termId) } : {}),
    ...(Number(campusId) > 0 ? { campusId: Number(campusId) } : {}),
    ...(Number(departmentId) > 0 ? { departmentId: Number(departmentId) } : {}),
  }), [campusId, departmentId, termId])
  const monitor = useBudgetMonitor(filters)
  const importBudget = useMutation({
    mutationFn: () => {
      if (!Number(termId) || !file) throw new Error('Choose a term and an Excel file.')
      return budgetApi.import(Number(termId), file)
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['budget', 'monitor'] })
      setFile(null)
      toast.success(result.message ?? 'Budget imported.')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  const downloadTemplate = async () => {
    try {
      saveBlob(await budgetApi.template(), 'term_budget_template.xlsx')
    } catch (error) {
      toast.error(toUserMessage(error))
    }
  }

  if (monitor.isError) {
    return <ErrorState message={toUserMessage(monitor.error)} onRetry={() => void monitor.refetch()} />
  }

  const summary = monitor.data?.summary
  const breakdowns: Array<{ key: BreakdownKey; label: string; data: BudgetBucket[] }> = [
    { key: 'byCostCenter', label: 'Cost center', data: monitor.data?.byCostCenter ?? [] },
    { key: 'byAccount', label: 'Account', data: monitor.data?.byAccount ?? [] },
    { key: 'byDepartment', label: 'Department', data: monitor.data?.byDepartment ?? [] },
  ]

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SelectField
          label="Term"
          value={termId}
          onChange={setTermId}
          options={(terms.data ?? []).map((term) => ({ value: String(term.id), label: term.name }))}
          placeholder="Current term"
        />
        <SelectField
          label="Campus"
          value={campusId}
          onChange={setCampusId}
          options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))}
          placeholder="All campuses"
        />
        <SelectField
          label="Department"
          value={departmentId}
          onChange={setDepartmentId}
          options={(departments.data ?? []).map((department) => ({ value: String(department.id), label: department.name }))}
          placeholder="All departments"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-heading">Term budget import</p>
          <p className="type-caption mt-1 text-muted-foreground">
            Download the Excel template, fill in budget lines, then import it for a selected term.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button type="button" variant="outline" onClick={() => void downloadTemplate()}>
            <Download aria-hidden="true" />
            Download template
          </Button>
          {canImport ? (
            <>
              <Input
                type="file"
                accept=".xlsx,.xls"
                aria-label="Excel budget file"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="max-w-full sm:max-w-64"
              />
              <Button
                type="button"
                disabled={!file || !termId || importBudget.isPending}
                onClick={() => importBudget.mutate()}
              >
                <Upload aria-hidden="true" />
                {importBudget.isPending ? 'Importing…' : 'Import Excel'}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <p className="type-caption text-muted-foreground">
        Budget summary · {monitor.data?.term ?? 'Loading…'}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {BUDGET_METRICS.map((metric) => (
          <Card key={metric.key}>
            <CardContent className="p-4 sm:p-5">
              <p className="type-caption text-muted-foreground">{metric.label}</p>
              <p className="type-section-title mt-2 tabular-nums">
                {monitor.isLoading ? '—' : formatKes(summary?.[metric.key])}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="byCostCenter">
        <TabsList>
          {breakdowns.map((breakdown) => (
            <TabsTrigger key={breakdown.key} value={breakdown.key}>{breakdown.label} breakdown</TabsTrigger>
          ))}
        </TabsList>
        {breakdowns.map((breakdown) => (
          <TabsContent key={breakdown.key} value={breakdown.key}>
            <BreakdownTable rows={breakdown.data} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
