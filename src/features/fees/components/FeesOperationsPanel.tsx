import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { toUserMessage } from '@/api/errors'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type DataColumn } from '@/components/data/DataTable'
import { EmptyState, ErrorState } from '@/components/feedback/PageStates'
import { FormSection } from '@/components/forms/FormSection'
import { SelectField } from '@/components/forms/SelectField'
import { TextareaField } from '@/components/forms/TextareaField'
import { TextField } from '@/components/forms/TextField'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { academicTermLabel, calendarIsCurrent } from '@/features/academic/types/academic.types'
import { useAcademicTermList } from '@/features/academic/hooks/useAcademic'
import { useCampuses, useSchoolClasses } from '@/features/lookups/useLookups'
import { useLearnerList } from '@/features/learners/hooks/useLearners'
import { useFeeOperationMutations, useFeeCatalog, useFeeReceipts, useFeeSetupStatus, useFeeStructures, useCampusBankAccounts, useLearnerInvoices } from '@/features/fees/hooks/useFeeOperations'
import { FeeReportsPanel } from '@/features/fees/components/FeeReportsPanel'
import {
  FEE_STRUCTURE_SCOPES,
  RECEIPT_ALLOCATION_TYPES,
  RECEIPT_PAYMENT_METHODS,
  type AllocateReceiptPayload,
  type CampusBankPayload,
  type FeeAllocationLine,
  type FeeCatalogPayload,
  type FeePaymentReceipt,
  type FeeStructurePayload,
  type ReceiptPaymentMethod,
} from '@/features/fees/types/fee.types'
import { formatKes, formatPersonName, todayIso } from '@/lib/format'

const CATALOG_CATEGORIES = ['EXTRA_SKILL', 'TRANSPORT', 'BOARDING', 'OTHER']

export function FeesOperationsPanel(): ReactNode {
  const { user } = useAuth()
  const canWrite = can(user?.role, 'fees:write', user?.permissions)
  const terms = useAcademicTermList()
  const currentTerm = (terms.data ?? []).find(calendarIsCurrent)
  const [termValue, setTermValue] = useState('')
  const termId = Number(termValue) || currentTerm?.id

  return (
    <div className="flex flex-col gap-5">
      {!canWrite ? <Alert variant="info"><AlertTitle>Read-only access</AlertTitle><AlertDescription>Fee setup, invoice generation, and receipt allocation require finance or campus administrator access.</AlertDescription></Alert> : null}
      <Tabs defaultValue="setup">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="setup">Fee setup & bank accounts</TabsTrigger>
          <TabsTrigger value="invoices">Invoicing</TabsTrigger>
          <TabsTrigger value="receipts">Receipts & allocation</TabsTrigger>
          <TabsTrigger value="reports">Reports & reminders</TabsTrigger>
        </TabsList>
        <TabsContent value="setup"><FeeSetupPanel termId={termId} termValue={termValue || (currentTerm ? String(currentTerm.id) : '')} setTermValue={setTermValue} canWrite={canWrite} /></TabsContent>
        <TabsContent value="invoices"><FeeInvoicePanel termId={termId} termValue={termValue || (currentTerm ? String(currentTerm.id) : '')} setTermValue={setTermValue} canWrite={canWrite} /></TabsContent>
        <TabsContent value="receipts"><ReceiptsPanel termId={termId} canWrite={canWrite} /></TabsContent>
        <TabsContent value="reports"><FeeReportsPanel /></TabsContent>
      </Tabs>
    </div>
  )
}

function FeeSetupPanel({
  termId,
  termValue,
  setTermValue,
  canWrite,
}: {
  termId: number | undefined
  termValue: string
  setTermValue: (value: string) => void
  canWrite: boolean
}): ReactNode {
  const terms = useAcademicTermList()
  const campuses = useCampuses()
  const classes = useSchoolClasses()
  const structures = useFeeStructures(termId)
  const setupStatus = useFeeSetupStatus(termId)
  const feeMutations = useFeeOperationMutations()
  const [scopeType, setScopeType] = useState<(typeof FEE_STRUCTURE_SCOPES)[number]>('CAMPUS_CLASS')
  const [campusId, setCampusId] = useState('')
  const [schoolClassId, setSchoolClassId] = useState('')
  const [section, setSection] = useState('')
  const [tuitionFee, setTuitionFee] = useState('')
  const [transportFee, setTransportFee] = useState('')
  const [boardingFee, setBoardingFee] = useState('')
  const [otherFees, setOtherFees] = useState('')
  const [notes, setNotes] = useState('')
  const scopeNeedsCampus = ['CAMPUS', 'CAMPUS_SECTION', 'CAMPUS_CLASS'].includes(scopeType)
  const scopeNeedsSection = ['SECTION', 'CAMPUS_SECTION'].includes(scopeType)
  const scopeNeedsClass = ['CLASS', 'CAMPUS_CLASS'].includes(scopeType)

  const submitStructure = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !termId) {
      toast.error('Select a term before saving a fee structure.')
      return
    }
    if ((scopeNeedsCampus && !Number(campusId)) || (scopeNeedsClass && !Number(schoolClassId)) || (scopeNeedsSection && !section.trim())) {
      toast.error('Complete the campus, class, or section required by the selected scope.')
      return
    }
    const body: FeeStructurePayload = {
      termId,
      scopeType,
      tuitionFee: Number(tuitionFee) || 0,
      transportFee: Number(transportFee) || 0,
      boardingFee: Number(boardingFee) || 0,
      otherFees: Number(otherFees) || 0,
      ...(scopeNeedsCampus ? { campusId: Number(campusId) } : {}),
      ...(scopeNeedsClass ? { schoolClassId: Number(schoolClassId) } : {}),
      ...(scopeNeedsSection ? { section: section.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }
    feeMutations.saveStructure.mutate(body, {
      onSuccess: () => {
        setTuitionFee('')
        setTransportFee('')
        setBoardingFee('')
        setOtherFees('')
        setNotes('')
      },
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <FormSection title="Fee setup status" description="Checks whether each campus/class combination has an applicable fee structure for this term.">
        <SelectField label="Academic term" value={termValue} onChange={setTermValue} options={(terms.data ?? []).map((term) => ({ value: String(term.id), label: academicTermLabel(term) }))} allowEmpty={false} placeholder="Select term" />
        {setupStatus.isError ? <div className="sm:col-span-2"><ErrorState message={toUserMessage(setupStatus.error)} onRetry={() => void setupStatus.refetch()} /></div> : null}
        {setupStatus.data ? (
          <div className="sm:col-span-2">
            {!setupStatus.data.fullyConfigured ? (
              <Alert variant="warning">
                <AlertTitle>Fee setup is incomplete · {setupStatus.data.missingCount ?? 0} campus/class combinations missing</AlertTitle>
                <AlertDescription>
                  {setupStatus.data.missingCombinations?.slice(0, 12).map((item) => `${item.campus || 'Campus'} / ${item.section || 'General'} / ${item.className || 'Class'}`).join(' · ') || setupStatus.data.message || 'No fee structures configured for the selected term.'}
                  {(setupStatus.data.missingCombinations?.length ?? 0) > 12 ? ' · Additional missing combinations are available in the setup response.' : ''}
                </AlertDescription>
              </Alert>
            ) : <Alert variant="success"><AlertTitle>Fee setup complete</AlertTitle><AlertDescription>{setupStatus.data.structuresCount ?? 0} fee structures are configured for {setupStatus.data.term || 'this term'}.</AlertDescription></Alert>}
          </div>
        ) : null}
      </FormSection>

      <Tabs defaultValue="structures">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="structures">Structures</TabsTrigger>
          <TabsTrigger value="banks">Campus bank accounts</TabsTrigger>
          <TabsTrigger value="catalog">Extra-skill catalog</TabsTrigger>
        </TabsList>
        <TabsContent value="structures">
          <form onSubmit={submitStructure}>
            <FormSection title="Add fee structure" description="Create the appropriate scope: whole school, campus, section, campus-section, class, or campus-class.">
              <SelectField label="Scope" value={scopeType} onChange={(value) => setScopeType(value as (typeof FEE_STRUCTURE_SCOPES)[number])} options={FEE_STRUCTURE_SCOPES.map((scope) => ({ value: scope, label: scope.replaceAll('_', ' ') }))} allowEmpty={false} />
              {scopeNeedsCampus ? <SelectField label="Campus" value={campusId} onChange={setCampusId} options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))} allowEmpty={false} placeholder="Select campus" /> : null}
              {scopeNeedsSection ? <TextField label="Section" value={section} onChange={(event) => setSection(event.target.value)} required /> : null}
              {scopeNeedsClass ? <SelectField label="Class" value={schoolClassId} onChange={setSchoolClassId} options={(classes.data ?? []).map((item) => ({ value: String(item.id), label: [item.section, item.className].filter(Boolean).join(' · ') || `Class #${item.id}` }))} allowEmpty={false} placeholder="Select class" /> : null}
              <TextField label="Tuition (KES)" type="number" min="0" step="0.01" value={tuitionFee} onChange={(event) => setTuitionFee(event.target.value)} />
              <TextField label="Transport (KES)" type="number" min="0" step="0.01" value={transportFee} onChange={(event) => setTransportFee(event.target.value)} />
              <TextField label="Boarding (KES)" type="number" min="0" step="0.01" value={boardingFee} onChange={(event) => setBoardingFee(event.target.value)} />
              <TextField label="Other fees (KES)" type="number" min="0" step="0.01" value={otherFees} onChange={(event) => setOtherFees(event.target.value)} />
              <TextareaField label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} containerClassName="sm:col-span-2" rows={2} />
              <div className="sm:col-span-2"><Button type="submit" isLoading={feeMutations.saveStructure.isPending} loadingLabel="Saving" disabled={!canWrite || !termId}>Save fee structure</Button></div>
            </FormSection>
          </form>
          {structures.isError ? <ErrorState message={toUserMessage(structures.error)} onRetry={() => void structures.refetch()} /> : null}
          <div className="mt-4 flex flex-col gap-3">
            {(structures.data ?? []).map((item) => (
              <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="type-label">{item.scopeType?.replaceAll('_', ' ') || 'Fee structure'} · {item.campus?.name || 'Whole school'}{item.schoolClass?.className ? ` · ${item.schoolClass.className}` : ''}{item.section ? ` · ${item.section}` : ''}</p>
                  <p className="type-caption text-muted-foreground">Tuition {formatKes(item.tuitionFee)} · Transport {formatKes(item.transportFee)} · Boarding {formatKes(item.boardingFee)} · Other {formatKes(item.otherFees)}</p>
                </div>
                {canWrite ? <Button variant="outline" size="sm" onClick={() => feeMutations.deleteStructure.mutate(item.id)} isLoading={feeMutations.deleteStructure.isPending}>Delete</Button> : null}
              </div>
            ))}
            {!structures.isLoading && (structures.data ?? []).length === 0 ? <EmptyState title="No fee structures for this term" description="Add one or more scope-based structures above." /> : null}
          </div>
        </TabsContent>
        <TabsContent value="banks"><CampusBanksPanel canWrite={canWrite} campuses={campuses.data ?? []} /></TabsContent>
        <TabsContent value="catalog"><FeeCatalogPanel canWrite={canWrite} /></TabsContent>
      </Tabs>
    </div>
  )
}

function CampusBanksPanel({ canWrite, campuses }: { canWrite: boolean; campuses: Array<{ id: number; name: string }> }): ReactNode {
  const [campusValue, setCampusValue] = useState('')
  const campusId = Number(campusValue) || undefined
  const accounts = useCampusBankAccounts(campusId)
  const { saveCampusBank } = useFeeOperationMutations()
  const [bankName, setBankName] = useState('')
  const [branch, setBranch] = useState('')
  const [accountName, setAccountName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [paybillNumber, setPaybillNumber] = useState('')
  const [instructions, setInstructions] = useState('')
  const [primary, setPrimary] = useState(true)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      toast.error('Bank name, account name, and account number are required.')
      return
    }
    const body: CampusBankPayload = {
      bankName: bankName.trim(),
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      primaryAccount: primary,
      ...(campusId ? { campusId } : {}),
      ...(branch.trim() ? { branch: branch.trim() } : {}),
      ...(paybillNumber.trim() ? { paybillNumber: paybillNumber.trim() } : {}),
      ...(instructions.trim() ? { accountInstructions: instructions.trim() } : {}),
    }
    saveCampusBank.mutate(body, { onSuccess: () => {
      setBankName('')
      setBranch('')
      setAccountName('')
      setAccountNumber('')
      setPaybillNumber('')
      setInstructions('')
    } })
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit}>
        <FormSection title="Add campus bank account" description="The controller supports listing and adding accounts; account numbers are masked in this list.">
          <SelectField label="Campus" value={campusValue} onChange={setCampusValue} options={campuses.map((campus) => ({ value: String(campus.id), label: campus.name }))} emptyLabel="Group / HQ account" />
          <TextField label="Bank" value={bankName} onChange={(event) => setBankName(event.target.value)} required />
          <TextField label="Branch" value={branch} onChange={(event) => setBranch(event.target.value)} />
          <TextField label="Account name" value={accountName} onChange={(event) => setAccountName(event.target.value)} required />
          <TextField label="Account number" value={accountNumber} onChange={(event) => setAccountNumber(event.target.value)} required />
          <TextField label="M-Pesa paybill" value={paybillNumber} onChange={(event) => setPaybillNumber(event.target.value)} />
          <TextareaField label="Payment instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={2} />
          <label className="type-body flex items-center gap-2"><input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} /> Primary account</label>
          <div className="sm:col-span-2"><Button type="submit" isLoading={saveCampusBank.isPending} loadingLabel="Saving" disabled={!canWrite}>Add bank account</Button></div>
        </FormSection>
      </form>
      {accounts.isError ? <ErrorState message={toUserMessage(accounts.error)} onRetry={() => void accounts.refetch()} /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(accounts.data ?? []).map((account) => (
          <div key={account.id} className="rounded-xl border border-border p-4">
            <div className="flex items-start justify-between gap-3"><p className="type-label">{account.bankName} {account.branch ? `· ${account.branch}` : ''}</p>{account.primaryAccount ? <Badge variant="success">Primary</Badge> : null}</div>
            <p className="type-body mt-2">{account.accountName} · ••••{account.accountNumber.slice(-4)}</p>
            <p className="type-caption text-muted-foreground">{account.campus?.name || 'Group / HQ'}{account.paybillNumber ? ` · Paybill ${account.paybillNumber}` : ''}</p>
            {account.accountInstructions ? <p className="type-caption mt-2">{account.accountInstructions}</p> : null}
          </div>
        ))}
        {!accounts.isLoading && (accounts.data ?? []).length === 0 ? <EmptyState title="No bank accounts found" description="Add a bank account for this campus or select the group-level view." /> : null}
      </div>
    </div>
  )
}

function FeeCatalogPanel({ canWrite }: { canWrite: boolean }): ReactNode {
  const catalog = useFeeCatalog()
  const { saveCatalogItem } = useFeeOperationMutations()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('EXTRA_SKILL')
  const [defaultAmount, setDefaultAmount] = useState('')
  const [description, setDescription] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const amount = Number(defaultAmount)
    if (!canWrite || !code.trim() || !name.trim() || !Number.isFinite(amount) || amount < 0) {
      toast.error('Enter a unique code, name, and valid default amount.')
      return
    }
    const body: FeeCatalogPayload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      category,
      defaultAmount: amount,
      active: true,
      ...(description.trim() ? { description: description.trim() } : {}),
    }
    saveCatalogItem.mutate(body, { onSuccess: () => {
      setCode('')
      setName('')
      setDefaultAmount('')
      setDescription('')
    } })
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit}>
        <FormSection title="Add extra-skill item" description="Examples include skating, football, swimming, chess, or music. The backend exposes catalog listing and creation.">
          <TextField label="Code" value={code} onChange={(event) => setCode(event.target.value)} required placeholder="FOOTBALL" />
          <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required />
          <SelectField label="Category" value={category} onChange={setCategory} options={CATALOG_CATEGORIES.map((item) => ({ value: item, label: item.replaceAll('_', ' ') }))} allowEmpty={false} />
          <TextField label="Default amount (KES)" type="number" min="0" step="0.01" value={defaultAmount} onChange={(event) => setDefaultAmount(event.target.value)} required />
          <TextareaField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} rows={2} />
          <div className="sm:col-span-2"><Button type="submit" isLoading={saveCatalogItem.isPending} loadingLabel="Saving" disabled={!canWrite}>Add catalog item</Button></div>
        </FormSection>
      </form>
      {catalog.isError ? <ErrorState message={toUserMessage(catalog.error)} onRetry={() => void catalog.refetch()} /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        {(catalog.data ?? []).map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div className="min-w-0"><p className="type-label">{item.name}</p><p className="type-caption text-muted-foreground">{item.code} · {item.category || 'EXTRA_SKILL'}</p></div>
            <p className="type-label shrink-0">{formatKes(item.defaultAmount)}</p>
          </div>
        ))}
        {!catalog.isLoading && (catalog.data ?? []).length === 0 ? <EmptyState title="No catalog items" description="Add an activity to use it when invoicing learners." /> : null}
      </div>
    </div>
  )
}

function FeeInvoicePanel({
  termId,
  termValue,
  setTermValue,
  canWrite,
}: {
  termId: number | undefined
  termValue: string
  setTermValue: (value: string) => void
  canWrite: boolean
}): ReactNode {
  const terms = useAcademicTermList()
  const campuses = useCampuses()
  const learners = useLearnerList()
  const catalog = useFeeCatalog()
  const { generateTermInvoices, createExtraSkillInvoice } = useFeeOperationMutations()
  const [campusId, setCampusId] = useState('')
  const [learnerId, setLearnerId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [notifyParents, setNotifyParents] = useState(true)
  const [generationResult, setGenerationResult] = useState<{ invoicesProcessed?: number; skipped?: string[] } | null>(null)
  const [extraLearnerId, setExtraLearnerId] = useState('')
  const [catalogItemId, setCatalogItemId] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [extraAmount, setExtraAmount] = useState('')
  const [extraDueDate, setExtraDueDate] = useState('')
  const [extraNotes, setExtraNotes] = useState('')
  const selectedCatalog = (catalog.data ?? []).find((item) => String(item.id) === catalogItemId)
  const learnerOptions = (learners.data ?? []).map((learner) => ({
    value: String(learner.id),
    label: `${formatPersonName(learner)}${learner.admissionNumber ? ` · ${learner.admissionNumber}` : ''}`,
  }))

  const submitTerm = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !termId) {
      toast.error('Select an academic term.')
      return
    }
    generateTermInvoices.mutate({
      termId,
      ...(Number(campusId) ? { campusId: Number(campusId) } : {}),
      ...(Number(learnerId) ? { learnerId: Number(learnerId) } : {}),
      ...(dueDate ? { dueDate } : {}),
      notifyParents,
    }, { onSuccess: setGenerationResult })
  }

  const submitExtra = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !termId || !Number(extraLearnerId)) {
      toast.error('Select a term and learner for the extra-skill invoice.')
      return
    }
    const body = {
      learnerId: Number(extraLearnerId),
      termId,
      ...(Number(catalogItemId) ? { catalogItemId: Number(catalogItemId) } : {}),
      ...(customTitle.trim() ? { customTitle: customTitle.trim() } : {}),
      ...(extraAmount ? { amount: Number(extraAmount) } : {}),
      ...(extraDueDate ? { dueDate: extraDueDate } : {}),
      ...(extraNotes.trim() ? { notes: extraNotes.trim() } : {}),
    }
    if (!Number(catalogItemId) && !customTitle.trim()) {
      toast.error('Choose a catalog item or enter a custom invoice title.')
      return
    }
    createExtraSkillInvoice.mutate(body, { onSuccess: () => {
      setExtraLearnerId('')
      setCatalogItemId('')
      setCustomTitle('')
      setExtraAmount('')
      setExtraDueDate('')
      setExtraNotes('')
    } })
  }

  return (
    <div className="flex flex-col gap-6">
      {learners.isError ? <ErrorState message={toUserMessage(learners.error)} onRetry={() => void learners.refetch()} /> : null}
      <form onSubmit={submitTerm}>
        <FormSection title="Generate term fee invoices" description="Invoices are generated from the applicable fee structures; choose a campus or learner to narrow the batch. The API can notify parents.">
          <SelectField label="Term" value={termValue} onChange={setTermValue} options={(terms.data ?? []).map((term) => ({ value: String(term.id), label: academicTermLabel(term) }))} allowEmpty={false} placeholder="Select term" />
          <SelectField label="Campus filter" value={campusId} onChange={setCampusId} options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))} emptyLabel="All campuses" />
          <SelectField label="Single learner (optional)" value={learnerId} onChange={setLearnerId} options={learnerOptions} emptyLabel="All active learners in scope" />
          <TextField label="Due date (optional)" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          <label className="type-body flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={notifyParents} onChange={(event) => setNotifyParents(event.target.checked)} /> Email invoice to parents</label>
          <div className="sm:col-span-2"><Button type="submit" isLoading={generateTermInvoices.isPending} loadingLabel="Generating" disabled={!canWrite || !termId}>Generate term invoices</Button></div>
        </FormSection>
      </form>
      {generationResult ? (
        <Alert variant={generationResult.skipped?.length ? 'warning' : 'success'}>
          <AlertTitle>{generationResult.invoicesProcessed ?? 0} invoices processed</AlertTitle>
          <AlertDescription>{generationResult.skipped?.length ? <ul className="list-disc pl-5">{generationResult.skipped.slice(0, 20).map((item) => <li key={item}>{item}</li>)}</ul> : 'No learner records were skipped.'}</AlertDescription>
        </Alert>
      ) : null}
      <form onSubmit={submitExtra}>
        <FormSection title="Extra-skill invoice" description="Create an invoice for skating, football, or a custom activity. The backend emails the parent after creation.">
          <SelectField label="Learner" value={extraLearnerId} onChange={setExtraLearnerId} options={learnerOptions} allowEmpty={false} placeholder="Select learner" />
          <SelectField label="Catalog item" value={catalogItemId} onChange={setCatalogItemId} options={(catalog.data ?? []).filter((item) => item.active !== false).map((item) => ({ value: String(item.id), label: `${item.name} · ${formatKes(item.defaultAmount)}` }))} emptyLabel="Use custom title" />
          <TextField label="Custom title (optional)" value={customTitle} onChange={(event) => setCustomTitle(event.target.value)} placeholder={selectedCatalog?.name || 'Swimming lessons'} />
          <TextField label="Amount override (KES)" type="number" min="0.01" step="0.01" value={extraAmount} onChange={(event) => setExtraAmount(event.target.value)} placeholder={selectedCatalog ? String(selectedCatalog.defaultAmount ?? '') : ''} />
          <TextField label="Due date" type="date" value={extraDueDate} onChange={(event) => setExtraDueDate(event.target.value)} />
          <TextareaField label="Notes" value={extraNotes} onChange={(event) => setExtraNotes(event.target.value)} rows={2} />
          <div className="sm:col-span-2"><Button type="submit" isLoading={createExtraSkillInvoice.isPending} loadingLabel="Creating" disabled={!canWrite || !termId}>Create extra-skill invoice</Button></div>
        </FormSection>
      </form>
    </div>
  )
}

interface AllocationDraft {
  key: number
  learnerId: number | null
  invoiceId: number | null
  termId: number | null
  amount: string
  allocationType: (typeof RECEIPT_ALLOCATION_TYPES)[number]
  notes: string
}

function ReceiptsPanel({ termId, canWrite }: { termId: number | undefined; canWrite: boolean }): ReactNode {
  const terms = useAcademicTermList()
  const campuses = useCampuses()
  const learners = useLearnerList()
  const [campusValue, setCampusValue] = useState('')
  const campusId = Number(campusValue) || undefined
  const banks = useCampusBankAccounts(campusId)
  const receipts = useFeeReceipts(campusId ? { campusId } : {})
  const { createReceipt, recordAndAllocate, allocateReceipt } = useFeeOperationMutations()
  const [payerName, setPayerName] = useState('')
  const [payerPhone, setPayerPhone] = useState('')
  const [payerEmail, setPayerEmail] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<ReceiptPaymentMethod>('MPESA')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayIso())
  const [bankId, setBankId] = useState('')
  const [notes, setNotes] = useState('')
  const [recordAndAllocateNow, setRecordAndAllocateNow] = useState(false)
  const [selectedReceiptId, setSelectedReceiptId] = useState<number | null>(null)
  const [allocations, setAllocations] = useState<AllocationDraft[]>([{ key: 1, learnerId: null, invoiceId: null, termId: termId ?? null, amount: '', allocationType: 'TERM_FEES', notes: '' }])
  const selectedReceipt = (receipts.data ?? []).find((receipt) => receipt.id === selectedReceiptId) ?? null
  const remaining = selectedReceipt ? Math.max(0, Number(selectedReceipt.totalAmountReceived ?? 0) - Number(selectedReceipt.allocatedAmount ?? 0)) : 0
  const learnerOptions = (learners.data ?? []).map((learner) => ({
    value: String(learner.id),
    label: `${formatPersonName(learner)}${learner.admissionNumber ? ` · ${learner.admissionNumber}` : ''}`,
  }))
  const allocationTotal = allocations.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const receiptColumns: Array<DataColumn<FeePaymentReceipt>> = [
    { id: 'receipt', header: 'Receipt', cell: (row) => row.receiptNumber || `#${row.id}` },
    { id: 'payer', header: 'Payer', cell: (row) => row.payerName || '—' },
    { id: 'amount', header: 'Received', cell: (row) => formatKes(row.totalAmountReceived) },
    { id: 'remaining', header: 'Unallocated', cell: (row) => formatKes(Math.max(0, Number(row.totalAmountReceived ?? 0) - Number(row.allocatedAmount ?? 0))) },
    { id: 'status', header: 'Status', cell: (row) => <Badge variant={row.status === 'ALLOCATED' ? 'success' : 'warning'}>{row.status || 'UNALLOCATED'}</Badge> },
    { id: 'action', header: 'Action', cell: (row) => <Button size="sm" variant="outline" onClick={() => setSelectedReceiptId(row.id)} disabled={Number(row.totalAmountReceived ?? 0) <= Number(row.allocatedAmount ?? 0)}>Allocate</Button> },
  ]

  const submitReceipt = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(amount)
    if (!canWrite || !payerName.trim() || !Number.isFinite(value) || value <= 0) {
      toast.error('Payer name and a valid receipt amount are required.')
      return
    }
    if (recordAndAllocateNow) {
      if (!allocations.length || allocations.some((item) => !item.learnerId || Number(item.amount) <= 0)) {
        toast.error('Complete a learner and positive amount for every allocation line.')
        return
      }
      if (allocationTotal > value + 0.001) {
        toast.error('Allocation total cannot exceed the receipt amount.')
        return
      }
      recordAndAllocate.mutate({
        payerName: payerName.trim(),
        amount: value,
        paymentMethod: method,
        paymentDate,
        allocations: allocations.map((item) => ({
          learnerId: item.learnerId as number,
          amount: Number(item.amount),
          allocationType: item.allocationType,
          ...(item.invoiceId ? { invoiceId: item.invoiceId } : {}),
          ...(item.termId ? { termId: item.termId } : {}),
          ...(item.notes.trim() ? { notes: item.notes.trim() } : {}),
        })),
        ...(campusId ? { campusId } : {}),
        ...(Number(bankId) ? { campusBankId: Number(bankId) } : {}),
        ...(payerPhone.trim() ? { payerPhone: payerPhone.trim() } : {}),
        ...(payerEmail.trim() ? { payerEmail: payerEmail.trim() } : {}),
        ...(referenceNumber.trim() ? { referenceNumber: referenceNumber.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }, { onSuccess: (result) => {
        setSelectedReceiptId(result.receipt.id)
        setPayerName('')
        setPayerPhone('')
        setPayerEmail('')
        setAmount('')
        setReferenceNumber('')
        setNotes('')
        setRecordAndAllocateNow(false)
        setAllocations([{ key: Date.now(), learnerId: null, invoiceId: null, termId: termId ?? null, amount: '', allocationType: 'TERM_FEES', notes: '' }])
      } })
      return
    }
    createReceipt.mutate({
      payerName: payerName.trim(),
      amount: value,
      paymentMethod: method,
      paymentDate,
      ...(campusId ? { campusId } : {}),
      ...(Number(bankId) ? { campusBankId: Number(bankId) } : {}),
      ...(payerPhone.trim() ? { payerPhone: payerPhone.trim() } : {}),
      ...(payerEmail.trim() ? { payerEmail: payerEmail.trim() } : {}),
      ...(referenceNumber.trim() ? { referenceNumber: referenceNumber.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }, { onSuccess: (saved) => {
      setSelectedReceiptId(saved.id)
      setPayerName('')
      setPayerPhone('')
      setPayerEmail('')
      setAmount('')
      setReferenceNumber('')
      setNotes('')
    } })
  }

  const updateAllocation = (key: number, patch: Partial<AllocationDraft>) =>
    setAllocations((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item))

  const submitAllocation = (event: FormEvent) => {
    event.preventDefault()
    if (!canWrite || !selectedReceipt) return
    if (!allocations.length || allocations.some((item) => !item.learnerId || Number(item.amount) <= 0)) {
      toast.error('Select a learner and enter a positive amount for every allocation line.')
      return
    }
    if (allocationTotal > remaining + 0.001) {
      toast.error(`Allocation total cannot exceed the remaining ${formatKes(remaining)}.`)
      return
    }
    const body: AllocateReceiptPayload = {
      allocations: allocations.map((item): FeeAllocationLine => ({
        learnerId: item.learnerId as number,
        amount: Number(item.amount),
        allocationType: item.allocationType,
        ...(item.invoiceId ? { invoiceId: item.invoiceId } : {}),
        ...(item.termId ? { termId: item.termId } : {}),
        ...(item.notes.trim() ? { notes: item.notes.trim() } : {}),
      })),
    }
    allocateReceipt.mutate({ id: selectedReceipt.id, body }, { onSuccess: () => {
      setAllocations([{ key: Date.now(), learnerId: null, invoiceId: null, termId: termId ?? null, amount: '', allocationType: 'TERM_FEES', notes: '' }])
    } })
  }

  return (
    <div className="flex flex-col gap-6">
      {learners.isError ? <ErrorState message={toUserMessage(learners.error)} onRetry={() => void learners.refetch()} /> : null}
      <form onSubmit={submitReceipt}>
        <FormSection title="Record M-Pesa / bank / EFT receipt" description="Record one payment first, then allocate it across one or more learners, invoices, and terms.">
          <SelectField label="Campus" value={campusValue} onChange={(value) => { setCampusValue(value); setBankId('') }} options={(campuses.data ?? []).map((campus) => ({ value: String(campus.id), label: campus.name }))} emptyLabel="Group / HQ" />
          <SelectField label="Campus bank account" value={bankId} onChange={setBankId} options={(banks.data ?? []).map((bank) => ({ value: String(bank.id), label: `${bank.bankName} · ${bank.accountName} · ${bank.accountNumber.slice(-4)}` }))} emptyLabel="No bank account selected" />
          <TextField label="Payer name" value={payerName} onChange={(event) => setPayerName(event.target.value)} required />
          <TextField label="Payer phone" value={payerPhone} onChange={(event) => setPayerPhone(event.target.value)} />
          <TextField label="Payer email" type="email" value={payerEmail} onChange={(event) => setPayerEmail(event.target.value)} />
          <TextField label="Amount received (KES)" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
          <SelectField label="Payment method" value={method} onChange={(value) => setMethod(value as ReceiptPaymentMethod)} options={RECEIPT_PAYMENT_METHODS.map((item) => ({ value: item, label: item.replaceAll('_', ' ') }))} allowEmpty={false} />
          <TextField label="Reference" value={referenceNumber} onChange={(event) => setReferenceNumber(event.target.value)} />
          <TextField label="Payment date" type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required />
          <TextareaField label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} />
          <label className="type-body flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={recordAndAllocateNow} onChange={(event) => setRecordAndAllocateNow(event.target.checked)} /> Allocate this receipt to learners now</label>
          {recordAndAllocateNow ? <div className="sm:col-span-2 flex flex-col gap-3 rounded-xl border border-border p-3">
            {allocations.map((allocation) => <AllocationRow key={allocation.key} draft={allocation} learnerOptions={learnerOptions} termOptions={(terms.data ?? []).map((term) => ({ value: String(term.id), label: academicTermLabel(term) }))} onChange={(patch) => updateAllocation(allocation.key, patch)} onRemove={() => setAllocations((current) => current.filter((item) => item.key !== allocation.key))} canRemove={allocations.length > 1} />)}
            <Button type="button" variant="outline" className="self-start" onClick={() => setAllocations((current) => [...current, { key: Date.now(), learnerId: null, invoiceId: null, termId: termId ?? null, amount: '', allocationType: 'TERM_FEES', notes: '' }])}>Add learner / sibling allocation</Button>
            <p className="type-caption text-muted-foreground">Allocation total: {formatKes(allocationTotal)} of {formatKes(Number(amount) || 0)} received.</p>
          </div> : null}
          <div className="sm:col-span-2"><Button type="submit" isLoading={createReceipt.isPending || recordAndAllocate.isPending} loadingLabel="Recording" disabled={!canWrite}>{recordAndAllocateNow ? 'Record and allocate' : 'Record receipt'}</Button></div>
        </FormSection>
      </form>

      {receipts.isError ? <ErrorState message={toUserMessage(receipts.error)} onRetry={() => void receipts.refetch()} /> : null}
      {(receipts.data ?? []).length ? <DataTable columns={receiptColumns} rows={receipts.data ?? []} getRowId={(row) => row.id} isLoading={receipts.isLoading} page={1} pageSize={receipts.data?.length || 1} total={receipts.data?.length || 0} onPageChange={() => undefined} mobileCard={(row) => (
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="type-heading">{row.receiptNumber || `Receipt #${row.id}`}</p><p className="type-caption text-muted-foreground">{row.payerName || 'Payer'} · {formatKes(row.totalAmountReceived)} received · {formatKes(Math.max(0, Number(row.totalAmountReceived ?? 0) - Number(row.allocatedAmount ?? 0)))} unallocated</p></div><Button size="sm" variant="outline" onClick={() => setSelectedReceiptId(row.id)} disabled={Number(row.totalAmountReceived ?? 0) <= Number(row.allocatedAmount ?? 0)}>Allocate</Button></div>
      )} /> : <EmptyState title="No payment receipts" description="Record a payment above; receipts will be listed here for allocation." />}

      <form onSubmit={submitAllocation}>
        <FormSection title="Allocate receipt" description={selectedReceipt ? `${selectedReceipt.receiptNumber || `Receipt #${selectedReceipt.id}`} · ${formatKes(remaining)} remains unallocated. Allocation emails official receipts to affected guardians.` : 'Select an unallocated receipt above.'}>
          <SelectField label="Receipt" value={selectedReceiptId ? String(selectedReceiptId) : ''} onChange={(value) => setSelectedReceiptId(Number(value) || null)} options={(receipts.data ?? []).filter((receipt) => Number(receipt.totalAmountReceived ?? 0) > Number(receipt.allocatedAmount ?? 0)).map((receipt) => ({ value: String(receipt.id), label: `${receipt.receiptNumber || `Receipt #${receipt.id}`} · ${receipt.payerName || 'Payer'} · remaining ${formatKes(Number(receipt.totalAmountReceived ?? 0) - Number(receipt.allocatedAmount ?? 0))}` }))} allowEmpty={false} placeholder="Choose receipt" />
          <div className="sm:col-span-2 flex flex-col gap-4">
            {allocations.map((allocation) => <AllocationRow key={allocation.key} draft={allocation} learnerOptions={learnerOptions} termOptions={(terms.data ?? []).map((term) => ({ value: String(term.id), label: academicTermLabel(term) }))} onChange={(patch) => updateAllocation(allocation.key, patch)} onRemove={() => setAllocations((current) => current.filter((item) => item.key !== allocation.key))} canRemove={allocations.length > 1} />)}
            <Button type="button" variant="outline" className="self-start" onClick={() => setAllocations((current) => [...current, { key: Date.now(), learnerId: null, invoiceId: null, termId: termId ?? null, amount: '', allocationType: 'TERM_FEES', notes: '' }])}>Add learner / sibling allocation</Button>
          </div>
          <p className="type-caption text-muted-foreground sm:col-span-2">Allocation total: {formatKes(allocationTotal)} of {formatKes(remaining)} unallocated.</p>
          <div className="sm:col-span-2"><Button type="submit" isLoading={allocateReceipt.isPending} loadingLabel="Allocating" disabled={!canWrite || !selectedReceipt || allocationTotal <= 0}>Allocate receipt and email</Button></div>
        </FormSection>
      </form>
    </div>
  )
}

function AllocationRow({
  draft,
  learnerOptions,
  termOptions,
  onChange,
  onRemove,
  canRemove,
}: {
  draft: AllocationDraft
  learnerOptions: Array<{ value: string; label: string }>
  termOptions: Array<{ value: string; label: string }>
  onChange: (patch: Partial<AllocationDraft>) => void
  onRemove: () => void
  canRemove: boolean
}): ReactNode {
  const invoices = useLearnerInvoices(draft.learnerId)
  const invoiceOptions = (invoices.data ?? []).filter((invoice) => {
    const balance = Number(invoice.balance ?? (Number(invoice.totalAmount ?? 0) - Number(invoice.amountPaid ?? 0)))
    return balance > 0
  }).map((invoice) => ({
    value: String(invoice.id),
    label: `${invoice.invoiceNumber || `Invoice #${invoice.id}`} · ${invoice.title || invoice.invoiceType || 'Invoice'} · balance ${formatKes(invoice.balance ?? (Number(invoice.totalAmount ?? 0) - Number(invoice.amountPaid ?? 0)))}`,
  }))
  const selectedInvoice = (invoices.data ?? []).find((invoice) => invoice.id === draft.invoiceId)
  const invoiceBalance = selectedInvoice
    ? Math.max(0, Number(selectedInvoice.balance ?? (Number(selectedInvoice.totalAmount ?? 0) - Number(selectedInvoice.amountPaid ?? 0))))
    : undefined
  return (
    <div className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2 xl:grid-cols-4">
      <SelectField label="Learner" value={draft.learnerId ? String(draft.learnerId) : ''} onChange={(value) => onChange({ learnerId: Number(value) || null, invoiceId: null })} options={learnerOptions} allowEmpty={false} placeholder="Select learner" />
      <SelectField label="Invoice (optional)" value={draft.invoiceId ? String(draft.invoiceId) : ''} onChange={(value) => {
        const invoiceId = Number(value) || null
        const invoice = (invoices.data ?? []).find((item) => item.id === invoiceId)
        onChange({ invoiceId, termId: invoice?.term?.id ?? draft.termId })
      }} options={invoiceOptions} emptyLabel={invoices.isLoading ? 'Loading invoices…' : 'Apply to learner term balance'} />
      <SelectField label="Term" value={draft.termId ? String(draft.termId) : ''} onChange={(value) => onChange({ termId: Number(value) || null })} options={termOptions} emptyLabel="Use invoice/default term" disabled={Boolean(draft.invoiceId)} />
      <TextField label="Amount (KES)" type="number" min="0.01" max={invoiceBalance} step="0.01" value={draft.amount} onChange={(event) => onChange({ amount: event.target.value })} required />
      <SelectField label="Allocation type" value={draft.allocationType} onChange={(value) => onChange({ allocationType: value as AllocationDraft['allocationType'] })} options={RECEIPT_ALLOCATION_TYPES.map((type) => ({ value: type, label: type.replaceAll('_', ' ') }))} allowEmpty={false} />
      <TextField label="Notes" value={draft.notes} onChange={(event) => onChange({ notes: event.target.value })} />
      <div className="flex items-end sm:col-span-2"><Button type="button" variant="outline" onClick={onRemove} disabled={!canRemove}>Remove line</Button></div>
      {invoices.isError ? <p className="type-caption text-destructive sm:col-span-4">{toUserMessage(invoices.error)}</p> : null}
    </div>
  )
}
