import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { EmptyState, ErrorState } from '@/components/feedback/PageStates'
import { FormSection } from '@/components/forms/FormSection'
import { SelectField } from '@/components/forms/SelectField'
import { TextField } from '@/components/forms/TextField'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { academicTermLabel, calendarIsCurrent } from '@/features/academic/types/academic.types'
import { useAcademicTermList } from '@/features/academic/hooks/useAcademic'
import { useCampuses } from '@/features/lookups/useLookups'
import { useLearnerList } from '@/features/learners/hooks/useLearners'
import {
  useExtraSkillsReport,
  useFeeCollectionReport,
  useFeeLearnerHistory,
  useFeeOperationMutations,
  useFeeTrendsReport,
} from '@/features/fees/hooks/useFeeOperations'
import type { ExtraSkillReportItem, FeeDefaulter, FeeReportGroup, FeeTermTrend } from '@/features/fees/types/fee.types'
import { formatKes, formatPersonName } from '@/lib/format'

interface LearnerHistorySummary {
  fullName?: string
  lifetimeBilled?: number | string
  lifetimePaid?: number | string
  lifetimeBalance?: number | string
  lifetimeCompletionPercent?: number
  termsWithPendingBalance?: number
  paymentReliabilityRating?: string
  termHistory?: Array<{
    term?: string
    billed?: number | string
    paid?: number | string
    balance?: number | string
  }>
}

export function FeeReportsPanel(): ReactNode {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'fees:write', user?.permissions)
  const terms = useAcademicTermList()
  const campuses = useCampuses()
  const learners = useLearnerList()
  const currentTerm = (terms.data ?? []).find(calendarIsCurrent)
  const [termValue, setTermValue] = useState('')
  const [campusValue, setCampusValue] = useState('')
  const termId = Number(termValue) || currentTerm?.id
  const campusId = Number(campusValue) || undefined
  const reportParams = useMemo(() => ({
    ...(termId ? { termId } : {}),
    ...(campusId ? { campusId } : {}),
  }), [campusId, termId])
  const collection = useFeeCollectionReport(reportParams)
  const trends = useFeeTrendsReport(campusId ? { campusId } : {})
  const extraSkills = useExtraSkillsReport(reportParams)
  const [learnerIdValue, setLearnerIdValue] = useState('')
  const history = useFeeLearnerHistory(Number(learnerIdValue) || null)
  const { sendReminders } = useFeeOperationMutations()
  const [className, setClassName] = useState('')
  const [minBalance, setMinBalance] = useState('1')
  const [reminderPreview, setReminderPreview] = useState<Awaited<ReturnType<typeof sendReminders.mutateAsync>> | null>(null)

  const summary = collection.data?.summary
  const groupColumns: Array<DataColumn<FeeReportGroup>> = [
    { id: 'name', header: 'Class / campus', cell: (row) => row.name },
    { id: 'learners', header: 'Learners', cell: (row) => row.totalLearners ?? 0 },
    { id: 'billed', header: 'Billed', cell: (row) => formatKes(row.totalBilled), hideOnMobile: true },
    { id: 'collected', header: 'Collected', cell: (row) => formatKes(row.totalCollected) },
    { id: 'pending', header: 'Outstanding', cell: (row) => formatKes(row.totalPending) },
    { id: 'rate', header: 'Collection', cell: (row) => <Badge variant={row.is100PercentPaid ? 'success' : 'neutral'}>{Number(row.collectionRatePercent ?? 0).toFixed(1)}%</Badge> },
  ]
  const defaulterColumns: Array<DataColumn<FeeDefaulter>> = [
    { id: 'learner', header: 'Learner', cell: (row) => row.studentName || '—' },
    { id: 'admission', header: 'Admission', cell: (row) => row.admissionNumber || '—', hideOnMobile: true },
    { id: 'class', header: 'Campus / class', cell: (row) => [row.campus, row.className].filter(Boolean).join(' · ') || '—', hideOnMobile: true },
    { id: 'balance', header: 'Balance', cell: (row) => formatKes(row.balance) },
    { id: 'paid', header: 'Paid', cell: (row) => `${Number(row.paidPercent ?? 0).toFixed(1)}%`, hideOnMobile: true },
  ]
  const trendColumns: Array<DataColumn<FeeTermTrend>> = [
    { id: 'term', header: 'Term', cell: (row) => row.termLabel },
    { id: 'learners', header: 'Learners', cell: (row) => row.learnersInvoiced ?? 0, hideOnMobile: true },
    { id: 'billed', header: 'Billed', cell: (row) => formatKes(row.billed), hideOnMobile: true },
    { id: 'collected', header: 'Collected', cell: (row) => formatKes(row.collected) },
    { id: 'pending', header: 'Pending', cell: (row) => formatKes(row.pending) },
    { id: 'rate', header: 'Collection', cell: (row) => `${Number(row.collectionRatePercent ?? 0).toFixed(1)}%` },
  ]
  const skillColumns: Array<DataColumn<ExtraSkillReportItem>> = [
    { id: 'skill', header: 'Activity', cell: (row) => row.skillName },
    { id: 'invoiced', header: 'Learners invoiced', cell: (row) => row.totalInvoicedLearners ?? 0 },
    { id: 'billed', header: 'Billed', cell: (row) => formatKes(row.totalBilled), hideOnMobile: true },
    { id: 'collected', header: 'Collected', cell: (row) => formatKes(row.totalCollected) },
    { id: 'pending', header: 'Outstanding', cell: (row) => formatKes(row.totalPending) },
  ]

  const submitReminders = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite) return
    const value = Number(minBalance)
    if (!Number.isFinite(value) || value < 0) {
      toast.error('Minimum balance must be zero or more.')
      return
    }
    sendReminders.mutate({
      ...(termId ? { termId } : {}),
      ...(campusId ? { campusId } : {}),
      ...(className.trim() ? { className: className.trim() } : {}),
      minBalance: value,
      dryRun: true,
    }, { onSuccess: setReminderPreview })
  }
  const sendActualReminders = () => {
    if (!canWrite || !reminderPreview?.dryRun) return
    sendReminders.mutate({
      ...(termId ? { termId } : {}),
      ...(campusId ? { campusId } : {}),
      ...(className.trim() ? { className: className.trim() } : {}),
      minBalance: Number(minBalance),
      dryRun: false,
    }, { onSuccess: (result) => { setReminderPreview(result); void collection.refetch() } })
  }

  const historyData = history.data as LearnerHistorySummary | undefined
  const learnerOptions = (learners.data ?? []).map((learner) => ({
    value: String(learner.id),
    label: `${formatPersonName(learner)}${learner.admissionNumber ? ` · ${learner.admissionNumber}` : ''}`,
  }))

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Term" value={termValue || (currentTerm ? String(currentTerm.id) : '')} onChange={setTermValue} options={(terms.data ?? []).map((term) => ({ value: String(term.id), label: academicTermLabel(term) }))} placeholder="Current term" />
        <SelectField label="Campus" value={campusValue} onChange={setCampusValue} options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))} emptyLabel="All campuses" />
      </div>

      <Tabs defaultValue="collection">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="collection">Collection & defaulters</TabsTrigger>
          <TabsTrigger value="trends">Trends & forecast</TabsTrigger>
          <TabsTrigger value="skills">Extra skills</TabsTrigger>
          <TabsTrigger value="history">Learner history & reminders</TabsTrigger>
        </TabsList>
        <TabsContent value="collection" className="flex flex-col gap-4">
          {collection.isError ? <ErrorState message={toUserMessage(collection.error)} onRetry={() => void collection.refetch()} /> : null}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Learners', summary?.totalLearners],
              ['Billed', formatKes(summary?.totalBilled)],
              ['Collected', formatKes(summary?.totalCollected)],
              ['Outstanding', formatKes(summary?.totalPending)],
            ].map(([label, value]) => <Card key={String(label)}><CardContent className="p-4"><p className="type-caption text-muted-foreground">{label}</p><p className="type-section-title mt-2">{collection.isLoading ? '—' : value ?? '—'}</p></CardContent></Card>)}
          </div>
          <FormSection title="Classes at 100% collection" description={`Collection report for ${collection.data?.scopeTerm || 'the selected term'}.`}>
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              {(collection.data?.classesAt100Percent ?? []).map((name) => <Badge key={name} variant="success">{name}</Badge>)}
              {!collection.isLoading && !(collection.data?.classesAt100Percent ?? []).length ? <p className="type-caption text-muted-foreground">No classes have reached full collection yet.</p> : null}
            </div>
          </FormSection>
          <FormSection title="Collection by class" description="Class totals include learner count, billed amount, collections, balances, and collection rate.">
            {(collection.data?.byClass ?? []).length ? <div className="sm:col-span-2"><DataTable columns={groupColumns} rows={collection.data?.byClass ?? []} getRowId={(row) => row.name} isLoading={collection.isLoading} page={1} pageSize={collection.data?.byClass?.length || 1} total={collection.data?.byClass?.length || 0} onPageChange={() => undefined} mobileCard={(row) => <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-label">{row.name}</p><p className="type-caption text-muted-foreground">{row.totalLearners ?? 0} learners · {formatKes(row.totalCollected)} of {formatKes(row.totalBilled)}</p></div><Badge>{Number(row.collectionRatePercent ?? 0).toFixed(1)}%</Badge></div>} /></div> : <div className="sm:col-span-2"><EmptyState title="No class collection data" description="Collection totals will appear after invoices exist for the selected term." /></div>}
          </FormSection>
          <FormSection title={`Defaulters · ${collection.data?.defaultersCount ?? 0}`} description="Learners with outstanding balances in the selected scope.">
            {(collection.data?.defaulters ?? []).length ? <div className="sm:col-span-2"><DataTable columns={defaulterColumns} rows={collection.data?.defaulters ?? []} getRowId={(row) => row.learnerId} isLoading={collection.isLoading} page={1} pageSize={collection.data?.defaulters?.length || 1} total={collection.data?.defaulters?.length || 0} onPageChange={() => undefined} mobileCard={(row) => <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-label">{row.studentName || 'Learner'} · {row.admissionNumber || 'No admission number'}</p><p className="type-caption text-muted-foreground">{row.campus || 'Campus'} · {row.className || 'Class'}</p></div><p className="type-label shrink-0">{formatKes(row.balance)}</p></div>} /></div> : <div className="sm:col-span-2"><EmptyState title="No defaulters in this scope" description="No learner balances matched the selected filters." /></div>}
          </FormSection>
        </TabsContent>

        <TabsContent value="trends" className="flex flex-col gap-4">
          {trends.isError ? <ErrorState message={toUserMessage(trends.error)} onRetry={() => void trends.refetch()} /> : null}
          <FormSection title="Next-term forecast" description="Forecast uses active learners, applicable fee structures, and historical collection rates.">
            {[
              ['Active learners', trends.data?.nextTermForecast?.activeLearnersCount ?? '—'],
              ['Historical collection rate', `${Number(trends.data?.nextTermForecast?.historicalAverageCollectionRatePercent ?? 0).toFixed(1)}%`],
              ['Projected gross billing', formatKes(trends.data?.nextTermForecast?.projectedGrossBilling)],
              ['Expected collection', formatKes(trends.data?.nextTermForecast?.expectedCollection)],
              ['Projected pending risk', formatKes(trends.data?.nextTermForecast?.projectedPendingRisk)],
            ].map(([label, value]) => <Card key={String(label)}><CardContent className="p-4"><p className="type-caption text-muted-foreground">{label}</p><p className="type-heading mt-2">{trends.isLoading ? '—' : value}</p></CardContent></Card>)}
          </FormSection>
          <FormSection title="Collection trends" description="Historical billed, collected, pending, and collection rates by term.">
            {(trends.data?.termTrends ?? []).length ? <div className="sm:col-span-2"><DataTable columns={trendColumns} rows={trends.data?.termTrends ?? []} getRowId={(row) => row.termId} isLoading={trends.isLoading} page={1} pageSize={trends.data?.termTrends?.length || 1} total={trends.data?.termTrends?.length || 0} onPageChange={() => undefined} mobileCard={(row) => <div><p className="type-label">{row.termLabel}</p><p className="type-caption text-muted-foreground">{formatKes(row.collected)} collected of {formatKes(row.billed)} · {Number(row.collectionRatePercent ?? 0).toFixed(1)}%</p></div>} /></div> : <div className="sm:col-span-2"><EmptyState title="No historical trends" description="Trend data will appear when term invoices exist." /></div>}
          </FormSection>
        </TabsContent>

        <TabsContent value="skills" className="flex flex-col gap-4">
          {extraSkills.isError ? <ErrorState message={toUserMessage(extraSkills.error)} onRetry={() => void extraSkills.refetch()} /> : null}
          <FormSection title={`Extra-skill billing · ${extraSkills.data?.term || 'Selected term'}`} description="Participation, invoices, and collection for catalog activities such as skating, football, and swimming.">
            <p className="type-body">Total extra-skill invoices: {extraSkills.data?.totalExtraSkillInvoices ?? 0}</p>
            {(extraSkills.data?.skills ?? []).length ? <div className="sm:col-span-2"><DataTable columns={skillColumns} rows={extraSkills.data?.skills ?? []} getRowId={(row) => row.skillName} isLoading={extraSkills.isLoading} page={1} pageSize={extraSkills.data?.skills?.length || 1} total={extraSkills.data?.skills?.length || 0} onPageChange={() => undefined} mobileCard={(row) => <div className="flex items-start justify-between gap-3"><div><p className="type-label">{row.skillName}</p><p className="type-caption text-muted-foreground">{row.totalInvoicedLearners ?? 0} learners billed</p></div><p className="type-label">{formatKes(row.totalPending)} pending</p></div>} /></div> : <div className="sm:col-span-2"><EmptyState title="No extra-skill invoices" description="Create extra-skill invoices to see the revenue report." /></div>}
          </FormSection>
        </TabsContent>

        <TabsContent value="history" className="flex flex-col gap-4">
          {learners.isError ? <ErrorState message={toUserMessage(learners.error)} onRetry={() => void learners.refetch()} /> : null}
          <FormSection title="Learner fee history" description="View lifetime balance, payment reliability, and term-by-term fee history.">
            <SelectField label="Learner" value={learnerIdValue} onChange={setLearnerIdValue} options={learnerOptions} allowEmpty={false} placeholder="Select learner" />
            {history.isError ? <div className="sm:col-span-2"><ErrorState message={toUserMessage(history.error)} onRetry={() => void history.refetch()} /></div> : null}
            {historyData ? <>
              <p className="type-heading sm:col-span-2">{historyData.fullName || 'Learner fee history'}</p>
              <p className="type-body">Lifetime billed: <strong>{formatKes(historyData.lifetimeBilled)}</strong></p>
              <p className="type-body">Lifetime paid: <strong>{formatKes(historyData.lifetimePaid)}</strong></p>
              <p className="type-body">Lifetime balance: <strong>{formatKes(historyData.lifetimeBalance)}</strong></p>
              <p className="type-body">Paid: <strong>{Number(historyData.lifetimeCompletionPercent ?? 0).toFixed(1)}%</strong></p>
              <p className="type-body">Terms with pending balance: <strong>{historyData.termsWithPendingBalance ?? 0}</strong></p>
              <p className="type-body">Reliability: <strong>{historyData.paymentReliabilityRating || '—'}</strong></p>
              {(historyData.termHistory ?? []).map((item, index) => <div key={`${item.term || 'term'}-${index}`} className="rounded-lg border border-border p-3"><p className="type-label">{item.term || 'Term'}</p><p className="type-caption text-muted-foreground">Billed {formatKes(item.billed)} · paid {formatKes(item.paid)} · balance {formatKes(item.balance)}</p></div>)}
            </> : !history.isLoading && learnerIdValue ? <p className="type-caption text-muted-foreground">No history was returned for this learner.</p> : null}
          </FormSection>

          <form onSubmit={submitReminders}>
            <FormSection title="Fee reminders" description="Preview matching defaulters first, then explicitly send emails.">
              <TextField label="Class filter (optional)" value={className} onChange={(event) => setClassName(event.target.value)} />
              <TextField label="Minimum balance (KES)" type="number" min="0" step="0.01" value={minBalance} onChange={(event) => setMinBalance(event.target.value)} required />
              {!canWrite ? <Alert variant="info" className="sm:col-span-2"><AlertTitle>Read-only access</AlertTitle><AlertDescription>Sending fee reminders requires finance or campus administrator access.</AlertDescription></Alert> : null}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" variant="outline" isLoading={sendReminders.isPending} loadingLabel="Previewing" disabled={!canWrite}>Preview recipients</Button>
                <Button type="button" onClick={sendActualReminders} isLoading={sendReminders.isPending} loadingLabel="Sending" disabled={!canWrite || !reminderPreview?.dryRun || !reminderPreview.matchedDefaulters}>Send reminders</Button>
              </div>
              {reminderPreview ? <div className="sm:col-span-2"><Alert variant={reminderPreview.dryRun ? 'info' : 'success'}><AlertTitle>{reminderPreview.dryRun ? 'Preview ready' : 'Reminder run complete'}</AlertTitle><AlertDescription>{reminderPreview.dryRun ? `${reminderPreview.matchedDefaulters ?? 0} defaulter(s) match. No emails have been sent.` : `${reminderPreview.emailsSent ?? 0} email(s) sent; ${reminderPreview.skippedNoEmail ?? 0} skipped because no valid parent email was available.`}</AlertDescription></Alert>
                {(reminderPreview.recipients ?? []).map((recipient) => <div key={recipient.learnerId} className="mt-2 flex flex-col gap-1 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"><span className="type-label">{recipient.studentName || `Learner #${recipient.learnerId}`}</span><span className="type-caption text-muted-foreground">{recipient.parentEmail || 'Missing email'} · {formatKes(recipient.balance)}</span></div>)}
              </div> : null}
            </FormSection>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  )
}
