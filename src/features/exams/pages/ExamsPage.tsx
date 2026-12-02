import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { SearchField } from '@/components/data/FilterBar'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { EmptyState, ErrorState, PageHeader } from '@/components/feedback/PageStates'
import { SelectField } from '@/components/forms/SelectField'
import { SwitchField } from '@/components/forms/SwitchField'
import { TextField } from '@/components/forms/TextField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { academicTermLabel } from '@/features/academic/types/academic.types'
import {
  useAcademicTermList,
  useClassList,
  useLearningAreaList,
  useStreamList,
} from '@/features/academic/hooks/useAcademic'
import {
  useExamAnalysis,
  useExamConfig,
  useExamMutations,
  useExamTypeList,
  useGradingScaleList,
  usePathwayDistribution,
} from '@/features/exams/hooks/useExams'
import {
  buildExamMarkPayload,
  configContributesToTotal,
  examClusterAverages,
  examTypeIncludedInFinal,
  gradeForMark,
  markPercent,
  pathwayDistributionRows,
  type ExamRecord,
  type ExamSubjectConfig,
  type ExamType,
  type ExamTypeWritePayload,
  type GradingScale,
  type GradingScaleWritePayload,
} from '@/features/exams/types/exam.types'
import { useLearnerList } from '@/features/learners/hooks/useLearners'
import { useCampuses } from '@/features/lookups/useLookups'
import { BreakdownCard, StatGrid } from '@/features/reports/components/ReportPrimitives'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { displayValue, formatClassLabel, formatDate, formatPersonName } from '@/lib/format'
import { learnerMatchesClass, learnerMatchesClassStream } from '@/lib/learner-class'

const PAGE_SIZE = 10
const TABS = ['marks', 'analysis', 'pathways', 'setup'] as const
type ExamTab = (typeof TABS)[number]

function isTab(value: string | null): value is ExamTab {
  return TABS.some((tab) => tab === value)
}

function percentLabel(row: Pick<ExamRecord, 'marksScored' | 'outOf'>): string {
  const percent = markPercent(row)
  if (percent == null) return '—'
  return `${percent.toFixed(1)}%`
}

function joinRequired(items: string[]): string {
  if (items.length === 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function optionalNumber(raw: string | undefined): number | undefined {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed) return undefined
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : undefined
}

function parseOptionalScore(raw: string | undefined, label: string): string | null {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value)) return `${label} must be a number.`
  if (value < 0) return `${label} cannot be negative.`
  return null
}

function gradingPayload(
  name: string,
  level: string,
  points: string,
  minMark: string,
  maxMark: string,
): GradingScaleWritePayload | null {
  const pointsValue = Number(points)
  const min = Number(minMark)
  const max = Number(maxMark)
  if (!name.trim() || !level.trim() || !Number.isFinite(pointsValue) || !Number.isFinite(min) || !Number.isFinite(max)) {
    return null
  }
  return {
    name: name.trim(),
    descriptiveLevel: level.trim(),
    points: pointsValue,
    minMark: min,
    maxMark: max,
  }
}

export function ExamsPage(): ReactNode {
  useDocumentTitle('Exams')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: ExamTab = isTab(raw) ? raw : 'marks'
  const canWrite = can(user?.role, 'exam:write', user?.permissions)
  const canSetup = can(user?.role, 'exam:setup', user?.permissions)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Exams"
        description="Enter marks, configure exam types and grading, and view pathway, track, and school-tier analysis. Analysis needs a learner and term; pathway distribution needs a class and term, with optional campus and stream filters."
      />
      <Tabs value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="marks">Marks</TabsTrigger>
          <TabsTrigger value="analysis">Learner analysis</TabsTrigger>
          <TabsTrigger value="pathways">Pathways</TabsTrigger>
          <TabsTrigger value="setup">Setup</TabsTrigger>
        </TabsList>
        <TabsContent value="marks">
          <MarksPanel canWrite={canWrite} />
        </TabsContent>
        <TabsContent value="analysis">
          <AnalysisPanel />
        </TabsContent>
        <TabsContent value="pathways">
          <PathwaysPanel />
        </TabsContent>
        <TabsContent value="setup">
          <SetupPanel canWrite={canSetup} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function MarksPanel({ canWrite }: { canWrite: boolean }): ReactNode {
  const campuses = useCampuses()
  const classes = useClassList()
  const streams = useStreamList()
  const types = useExamTypeList()
  const subjects = useLearningAreaList()
  const terms = useAcademicTermList()
  const learners = useLearnerList()
  const scales = useGradingScaleList()
  const { addMarksBatch } = useExamMutations()

  const [campusId, setCampusId] = useState('all')
  const [classId, setClassId] = useState('')
  const [streamId, setStreamId] = useState('')
  const [examTypeId, setExamTypeId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [termId, setTermId] = useState('')
  const [outOf, setOutOf] = useState('100')
  const [query, setQuery] = useState('')
  const [showExtraScores, setShowExtraScores] = useState(false)
  const [scores, setScores] = useState<Record<number, string>>({})
  const [sbaScores, setSbaScores] = useState<Record<number, string>>({})
  const [kjseaScores, setKjseaScores] = useState<Record<number, string>>({})
  const [kpseaScores, setKpseaScores] = useState<Record<number, string>>({})
  const [scoreErrors, setScoreErrors] = useState<Record<number, string>>({})
  const [fieldErrors, setFieldErrors] = useState<{
    classId?: string | undefined
    examTypeId?: string | undefined
    subjectId?: string | undefined
    termId?: string | undefined
    outOf?: string | undefined
  }>({})

  const selectedClass = (classes.data ?? []).find((item) => String(item.id) === classId)
  const streamOptions = (selectedClass?.streams?.length ? selectedClass.streams : streams.data) ?? []
  const selectedStream = streamOptions.find((item) => String(item.id) === streamId)

  const roster = useMemo(() => {
    const all = learners.data ?? []
    if (!selectedClass) return []
    const source = all.filter((learner) => {
      if (campusId !== 'all' && String(learner.campus?.id ?? '') !== campusId) return false
      return selectedStream
        ? learnerMatchesClassStream(learner, selectedClass, selectedStream)
        : learnerMatchesClass(learner, selectedClass)
    })
    const needle = query.trim().toLowerCase()
    return source.filter((learner) => {
      if (!needle) return true
      return [formatPersonName(learner), learner.admissionNumber].join(' ').toLowerCase().includes(needle)
    })
  }, [learners.data, query, selectedClass, selectedStream, campusId])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite) return

    const nextErrors: typeof fieldErrors = {}
    const missing: string[] = []
    if (!classId) {
      nextErrors.classId = 'Select a class.'
      missing.push('class')
    }
    if (!examTypeId) {
      nextErrors.examTypeId =
        (types.data ?? []).length === 0 ? 'Add an exam type under Setup first.' : 'Select an exam type.'
      missing.push('exam type')
    }
    if (!subjectId) {
      nextErrors.subjectId = 'Select a learning area.'
      missing.push('learning area')
    }
    if (!termId) {
      nextErrors.termId = 'Select a term.'
      missing.push('term')
    }
    const max = Number(outOf)
    if (!outOf.trim() || !Number.isFinite(max) || max <= 0) {
      nextErrors.outOf = 'Enter a maximum mark greater than 0.'
      missing.push('out of')
    }
    setFieldErrors(nextErrors)

    if (missing.length > 0) {
      toast.error(`${joinRequired(missing)} ${missing.length === 1 ? 'is' : 'are'} required to save exam records.`)
      return
    }

    if (roster.length === 0) {
      toast.error('Choose a class with learners before entering marks.')
      return
    }

    const schoolClass = Number(classId)
    const examType = Number(examTypeId)
    const subject = Number(subjectId)
    const term = Number(termId)
    const nextScoreErrors: Record<number, string> = {}
    const rows: ReturnType<typeof buildExamMarkPayload>[] = []
    let typedCount = 0

    for (const learner of roster) {
      const rawScore = scores[learner.id]?.trim() ?? ''
      if (!rawScore) continue
      typedCount += 1
      const marksScored = Number(rawScore)
      if (!Number.isFinite(marksScored)) {
        nextScoreErrors[learner.id] = 'Enter a number.'
        continue
      }
      if (marksScored < 0) {
        nextScoreErrors[learner.id] = 'Marks cannot be negative.'
        continue
      }
      if (marksScored > max) {
        nextScoreErrors[learner.id] = `Cannot be more than ${max}.`
        continue
      }

      const extraError =
        parseOptionalScore(sbaScores[learner.id], 'SBA') ??
        parseOptionalScore(kjseaScores[learner.id], 'KJSEA') ??
        parseOptionalScore(kpseaScores[learner.id], 'KPSEA')
      if (extraError) {
        nextScoreErrors[learner.id] = extraError
        continue
      }

      const sbaScore = optionalNumber(sbaScores[learner.id])
      const kjseaScore = optionalNumber(kjseaScores[learner.id])
      const kpseaScore = optionalNumber(kpseaScores[learner.id])
      rows.push(
        buildExamMarkPayload({
          learnerId: learner.id,
          examTypeId: examType,
          subjectId: subject,
          termId: term,
          schoolClassId: schoolClass,
          marksScored,
          outOf: max,
          ...(streamId ? { streamId: Number(streamId) } : {}),
          ...(sbaScore != null ? { sbaScore } : {}),
          ...(kjseaScore != null ? { kjseaScore } : {}),
          ...(kpseaScore != null ? { kpseaScore } : {}),
        }),
      )
    }

    setScoreErrors(nextScoreErrors)

    if (typedCount === 0) {
      toast.error('Enter at least one mark. Blank rows are skipped and nothing is sent until a number is typed.')
      return
    }
    if (Object.keys(nextScoreErrors).length > 0) {
      toast.error('Some marks are not valid numbers between 0 and the out-of total. Fix the highlighted rows.')
      return
    }

    addMarksBatch.mutate(rows)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SelectField
          label="Campus"
          value={campusId}
          onChange={(value) => setCampusId(value || 'all')}
          options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))}
          allowEmpty={false}
          emptyLabel="All campuses"
          emptyMessage="No campuses available."
        />
        <SelectField
          label="Class"
          value={classId}
          onChange={(value) => {
            setClassId(value)
            setStreamId('')
            setFieldErrors((current) => ({ ...current, classId: undefined }))
          }}
          options={(classes.data ?? []).map((item) => ({ value: String(item.id), label: formatClassLabel(item) }))}
          allowEmpty={false}
          placeholder="Select class"
          hint="Required"
          error={fieldErrors.classId}
        />
        <SelectField
          label="Stream"
          value={streamId}
          onChange={setStreamId}
          options={streamOptions.map((item) => ({ value: String(item.id), label: item.name }))}
          emptyLabel="Optional"
        />
        <SelectField
          label="Exam type"
          value={examTypeId}
          onChange={(value) => {
            setExamTypeId(value)
            setFieldErrors((current) => ({ ...current, examTypeId: undefined }))
          }}
          options={(types.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
          allowEmpty={false}
          placeholder="Select type"
          hint="Required"
          error={fieldErrors.examTypeId}
          emptyMessage="Add exam types under Setup first."
        />
        <SelectField
          label="Learning area"
          value={subjectId}
          onChange={(value) => {
            setSubjectId(value)
            setFieldErrors((current) => ({ ...current, subjectId: undefined }))
          }}
          options={(subjects.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
          allowEmpty={false}
          placeholder="Select subject"
          hint="Required"
          error={fieldErrors.subjectId}
        />
        <SelectField
          label="Term"
          value={termId}
          onChange={(value) => {
            setTermId(value)
            setFieldErrors((current) => ({ ...current, termId: undefined }))
          }}
          options={(terms.data ?? []).map((item) => ({ value: String(item.id), label: academicTermLabel(item) }))}
          allowEmpty={false}
          placeholder="Select term"
          hint="Required"
          error={fieldErrors.termId}
        />
        <TextField
          label="Out of"
          type="number"
          min="1"
          step="0.01"
          value={outOf}
          onChange={(event) => {
            setOutOf(event.target.value)
            setFieldErrors((current) => ({ ...current, outOf: undefined }))
          }}
          required
          hint="Required"
          error={fieldErrors.outOf}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField value={query} onChange={setQuery} placeholder="Search learner" />
        {canWrite ? (
          <Button type="submit" isLoading={addMarksBatch.isPending} loadingLabel="Saving">
            Save entered marks
          </Button>
        ) : null}
      </div>
      <SwitchField
        label="SBA, KJSEA, and KPSEA"
        description="Optional extra scores stored on the same exam record. Leave blank to skip."
        checked={showExtraScores}
        onCheckedChange={setShowExtraScores}
      />

      {roster.length === 0 ? (
        <EmptyState
          title="Choose class to enter marks"
          description="Class, exam type, learning area, term, and out-of are required. Type a number in at least one Marks field; blank rows are skipped."
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {roster.map((learner) => {
            const raw = scores[learner.id] ?? ''
            const scored = raw === '' ? null : Number(raw)
            const percent = scored == null || !Number.isFinite(scored) ? null : markPercent({ marksScored: scored, outOf: Number(outOf) || 0 })
            const grade = gradeForMark(percent, scales.data ?? [])
            return (
              <li key={learner.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="type-heading truncate">{formatPersonName(learner)}</p>
                  <p className="type-caption text-muted-foreground">{displayValue(learner.admissionNumber)}</p>
                </div>
                <div className="flex flex-col items-stretch gap-3 sm:items-end">
                  <div className="flex items-end gap-3">
                    <TextField
                      label="Marks"
                      type="number"
                      min="0"
                      step="0.01"
                      value={raw}
                      onChange={(event) => {
                        setScores((current) => ({ ...current, [learner.id]: event.target.value }))
                        setScoreErrors((current) => {
                          const next = { ...current }
                          delete next[learner.id]
                          return next
                        })
                      }}
                      containerClassName="w-36"
                      disabled={!canWrite}
                      error={scoreErrors[learner.id]}
                    />
                    <p className="type-caption w-24 pb-2.5 text-muted-foreground">
                      {percent == null ? '—' : `${percent.toFixed(0)}%`}
                      {grade?.descriptiveLevel ? ` · ${grade.descriptiveLevel}` : ''}
                    </p>
                  </div>
                  {showExtraScores ? (
                    <div className="grid grid-cols-3 gap-2">
                      <TextField
                        label="SBA"
                        type="number"
                        min="0"
                        step="0.01"
                        value={sbaScores[learner.id] ?? ''}
                        onChange={(event) =>
                          setSbaScores((current) => ({ ...current, [learner.id]: event.target.value }))
                        }
                        containerClassName="w-24"
                        disabled={!canWrite}
                      />
                      <TextField
                        label="KJSEA"
                        type="number"
                        min="0"
                        step="0.01"
                        value={kjseaScores[learner.id] ?? ''}
                        onChange={(event) =>
                          setKjseaScores((current) => ({ ...current, [learner.id]: event.target.value }))
                        }
                        containerClassName="w-24"
                        disabled={!canWrite}
                      />
                      <TextField
                        label="KPSEA"
                        type="number"
                        min="0"
                        step="0.01"
                        value={kpseaScores[learner.id] ?? ''}
                        onChange={(event) =>
                          setKpseaScores((current) => ({ ...current, [learner.id]: event.target.value }))
                        }
                        containerClassName="w-24"
                        disabled={!canWrite}
                      />
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </form>
  )
}

function AnalysisPanel(): ReactNode {
  const learners = useLearnerList()
  const terms = useAcademicTermList()
  const scales = useGradingScaleList()
  const [learnerId, setLearnerId] = useState('')
  const [termId, setTermId] = useState('')
  const analysis = useExamAnalysis(learnerId ? Number(learnerId) : null, termId ? Number(termId) : null)
  const results = analysis.data?.results ?? []
  const clusters = examClusterAverages(results)
  const hasExtraScores = results.some(
    (row) => (row.sbaScore ?? 0) > 0 || (row.kjseaScore ?? 0) > 0 || (row.kpseaScore ?? 0) > 0,
  )

  const columns: Array<DataColumn<ExamRecord>> = [
    { id: 'subject', header: 'Learning area', cell: (row) => displayValue(row.subject?.name) },
    { id: 'type', header: 'Exam', hideOnMobile: true, cell: (row) => displayValue(row.examType?.name) },
    {
      id: 'marks',
      header: 'Marks',
      cell: (row) => `${displayValue(row.marksScored)} / ${displayValue(row.outOf)}`,
    },
    {
      id: 'percent',
      header: '%',
      cell: (row) => {
        const grade = gradeForMark(markPercent(row), scales.data ?? [])
        return grade?.descriptiveLevel ? `${percentLabel(row)} · ${grade.descriptiveLevel}` : percentLabel(row)
      },
    },
  ]
  if (hasExtraScores) {
    columns.push(
      { id: 'sba', header: 'SBA', hideOnMobile: true, cell: (row) => displayValue(row.sbaScore) },
      { id: 'kjsea', header: 'KJSEA', hideOnMobile: true, cell: (row) => displayValue(row.kjseaScore) },
      { id: 'kpsea', header: 'KPSEA', hideOnMobile: true, cell: (row) => displayValue(row.kpseaScore) },
    )
  }
  columns.push({
    id: 'date',
    header: 'Recorded',
    hideOnMobile: true,
    cell: (row) => formatDate(row.dateRecorded),
  })

  if (analysis.isError) {
    return <ErrorState message={toUserMessage(analysis.error)} onRetry={() => void analysis.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Learner"
          value={learnerId}
          onChange={setLearnerId}
          options={(learners.data ?? []).map((item) => ({
            value: String(item.id),
            label: `${formatPersonName(item)}${item.admissionNumber ? ` · ${item.admissionNumber}` : ''}`,
          }))}
          allowEmpty={false}
          placeholder="Select learner"
        />
        <SelectField
          label="Term"
          value={termId}
          onChange={setTermId}
          options={(terms.data ?? []).map((item) => ({ value: String(item.id), label: academicTermLabel(item) }))}
          allowEmpty={false}
          placeholder="Select term"
        />
      </div>

      {!learnerId || !termId ? (
        <EmptyState
          title="Select learner and term"
          description="GET /api/exams/report/analysis requires learnerId and termId. It returns pathway, track, school tier, and the exam records for that term."
        />
      ) : analysis.isLoading ? (
        <EmptyState title="Loading analysis" description="Fetching pathway, school tier, and results." />
      ) : !analysis.data || results.length === 0 ? (
        <EmptyState title="No papers for this term" description="Enter marks first, then reopen this analysis." />
      ) : (
        <>
          <StatGrid
            items={[
              { label: 'Pathway', value: analysis.data.pathway || '—', hint: 'Highest subject-cluster average' },
              { label: 'Track', value: analysis.data.track || '—', hint: 'STEM computer subjects map to Applied Sciences' },
              { label: 'School tier', value: analysis.data.schoolTier || '—', hint: 'C1–C4 placement from normalised subject points' },
              { label: 'Papers', value: results.length.toLocaleString(), hint: 'Exam records in this term' },
            ]}
          />
          <StatGrid items={clusters.map((item) => ({ ...item, hint: 'Average % from matching learning-area names' }))} />
          <DataTable
            columns={columns}
            rows={results}
            getRowId={(row) => row.id}
            page={1}
            pageSize={Math.max(results.length, 1)}
            total={results.length}
            onPageChange={() => undefined}
            mobileCard={(row) => (
              <div>
                <p className="type-heading">{displayValue(row.subject?.name)}</p>
                <p className="type-caption text-muted-foreground">
                  {percentLabel(row)} · {displayValue(row.examType?.name)}
                </p>
              </div>
            )}
          />
        </>
      )}
    </div>
  )
}

function PathwaysPanel(): ReactNode {
  const campuses = useCampuses()
  const classes = useClassList()
  const streams = useStreamList()
  const terms = useAcademicTermList()
  const [campusId, setCampusId] = useState('all')
  const [classId, setClassId] = useState('')
  const [streamId, setStreamId] = useState('all')
  const [termId, setTermId] = useState('')
  const selectedClass = (classes.data ?? []).find((item) => String(item.id) === classId)
  const streamOptions = (selectedClass?.streams?.length ? selectedClass.streams : streams.data) ?? []
  const distribution = usePathwayDistribution(
    classId ? Number(classId) : null,
    termId ? Number(termId) : null,
    campusId !== 'all' ? Number(campusId) : null,
    streamId !== 'all' ? Number(streamId) : null,
  )
  const entries = pathwayDistributionRows(distribution.data)

  if (distribution.isError) {
    return <ErrorState message={toUserMessage(distribution.error)} onRetry={() => void distribution.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SelectField
          label="Campus"
          value={campusId}
          onChange={setCampusId}
          options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))}
          allowEmpty={false}
          emptyLabel="All campuses"
          emptyMessage="No campuses available."
        />
        <SelectField
          label="Class"
          value={classId}
          onChange={(value) => { setClassId(value); setStreamId('all') }}
          options={(classes.data ?? []).map((item) => ({ value: String(item.id), label: formatClassLabel(item) }))}
          allowEmpty={false}
          placeholder="Select class"
        />
        <SelectField
          label="Stream"
          value={streamId}
          onChange={setStreamId}
          options={streamOptions.map((stream) => ({ value: String(stream.id), label: stream.name }))}
          allowEmpty={false}
          emptyLabel="All streams"
          emptyMessage="No streams available for this class."
        />
        <SelectField
          label="Term"
          value={termId}
          onChange={setTermId}
          options={(terms.data ?? []).map((item) => ({ value: String(item.id), label: academicTermLabel(item) }))}
          allowEmpty={false}
          placeholder="Select term"
        />
      </div>
      {!classId || !termId ? (
        <EmptyState
          title="Select class and term"
          description="GET /api/exams/report/pathway-distribution requires classId and termId. Campus and stream are optional filters. Counts are STEM, Arts, and Social Sciences."
        />
      ) : (
        <BreakdownCard
          title="Pathway distribution"
          rows={entries}
          empty="The endpoint returned no pathway counts for this class and term."
          loading={distribution.isLoading}
        />
      )}
    </div>
  )
}

function SetupPanel({ canWrite }: { canWrite: boolean }): ReactNode {
  const [params, setParams] = useSearchParams()
  const lookup = params.get('lookup') === 'grading' ? 'grading' : params.get('lookup') === 'config' ? 'config' : 'types'

  return (
    <Tabs value={lookup} onValueChange={(value) => setParams({ tab: 'setup', lookup: value }, { replace: true })}>
      <TabsList>
        <TabsTrigger value="types">Exam types</TabsTrigger>
        <TabsTrigger value="grading">Grading</TabsTrigger>
        <TabsTrigger value="config">Subject config</TabsTrigger>
      </TabsList>
      <TabsContent value="types">
        <ExamTypesManager canWrite={canWrite} />
      </TabsContent>
      <TabsContent value="grading">
        <GradingManager canWrite={canWrite} />
      </TabsContent>
      <TabsContent value="config">
        <ConfigManager canWrite={canWrite} />
      </TabsContent>
    </Tabs>
  )
}

function ExamTypesManager({ canWrite }: { canWrite: boolean }): ReactNode {
  const list = useExamTypeList()
  const { createType, updateType, deleteType } = useExamMutations()
  const [name, setName] = useState('')
  const [included, setIncluded] = useState(true)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<ExamType | null>(null)
  const [editName, setEditName] = useState('')
  const [editIncluded, setEditIncluded] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ExamType | null>(null)

  const rows = list.data ?? []
  const paged = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const payload = (typeName: string, includedInFinal: boolean): ExamTypeWritePayload => ({
    name: typeName,
    includedInFinal,
    isIncludedInFinal: includedInFinal,
  })

  const columns: Array<DataColumn<ExamType>> = [
    { id: 'name', header: 'Name', cell: (row) => row.name },
    {
      id: 'final',
      header: 'In final',
      cell: (row) => (
        <Badge variant={examTypeIncludedInFinal(row) ? 'success' : 'neutral'}>
          {examTypeIncludedInFinal(row) ? 'Included' : 'Not included'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: '',
      className: 'w-24 text-right',
      cell: (row) =>
        canWrite ? (
          <span className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${row.name}`}
              onClick={() => {
                setEditing(row)
                setEditName(row.name)
                setEditIncluded(examTypeIncludedInFinal(row))
              }}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${row.name}`} onClick={() => setPendingDelete(row)}>
              <Trash2 aria-hidden="true" />
            </Button>
          </span>
        ) : null,
    },
  ]

  if (list.isError) {
    return <ErrorState message={toUserMessage(list.error)} onRetry={() => void list.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      {canWrite ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const trimmed = name.trim()
            if (!trimmed) return
            createType.mutate(payload(trimmed, included), { onSuccess: () => setName('') })
          }}
          className="flex flex-col gap-3 lg:flex-row lg:items-end"
        >
          <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} containerClassName="flex-1" required />
          <SwitchField label="Count in final" checked={included} onCheckedChange={setIncluded} />
          <Button type="submit" isLoading={createType.isPending} loadingLabel="Adding">
            <Plus aria-hidden="true" />
            Add type
          </Button>
        </form>
      ) : null}

      {rows.length === 0 && !list.isLoading ? (
        <EmptyState title="No exam types" description="Add Mid Term, End Term, or other types before entering marks." />
      ) : (
        <DataTable
          columns={columns}
          rows={paged}
          getRowId={(row) => row.id}
          isLoading={list.isLoading}
          page={page}
          pageSize={PAGE_SIZE}
          total={rows.length}
          onPageChange={setPage}
          mobileCard={(row) => (
            <div className="flex items-center justify-between gap-3">
              <p className="type-heading">{row.name}</p>
              <Badge variant={examTypeIncludedInFinal(row) ? 'success' : 'neutral'}>
                {examTypeIncludedInFinal(row) ? 'Included' : 'Not included'}
              </Badge>
            </div>
          )}
        />
      )}

      <Dialog open={editing !== null} onOpenChange={(next) => { if (!next) setEditing(null) }}>
        <DialogContent>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!editing) return
              const trimmed = editName.trim()
              if (!trimmed) return
              updateType.mutate({ id: editing.id, body: payload(trimmed, editIncluded) }, { onSuccess: () => setEditing(null) })
            }}
          >
            <DialogHeader>
              <DialogTitle>Edit exam type</DialogTitle>
              <DialogDescription>PUT /api/exams/types/{'{id}'} updates name and includedInFinal.</DialogDescription>
            </DialogHeader>
            <div className="mt-4 flex flex-col gap-3">
              <TextField label="Name" value={editName} onChange={(event) => setEditName(event.target.value)} required />
              <SwitchField label="Count in final" checked={editIncluded} onCheckedChange={setEditIncluded} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateType.isPending} loadingLabel="Saving">
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(next) => { if (!next) setPendingDelete(null) }}
        title="Delete exam type?"
        description={pendingDelete ? `This will remove ${pendingDelete.name}.` : ''}
        confirmLabel="Delete"
        loadingLabel="Deleting"
        isConfirming={deleteType.isPending}
        onConfirm={() => {
          if (!pendingDelete) return
          deleteType.mutate(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </div>
  )
}

function GradingManager({ canWrite }: { canWrite: boolean }): ReactNode {
  const list = useGradingScaleList()
  const { createGrading, updateGrading, deleteGrading } = useExamMutations()
  const [name, setName] = useState('')
  const [level, setLevel] = useState('')
  const [points, setPoints] = useState('')
  const [minMark, setMinMark] = useState('')
  const [maxMark, setMaxMark] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<GradingScale | null>(null)
  const [editName, setEditName] = useState('')
  const [editLevel, setEditLevel] = useState('')
  const [editPoints, setEditPoints] = useState('')
  const [editMinMark, setEditMinMark] = useState('')
  const [editMaxMark, setEditMaxMark] = useState('')
  const [pendingDelete, setPendingDelete] = useState<GradingScale | null>(null)

  const rows = list.data ?? []
  const paged = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const openEdit = (row: GradingScale) => {
    setEditing(row)
    setEditName(row.name ?? '')
    setEditLevel(row.descriptiveLevel ?? '')
    setEditPoints(row.points == null ? '' : String(row.points))
    setEditMinMark(row.minMark == null ? '' : String(row.minMark))
    setEditMaxMark(row.maxMark == null ? '' : String(row.maxMark))
  }

  const columns: Array<DataColumn<GradingScale>> = [
    { id: 'name', header: 'Scale', cell: (row) => displayValue(row.name) },
    { id: 'level', header: 'Level', cell: (row) => displayValue(row.descriptiveLevel) },
    { id: 'points', header: 'Points', hideOnMobile: true, cell: (row) => displayValue(row.points) },
    {
      id: 'range',
      header: 'Range',
      cell: (row) => `${displayValue(row.minMark)}–${displayValue(row.maxMark)}`,
    },
    {
      id: 'actions',
      header: '',
      className: 'w-24 text-right',
      cell: (row) =>
        canWrite ? (
          <span className="flex justify-end gap-1">
            <Button variant="ghost" size="icon" aria-label={`Edit ${row.descriptiveLevel ?? row.name ?? 'band'}`} onClick={() => openEdit(row)}>
              <Pencil aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${row.descriptiveLevel ?? row.name ?? 'band'}`} onClick={() => setPendingDelete(row)}>
              <Trash2 aria-hidden="true" />
            </Button>
          </span>
        ) : null,
    },
  ]

  if (list.isError) {
    return <ErrorState message={toUserMessage(list.error)} onRetry={() => void list.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      {canWrite ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const body = gradingPayload(name, level, points, minMark, maxMark)
            if (!body) return
            createGrading.mutate(body, {
              onSuccess: () => {
                setName('')
                setLevel('')
                setPoints('')
                setMinMark('')
                setMaxMark('')
              },
            })
          }}
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6 xl:items-end"
        >
          <TextField label="Scale name" value={name} onChange={(event) => setName(event.target.value)} required />
          <TextField label="Level" value={level} onChange={(event) => setLevel(event.target.value)} placeholder="EE1" required />
          <TextField label="Points" type="number" value={points} onChange={(event) => setPoints(event.target.value)} required />
          <TextField label="Min mark" type="number" step="0.01" value={minMark} onChange={(event) => setMinMark(event.target.value)} required />
          <TextField label="Max mark" type="number" step="0.01" value={maxMark} onChange={(event) => setMaxMark(event.target.value)} required />
          <Button type="submit" isLoading={createGrading.isPending} loadingLabel="Saving">
            Add band
          </Button>
        </form>
      ) : null}

      {rows.length === 0 && !list.isLoading ? (
        <EmptyState title="No grading bands" description="Add CBC or 8-4-4 ranges so mark entry can show a descriptive level." />
      ) : (
        <DataTable
          columns={columns}
          rows={paged}
          getRowId={(row) => row.id}
          isLoading={list.isLoading}
          page={page}
          pageSize={PAGE_SIZE}
          total={rows.length}
          onPageChange={setPage}
          mobileCard={(row) => (
            <div>
              <p className="type-heading">{displayValue(row.descriptiveLevel)}</p>
              <p className="type-caption text-muted-foreground">
                {displayValue(row.minMark)}–{displayValue(row.maxMark)} · {displayValue(row.name)}
              </p>
            </div>
          )}
        />
      )}

      <Dialog open={editing !== null} onOpenChange={(next) => { if (!next) setEditing(null) }}>
        <DialogContent>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!editing) return
              const body = gradingPayload(editName, editLevel, editPoints, editMinMark, editMaxMark)
              if (!body) return
              updateGrading.mutate({ id: editing.id, body }, { onSuccess: () => setEditing(null) })
            }}
          >
            <DialogHeader>
              <DialogTitle>Edit grading band</DialogTitle>
              <DialogDescription>PUT /api/exams/grading/{'{id}'} updates name, level, points, and mark range.</DialogDescription>
            </DialogHeader>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <TextField label="Scale name" value={editName} onChange={(event) => setEditName(event.target.value)} required />
              <TextField label="Level" value={editLevel} onChange={(event) => setEditLevel(event.target.value)} required />
              <TextField label="Points" type="number" value={editPoints} onChange={(event) => setEditPoints(event.target.value)} required />
              <TextField label="Min mark" type="number" step="0.01" value={editMinMark} onChange={(event) => setEditMinMark(event.target.value)} required />
              <TextField label="Max mark" type="number" step="0.01" value={editMaxMark} onChange={(event) => setEditMaxMark(event.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateGrading.isPending} loadingLabel="Saving">
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(next) => { if (!next) setPendingDelete(null) }}
        title="Delete grading band?"
        description={
          pendingDelete
            ? `This will remove ${pendingDelete.descriptiveLevel ?? pendingDelete.name ?? 'this band'}.`
            : ''
        }
        confirmLabel="Delete"
        loadingLabel="Deleting"
        isConfirming={deleteGrading.isPending}
        onConfirm={() => {
          if (!pendingDelete) return
          deleteGrading.mutate(pendingDelete.id)
          setPendingDelete(null)
        }}
      />
    </div>
  )
}

function ConfigManager({ canWrite }: { canWrite: boolean }): ReactNode {
  const classes = useClassList()
  const subjects = useLearningAreaList()
  const [classId, setClassId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [totalMarks, setTotalMarks] = useState('100')
  const [contributes, setContributes] = useState(true)
  const config = useExamConfig(classId ? Number(classId) : null)
  const { saveConfig } = useExamMutations()
  const rows = config.data ?? []

  const columns: Array<DataColumn<ExamSubjectConfig>> = [
    { id: 'subject', header: 'Learning area', cell: (row) => displayValue(row.subject?.name) },
    { id: 'total', header: 'Total marks', cell: (row) => displayValue(row.totalMarks) },
    {
      id: 'counts',
      header: 'In total',
      cell: (row) => (
        <Badge variant={configContributesToTotal(row) ? 'success' : 'neutral'}>
          {configContributesToTotal(row) ? 'Counts' : 'Excluded'}
        </Badge>
      ),
    },
  ]

  if (config.isError) {
    return <ErrorState message={toUserMessage(config.error)} onRetry={() => void config.refetch()} />
  }

  return (
    <div className="flex flex-col gap-4">
      <SelectField
        label="Class"
        value={classId}
        onChange={setClassId}
        options={(classes.data ?? []).map((item) => ({ value: String(item.id), label: formatClassLabel(item) }))}
        allowEmpty={false}
        placeholder="Select class"
      />
      {canWrite && classId ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const subject = Number(subjectId)
            const total = Number(totalMarks)
            if (!subject || !Number.isFinite(total)) return
            saveConfig.mutate({
              schoolClass: { id: Number(classId) },
              subject: { id: subject },
              totalMarks: total,
              contributesToTotal: contributes,
              isContributesToTotal: contributes,
            })
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        >
          <SelectField
            label="Learning area"
            value={subjectId}
            onChange={setSubjectId}
            options={(subjects.data ?? []).map((item) => ({ value: String(item.id), label: item.name }))}
            allowEmpty={false}
            placeholder="Select subject"
          />
          <TextField label="Total marks" type="number" step="0.01" value={totalMarks} onChange={(event) => setTotalMarks(event.target.value)} required />
          <SwitchField label="Counts toward total" checked={contributes} onCheckedChange={setContributes} />
          <Button type="submit" isLoading={saveConfig.isPending} loadingLabel="Saving">
            Save config
          </Button>
        </form>
      ) : null}

      {!classId ? (
        <EmptyState title="Select a class" description="GET /api/exams/config/{classId} lists subject totals for that class." />
      ) : rows.length === 0 && !config.isLoading ? (
        <EmptyState title="No subject config" description="Add each learning area that should appear on the report card." />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(row) => row.id}
          isLoading={config.isLoading}
          page={1}
          pageSize={Math.max(rows.length, 1)}
          total={rows.length}
          onPageChange={() => undefined}
          mobileCard={(row) => (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="type-heading">{displayValue(row.subject?.name)}</p>
                <p className="type-caption text-muted-foreground">Out of {displayValue(row.totalMarks)}</p>
              </div>
              <Badge variant={configContributesToTotal(row) ? 'success' : 'neutral'}>
                {configContributesToTotal(row) ? 'Counts' : 'Excluded'}
              </Badge>
            </div>
          )}
        />
      )}
    </div>
  )
}
