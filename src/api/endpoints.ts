/**
 * Every backend route the frontend is allowed to call, resolved relative to
 * `env.apiBaseUrl` (which already includes the `/api` prefix).
 *
 * Only routes verified in the Java source are listed.
 */
export const endpoints = {
  auth: {
    login: "/auth/login",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
  },
  rbac: {
    myAccess: "/rbac/my-access",
    permissions: "/rbac/permissions",
    roles: "/rbac/roles",
    roleById: (id: number) => `/rbac/roles/${id}`,
    users: "/rbac/users",
    userAccess: (userId: number) => `/rbac/users/${userId}/access`,
    menus: "/rbac/menus",
    menuById: (id: number) => `/rbac/menus/${id}`,
    reorderMenus: "/rbac/menus/reorder",
  },
  staff: {
    /** GET paginated `StaffDto` page. Query: page, size. No passwords or bank fields. */
    list: "/staff",
    /** GET paginated teachers. Query: page, size. */
    teachers: "/staff/teachers",
    /** GET paginated drivers. Query: page, size. */
    drivers: "/staff/drivers",
    /** GET paginated security staff. Query: page, size. */
    security: "/staff/security",
    /** GET .xlsx. Requires Authorization. */
    bulkTemplate: "/staff/bulk/template",
    /** POST multipart field `file`. Requires Authorization. */
    bulkUpload: "/staff/bulk/upload",
    /** POST — requires Authorization; creates Staff and a User login. */
    register: "/staff/register",
    /** PUT / DELETE — requires Authorization */
    byId: (id: number) => `/staff/${id}`,
    /** PATCH `?reason=` — ADMIN or HEAD. Sets RESIGNED, stamps date left, deletes the login. */
    resign: (id: number) => `/staff/${id}/resign`,
    /** PATCH `?empCode=` — SUPER_ADMIN or a role containing ADMIN. */
    biometricCode: (id: number) => `/staff/${id}/biometric-code`,
  },
  learners: {
    list: "/learners",
    register: "/learners/register",
    byId: (id: number) => `/learners/${id}`,
    /** GET wrapped page. Required query: campusId. Optional: className, stream, page, size. */
    search: "/learners/search",
    /** POST wrapped. ADMIN or HEAD. */
    promotions: "/learners/promotions/bulk",
    transferCampus: "/learners/transfers/campus",
    transferExternal: "/learners/transfers/external",
    graduate: "/learners/graduate",
    history: (id: number) => `/learners/${id}/history`,
    /** GET .xlsx. Query: campusId, classId, optional streamId. Requires Authorization. */
    bulkTemplate: "/learners/bulk/template",
    /** POST multipart: file, campusId, classId, optional streamId, academicYearId. */
    bulkUpload: "/learners/bulk/upload",
    rollbackSingle: (id: number) => `/learners/promotions/rollback/single/${id}`,
    rollbackBulk: "/learners/promotions/rollback/bulk",
    demote: "/learners/demote",
  },
  admissions: {
    /** POST public — website lead capture. */
    submit: "/admissions/submit",
    /** GET wrapped pending leads (`processed == false`). Requires Authorization. */
    list: "/admissions/list",
    /** PATCH wrapped. Requires Authorization. */
    process: (id: number) => `/admissions/process/${id}`,
  },
  campuses: {
    list: "/campuses",
    byId: (id: number) => `/campuses/${id}`,
  },
  departments: {
    list: "/departments",
    byId: (id: number) => `/departments/${id}`,
  },
  academic: {
    classes: "/academic/classes",
    classById: (id: number) => `/academic/classes/${id}`,
    streams: "/academic/streams",
    streamById: (id: number) => `/academic/streams/${id}`,
    years: "/academic/years",
    yearById: (id: number) => `/academic/years/${id}`,
    terms: "/academic/terms",
    termById: (id: number) => `/academic/terms/${id}`,
    assignments: {
      list: "/academic/assignments",
      byId: (id: number) => `/academic/assignments/${id}`,
    },
  },
  subjects: {
    list: "/subjects",
    byId: (id: number) => `/subjects/${id}`,
  },
  logistics: {
    zones: "/logistics/zones",
    zoneById: (id: number) => `/logistics/zones/${id}`,
    houses: "/logistics/houses",
    houseById: (id: number) => `/logistics/houses/${id}`,
  },
  assets: {
    /** GET wrapped `ApiResponse<Asset[]>`. POST/PUT/DELETE: ADMIN, PROCUREMENT, or IT. */
    list: "/assets",
    byId: (id: number) => `/assets/${id}`,
    byTag: (tagId: string) => `/assets/tag/${encodeURIComponent(tagId)}`,
    /** GET wrapped. Optional query: brand, model, serialNumber, *Id filters, purchaseDate. */
    search: "/assets/search",
    /** GET wrapped map: categories, descriptions, conditions, statuses. */
    lookups: "/assets/lookups",
    /** GET raw arrays. POST/PUT/DELETE wrapped. */
    categories: "/assets/categories",
    categoryById: (id: number) => `/assets/categories/${id}`,
    descriptions: "/assets/descriptions",
    descriptionById: (id: number) => `/assets/descriptions/${id}`,
    conditions: "/assets/conditions",
    conditionById: (id: number) => `/assets/conditions/${id}`,
    statuses: "/assets/statuses",
    statusById: (id: number) => `/assets/statuses/${id}`,
  },
  store: {
    /** GET wrapped. POST/DELETE wrapped. No PUT. Auth: ADMIN, MANAGER, or OPERATOR. */
    locations: "/store/locations",
    locationById: (id: number) => `/store/locations/${id}`,
    /** GET wrapped. POST/DELETE wrapped. Optional parentCategory on POST. */
    categories: "/store/categories",
    categoryById: (id: number) => `/store/categories/${id}`,
    /** GET wrapped. POST/DELETE wrapped. No PUT. Auth: ADMIN, MANAGER, or OPERATOR. */
    units: "/store/units",
    unitById: (id: number) => `/store/units/${id}`,
    /** GET wrapped. POST/PUT/DELETE wrapped. */
    items: "/store/items",
    itemById: (id: number) => `/store/items/${id}`,
    /** GET wrapped. Required query: storeId. Returns actual forecast or explicitly hypothetical scenarios. */
    predictRunout: (id: number) => `/store/items/${id}/predict-runout`,
    /** GET wrapped `StockLog[]` ordered by date desc. */
    itemMovements: (id: number) => `/store/items/${id}/movements`,
    /**
     * GET raw `Grn[]`. POST wrapped. Authorization on POST sets `recordedBy`.
     * No role check. Controller does not update the linked PO status.
     */
    grn: "/store/grn",
    /** GET wrapped. Filter only when storeId, termId, startDate, and endDate are all set. */
    logs: "/store/logs",
    logById: (id: number) => `/store/logs/${id}`,
    /** PATCH wrapped. Marks a PENDING transfer as RECEIVED and adds stock at destination. */
    receiveLog: (id: number) => `/store/logs/${id}/receive`,
    /**
     * GET wrapped. Required: storeId, termId, startDate, endDate.
     * Some deployments return aggregated weekly rows; this repo's controller
     * still returns `StockLog[]` for the same path.
     */
    stockTake: "/store/stock-take",
    /** GET wrapped `ItemBatch[]`. Batches with status AVAILABLE expiring within 30 days. */
    expiringSoon: "/store/alerts/expiring-soon",
    /** GET wrapped. Optional query: itemId, storeId, status (AVAILABLE, EXPIRED, CONSUMED). */
    expiryReport: "/store/reports/expiries",
    /** PATCH wrapped body `{ expiryDate }`. Auth: ADMIN, MANAGER, or OPERATOR. */
    correctExpiry: (id: number) => `/store/batches/${id}/correct-expiry`,
  },
  transport: {
    vehicles: "/transport/vehicles",
    vehicleById: (id: number) => `/transport/vehicles/${id}`,
    /**
     * GET wrapped. Optional query: logType, vehicleId, driverId, serviceTypeId, start, end.
     * `start` and `end` filter `logDate`, not `createdAt`. POST and PUT wrapped.
     */
    logs: "/transport/logs",
    logById: (id: number) => `/transport/logs/${id}`,
    /**
     * GET wrapped. Optional query: start, end, vehicleId, periodLabel.
     * Empty dates default to the current Monday–Saturday week.
     */
    consumption: "/transport/report/consumption",
    /** GET/POST wrapped. DELETE wrapped. No PUT. */
    stops: "/transport/stops",
    stopById: (id: number) => `/transport/stops/${id}`,
    /** GET/POST wrapped. DELETE wrapped. No PUT. */
    serviceTypes: "/transport/service-types",
    serviceTypeById: (id: number) => `/transport/service-types/${id}`,
    /** GET/POST/PUT/DELETE wrapped. */
    hires: "/transport/hires",
    hireById: (id: number) => `/transport/hires/${id}`,
    /**
     * GET raw or wrapped. Required query: vehicleId, tripType, term.
     * POST wrapped. DELETE wrapped. No PUT.
     */
    assignments: "/transport/assignments",
    assignmentById: (id: number) => `/transport/assignments/${id}`,
  },
  shuleAi: {
    /** GET plain text. Query: `message`. Same-origin `/api`; proxy forwards to the VPS. */
    chat: "/shule-ai/chat",
  },
  suppliers: {
    /** GET raw `Supplier[]`. POST/PUT/DELETE wrapped. */
    list: "/suppliers",
    byId: (id: number) => `/suppliers/${id}`,
    /** GET raw. POST/PUT/DELETE wrapped. */
    types: "/suppliers/types",
    typeById: (id: number) => `/suppliers/types/${id}`,
    /** GET raw `SupplierContract[]`. */
    contractsBySupplier: (id: number) => `/suppliers/${id}/contracts`,
    contracts: "/suppliers/contracts",
    contractById: (id: number) => `/suppliers/contracts/${id}`,
    /** PATCH `?status=` */
    contractStatus: (id: number) => `/suppliers/contracts/${id}/status`,
  },
  requisitions: {
    /** GET wrapped. Optional query includes status/type/categoryId/pipelineId/termId/campusId/departmentId/costCenterId/accountId/staffId, amount/date range, and search. */
    list: "/requisitions",
    /** GET wrapped. Requires Authorization. Resolves staff via workEmail == JWT username. */
    mine: "/requisitions/my-requisitions",
    pendingApprovals: "/requisitions/my-pending-approvals",
    cashAccountability: "/requisitions/cash-accountability",
    byId: (id: number) => `/requisitions/${id}`,
    details: (id: number) => `/requisitions/${id}/details`,
    /** GET wrapped `RequisitionReportSummary`. Same filters as list. */
    summary: "/requisitions/reports/summary",
    /** POST wrapped. Requires Authorization. Supports workflow/category/pipeline/term/account fields and optional documentUrl; saveAsDraft controls DRAFT vs workflow submission. */
    create: "/requisitions",
    approveStep: (id: number) => `/requisitions/${id}/approve-step`,
    sendBack: (id: number) => `/requisitions/${id}/send-back`,
    release: (id: number) => `/requisitions/${id}/release`,
    attachSupport: (id: number) => `/requisitions/${id}/attach-support`,
    review: (id: number) => `/requisitions/${id}/review`,
    approve: (id: number) => `/requisitions/${id}/approve`,
    receive: (id: number) => `/requisitions/${id}/receive`,
    reject: (id: number) => `/requisitions/${id}/reject`,
    /** GET wrapped. POST/PUT/DELETE wrapped. Auth header on writes for audit. No role check. */
    costCenters: "/requisitions/cost-centers",
    costCenterById: (id: number) => `/requisitions/cost-centers/${id}`,
  },
  budget: {
    monitor: "/budget/monitor",
    tree: "/budget/tree",
    accounts: "/budget/accounts",
    accountById: (id: number) => `/budget/accounts/${id}`,
    allocations: "/budget/allocations",
    allocationById: (id: number) => `/budget/allocations/${id}`,
    template: "/budget/template",
    import: "/budget/import",
  },
  workflows: {
    roles: "/workflows/roles",
    roleById: (id: number) => `/workflows/roles/${id}`,
    categories: "/workflows/categories",
    categoryById: (id: number) => `/workflows/categories/${id}`,
    pipelines: "/workflows/pipelines",
    pipelineById: (id: number) => `/workflows/pipelines/${id}`,
    list: "/workflows",
    byId: (id: number) => `/workflows/${id}`,
  },
  attendance: {
    /** POST wrapped. Requires Authorization. Year/term default to current if omitted. */
    mark: "/attendance",
    /** POST wrapped `AttendanceRecord[]`. Requires Authorization. */
    batch: "/attendance/batch",
    /** GET wrapped. Required query: classId, date (`YYYY-MM-DD`). */
    byClass: "/attendance/by-class",
    /** GET wrapped. Optional query: learnerId, classId, streamId, date (`YYYY-MM-DD`). */
    report: "/attendance/report",
    /** GET raw `AttendanceSession[]`. POST/PUT/DELETE wrapped. Auth on writes for audit. */
    sessions: "/attendance/sessions",
    sessionById: (id: number) => `/attendance/sessions/${id}`,
    /** GET raw `AttendanceActivity[]`. POST/PUT/DELETE wrapped. Auth on writes for audit. */
    activities: "/attendance/activities",
    activityById: (id: number) => `/attendance/activities/${id}`,
  },
  biometric: {
    /**
     * GET wrapped page of `DiraPunchView`. Optional `date` (defaults to today),
     * `page`, `size`. No role check.
     */
    logs: "/biometric/logs",
    /** GET wrapped summary. Optional `date` (defaults to today). */
    summary: "/biometric/summary",
    /** GET wrapped page. Query `page`, `size`. Newest punch first. */
    all: "/biometric/all",
    /**
     * GET wrapped page. Optional `query`, `state` (`CHECK_IN` or `CHECK_OUT`),
     * `date`, or `startDate`/`endDate`, plus `page` and `size`. A `date` wins
     * over the range.
     */
    filter: "/biometric/filter",
  },
  sow: {
    /** POST wrapped. Requires Authorization. No role check in the controller. */
    create: "/sow",
    /**
     * GET wrapped. Optional query uses the first set of: teacherId, classId,
     * termId, campusId, subjectId. With none, returns all schemes.
     */
    report: "/sow/report",
  },
  exams: {
    /** POST wrapped. Requires Authorization. */
    marks: "/exams/marks",
    /** POST wrapped `ExamRecord[]`. Requires Authorization. */
    marksBatch: "/exams/marks/batch",
    /** GET wrapped. */
    configByClass: (classId: number) => `/exams/config/${classId}`,
    /** POST wrapped. Requires Authorization. */
    config: "/exams/config",
    /** GET wrapped. Required query: learnerId, termId. Empty records → success with null data. */
    analysis: "/exams/report/analysis",
    /** GET wrapped map STEM / Arts / Social Sciences. Required classId/termId; optional campusId/streamId. */
    pathwayDistribution: "/exams/report/pathway-distribution",
    /** GET wrapped. POST/PUT/DELETE wrapped. Auth on writes for audit. */
    types: "/exams/types",
    typeById: (id: number) => `/exams/types/${id}`,
    /** GET wrapped. POST/PUT/DELETE wrapped. Grading writes have no Authorization param. */
    grading: "/exams/grading",
    gradingById: (id: number) => `/exams/grading/${id}`,
  },
  fees: {
    /** GET/POST wrapped. GET accepts optional termId; POST creates a structure. */
    structures: "/finance/fees/structures",
    structureById: (id: number) => `/finance/fees/structures/${id}`,
    /** GET wrapped setup status. Optional termId and notifyIfMissing query parameters. */
    setupStatus: "/finance/fees/setup-status",
    /** GET/POST wrapped campus payment accounts. GET accepts optional campusId. */
    campusBanks: "/finance/fees/campus-banks",
    /** GET/POST wrapped extra-skill catalog. */
    catalog: "/finance/fees/catalog",
    /** POST wrapped; termId, campusId, learnerId, dueDate, notifyParents are query parameters. */
    generateTermInvoices: "/finance/fees/invoices/generate-term",
    /** POST wrapped extra-skill invoice. */
    extraSkillInvoice: "/finance/fees/invoices/extra-skill",
    /** GET wrapped learner invoice list. */
    learnerInvoices: (learnerId: number) => `/finance/fees/invoices/learner/${learnerId}`,
    /** GET wrapped receipts; optional campusId and status filters. */
    receipts: "/finance/fees/receipts",
    /** POST wrapped receipt creation. */
    createReceipt: "/finance/fees/receipts",
    /** POST wrapped allocation; the backend emails the receipt after allocation. */
    allocateReceipt: (id: number) => `/finance/fees/receipts/${id}/allocate`,
    /** POST wrapped; records and allocates one receipt in one operation. */
    recordAndAllocate: "/finance/fees/receipts/record-and-allocate",
    collectionReport: "/finance/fees/reports/collection",
    trendsAndForecast: "/finance/fees/reports/trends-and-forecast",
    extraSkillsReport: "/finance/fees/reports/extra-skills",
    learnerHistory: (learnerId: number) => `/finance/fees/reports/learner-history/${learnerId}`,
    sendReminders: "/finance/fees/reminders/send",
    /** POST wrapped. Optional query `termId`. No Authorization parameter. */
    pay: "/finance/fees/pay",
    /**
     * GET wrapped `BigDecimal`. Path learnerId only — the controller does not
     * accept `termId` and always calculates against term `1L`.
     */
    balance: (learnerId: number) => `/finance/fees/balance/${learnerId}`,
  },
  hr: {
    myAppraisals: "/hr/my-appraisals",
    leaveApplication: "/hr/leave-application",
    attendanceBulk: "/hr/attendance/bulk",
    myAttendance: "/hr/attendance/my-record",
    attendanceReport: "/hr/attendance/report",
    processPayroll: (month: string) =>
      `/hr/payroll/process/${encodeURIComponent(month)}`,
    /** POST wrapped. Finance/HR access. Replaces an existing DRAFT for the month. */
    payrollDraft: (month: string) =>
      `/hr/payroll/draft/${encodeURIComponent(month)}`,
    /** PATCH wrapped. Moves DRAFT rows to SUBMITTED_TO_FINANCE. */
    payrollSubmit: (month: string) =>
      `/hr/payroll/submit/${encodeURIComponent(month)}`,
    /** PATCH wrapped. Query `reference`, optional `receiptUrl`. Sets PAID. */
    markPaid: (id: number) => `/hr/payroll/${id}/mark-paid`,
    /** GET wrapped map, or data null when the month has no rows. */
    payrollSummary: (month: string) =>
      `/hr/payroll/summary/${encodeURIComponent(month)}`,
    leaves: "/hr/leave/list",
    leaveReview: (id: number) => `/hr/leave/${id}/review`,
    payroll: "/hr/payroll/list",
    salarySettings: "/hr/salary-settings",
    myPayroll: "/hr/my-payroll",
    /** GET/POST wrapped. PUT/DELETE `/allowances/{id}`. Finance access. */
    allowances: "/hr/setup/allowances",
    allowance: (id: number) => `/hr/setup/allowances/${id}`,
    /** GET/POST wrapped. PUT/DELETE `/deductions/{id}`. Finance access. */
    deductions: "/hr/setup/deductions",
    deduction: (id: number) => `/hr/setup/deductions/${id}`,
  },
  finance: {
    /** POST wrapped. Procurement access. Forces poNumber and PENDING_FINANCE_APPROVAL. */
    createPo: "/finance",
    /** PATCH wrapped. Finance access. Sets status APPROVED. */
    approvePo: (id: number) => `/finance/${id}/approve`,
    /** POST wrapped. Finance access. Forces status UNPAID. */
    invoices: "/finance/invoices",
    /** POST wrapped. Query `amount`. Finance access. */
    invoicePayment: (id: number) => `/finance/invoices/${id}/payment`,
    /** GET wrapped map. Finance access. */
    summary: "/finance/reports/summary",
    /** PATCH wrapped. Finance access. Query `status=PAID`. */
    payrollStatus: (id: number) => `/finance/payroll/${id}/status`,
    payablesDashboard: "/finance/payables/dashboard",
    payablesInvoices: "/finance/payables/invoices",
    payablesInvoicePayment: (id: number) => `/finance/payables/invoices/${id}/pay`,
    payablesPayments: "/finance/payables/payments",
  },
  procurement: {
    needsAction: "/procurement/needs-action",
    rfqs: "/procurement/rfqs",
    rfqById: (id: number) => `/procurement/rfqs/${id}`,
    issueRfq: (id: number) => `/procurement/rfqs/${id}/issue`,
    rfqQuotations: (id: number) => `/procurement/rfqs/${id}/quotations`,
    awardRfq: (id: number) => `/procurement/rfqs/${id}/award`,
    purchaseOrders: "/procurement/pos",
    purchaseOrderById: (id: number) => `/procurement/pos/${id}`,
    financeReview: (id: number) => `/procurement/pos/${id}/finance-review`,
    sendPurchaseOrder: (id: number) => `/procurement/pos/${id}/send`,
    receiveGoods: (id: number) => `/procurement/pos/${id}/receive`,
  },
  forms: {
    /** GET/POST wrapped. */
    templates: "/forms/templates",
    /** POST wrapped. Body is a JSON string of answers. */
    submit: (templateId: number) => `/forms/${templateId}/submit`,
    /** GET wrapped. */
    responses: (templateId: number) => `/forms/${templateId}/responses`,
    /** GET wrapped. Public — no token required. */
    shared: (templateId: number) => `/forms/shared/${templateId}`,
    /** GET wrapped. Public — no token required. */
    sharedResults: (templateId: number) =>
      `/forms/shared/${templateId}/results`,
  },
  tickets: {
    /** GET wrapped. POST wrapped. Auth on POST sets createdBy and OPEN. */
    list: "/tickets",
    /** PUT wrapped. Query `status`. No Authorization parameter. */
    status: (id: number) => `/tickets/${id}/status`,
  },
  projects: {
    /** GET raw `Project[]`. POST wrapped. Requires Authorization on POST. */
    list: "/projects",
    /** PATCH wrapped body `{ status }`. Requires Authorization. */
    status: (id: number) => `/projects/${id}/status`,
    /** POST wrapped. Body uses `projectId`. Requires Authorization. */
    expense: "/projects/expense",
    /** GET wrapped map including `expenses`. */
    finances: (id: number) => `/projects/${id}/finances`,
    /** GET wrapped CapEx variance audit. */
    audit: (id: number) => `/projects/${id}/audit`,
  },
  visitors: {
    /** POST wrapped check-in. There is no GET list — use analytics or my-visitors. */
    checkIn: "/visitors",
    byId: (id: number) => `/visitors/${id}`,
    checkOut: (id: number) => `/visitors/${id}/check-out`,
    /**
     * GET wrapped page. Staff is resolved from the JWT username, then the
     * account email. Unknown users get an empty page.
     */
    myVisitors: "/visitors/my-visitors",
    /** GET wrapped page. Same staff resolution as my-visitors. Query page, size. */
    myNotifications: "/visitors/notifications/my",
    /**
     * GET wrapped `{ summary, visitors }`. Date window defaults to today.
     * Optional: day, startDate, endDate, month, termId, year, campusId,
     * departmentId, staffId, status, page, size.
     */
    analytics: "/visitors/report/analytics",
    /** GET raw. POST wrapped. No update or delete. */
    categories: "/visitors/categories",
    purposes: "/visitors/purposes",
  },
  system: {
    reset: "/system/reset-to-defaults",
    logs: "/system/logs",
    emailUsage: "/system/email-usage",
    analytics: "/system/analytics",
  },
  lookups: {
    roles: "/lookups/roles",
    roleById: (id: number) => `/lookups/roles/${id}`,
    titles: "/lookups/titles",
    genders: "/lookups/genders",
    maritalStatuses: "/lookups/marital-statuses",
    banks: "/lookups/banks",
    employmentStatuses: "/lookups/employment-statuses",
    taxExemptReasons: "/lookups/tax-exempt-reasons",
  },
  pickers: {
    counties: "/pickers/counties",
    classes: "/pickers/classes",
    streams: "/pickers/streams",
    zones: "/pickers/zones",
    houses: "/pickers/houses",
  },
} as const;

export const queryKeys = {
  staff: {
    all: ["staff"] as const,
    teachers: ["staff", "teachers"] as const,
    drivers: ["staff", "drivers"] as const,
    security: ["staff", "security"] as const,
    page: (kind: string, page: number, size: number) =>
      ["staff", "page", kind, page, size] as const,
  },
  learners: {
    all: ["learners"] as const,
    history: (id: number) => ["learners", "history", id] as const,
  },
  admissions: {
    pending: ["admissions", "pending"] as const,
  },
  academic: {
    classes: ["academic", "classes"] as const,
    streams: ["academic", "streams"] as const,
    assignments: ["academic", "assignments"] as const,
    subjects: ["academic", "subjects"] as const,
    years: ["academic", "years"] as const,
    terms: ["academic", "terms"] as const,
  },
  assets: {
    all: ["assets"] as const,
    lookups: ["assets", "lookups"] as const,
    categories: ["assets", "categories"] as const,
    descriptions: ["assets", "descriptions"] as const,
    conditions: ["assets", "conditions"] as const,
    statuses: ["assets", "statuses"] as const,
  },
  store: {
    grn: ["store", "grn"] as const,
    locations: ["store", "locations"] as const,
    categories: ["store", "categories"] as const,
    units: ["store", "units"] as const,
    logs: ["store", "logs"] as const,
    items: ["store", "items"] as const,
    stockTake: (params: {
      storeId: number;
      termId: number;
      startDate: string;
      endDate: string;
    }) => ["store", "stock-take", params] as const,
    itemMovements: (itemId: number) =>
      ["store", "items", itemId, "movements"] as const,
    runout: (itemId: number, storeId: number) =>
      ["store", "items", itemId, "runout", storeId] as const,
    expiringSoon: ["store", "alerts", "expiring-soon"] as const,
    expiryReport: (params: {
      itemId?: number;
      storeId?: number;
      status?: string;
    }) => ["store", "reports", "expiries", params] as const,
  },
  transport: {
    vehicles: ["transport", "vehicles"] as const,
    logs: ["transport", "logs"] as const,
    consumption: (params: {
      start?: string
      end?: string
      vehicleId?: number
      periodLabel?: string
    }) => ["transport", "consumption", params] as const,
    stops: ["transport", "stops"] as const,
    serviceTypes: ["transport", "service-types"] as const,
    hires: ["transport", "hires"] as const,
    assignments: (params: {
      vehicleId: number;
      tripType: string;
      term: string;
    }) => ["transport", "assignments", params] as const,
  },
  suppliers: {
    all: ["suppliers"] as const,
    types: ["suppliers", "types"] as const,
    contracts: (supplierId: number) =>
      ["suppliers", "contracts", supplierId] as const,
  },
  requisitions: {
    all: ["requisitions"] as const,
    list: (params: Record<string, string | number>) =>
      ["requisitions", "list", params] as const,
    mine: (username: string) => ["requisitions", "mine", username] as const,
    pendingApprovals: ["requisitions", "pending-approvals"] as const,
    cashAccountability: (campusId?: number) =>
      ["requisitions", "cash-accountability", campusId ?? "all"] as const,
    detail: (id: number) => ["requisitions", "detail", id] as const,
    details: (id: number) => ["requisitions", "details", id] as const,
    summary: (params: Record<string, string | number>) =>
      ["requisitions", "summary", params] as const,
    costCenters: ["requisitions", "cost-centers"] as const,
  },
  budget: {
    monitor: (params: Record<string, string | number>) =>
      ["budget", "monitor", params] as const,
    accounts: (costCenterId?: number) =>
      ["budget", "accounts", costCenterId ?? "all"] as const,
    tree: ["budget", "tree"] as const,
    allocations: (params: Record<string, string | number>) =>
      ["budget", "allocations", params] as const,
  },
  workflows: {
    all: ["workflows"] as const,
    roles: ["workflows", "roles"] as const,
    categories: ["workflows", "categories"] as const,
    pipelines: ["workflows", "pipelines"] as const,
  },
  attendance: {
    report: (params: Record<string, string | number>) =>
      ["attendance", "report", params] as const,
    byClass: (classId: number, date: string) =>
      ["attendance", "by-class", classId, date] as const,
    sessions: ["attendance", "sessions"] as const,
    activities: ["attendance", "activities"] as const,
  },
  biometric: {
    summary: (date: string) => ["biometric", "summary", date] as const,
    filter: (params: Record<string, string | number>) =>
      ["biometric", "filter", params] as const,
    logs: (date: string, page: number, size: number) =>
      ["biometric", "logs", date, page, size] as const,
  },
  sow: {
    report: (params: Record<string, string | number>) =>
      ["sow", "report", params] as const,
  },
  exams: {
    types: ["exams", "types"] as const,
    grading: ["exams", "grading"] as const,
    config: (classId: number) => ["exams", "config", classId] as const,
    analysis: (learnerId: number, termId: number) =>
      ["exams", "analysis", learnerId, termId] as const,
    pathwayDistribution: (
      classId: number,
      termId: number,
      campusId?: number,
      streamId?: number
    ) =>
      [
        "exams",
        "pathway-distribution",
        classId,
        termId,
        campusId ?? 0,
        streamId ?? 0,
      ] as const,
  },
  visitors: {
    all: ["visitors"] as const,
    analytics: (params: Record<string, string | number>) =>
      ["visitors", "analytics", params] as const,
    myVisitors: (page: number, size: number) =>
      ["visitors", "mine", page, size] as const,
    notifications: (page: number, size: number) =>
      ["visitors", "notifications", page, size] as const,
    categories: ["visitors", "categories"] as const,
    purposes: ["visitors", "purposes"] as const,
  },
  logistics: {
    zones: ["logistics", "zones"] as const,
    houses: ["logistics", "houses"] as const,
  },
  system: {
    logs: ["system", "logs"] as const,
    emailUsage: ["system", "email-usage"] as const,
    analytics: ["system", "analytics"] as const,
  },
  rbac: {
    permissions: ["rbac", "permissions"] as const,
    roles: ["rbac", "roles"] as const,
    users: ["rbac", "users"] as const,
    menus: ["rbac", "menus"] as const,
  },
  fees: {
    balance: (learnerId: number) => ["fees", "balance", learnerId] as const,
    structures: (termId?: number) => ["fees", "structures", termId ?? 0] as const,
    setupStatus: (termId?: number) => ["fees", "setup-status", termId ?? 0] as const,
    campusBanks: (campusId?: number) => ["fees", "campus-banks", campusId ?? 0] as const,
    catalog: ["fees", "catalog"] as const,
    receipts: (filters: { campusId?: number; status?: string }) =>
      ["fees", "receipts", filters] as const,
    learnerInvoices: (learnerId: number) =>
      ["fees", "learner-invoices", learnerId] as const,
    collectionReport: (params: Record<string, string | number>) =>
      ["fees", "reports", "collection", params] as const,
    trendsAndForecast: (params: Record<string, string | number>) =>
      ["fees", "reports", "trends-and-forecast", params] as const,
    extraSkillsReport: (params: Record<string, string | number>) =>
      ["fees", "reports", "extra-skills", params] as const,
    learnerHistory: (learnerId: number) =>
      ["fees", "reports", "learner-history", learnerId] as const,
  },
  finance: {
    summary: ["finance", "summary"] as const,
    payablesDashboard: (campusId?: number) =>
      ["finance", "payables-dashboard", campusId ?? 0] as const,
    payablesPayments: ["finance", "payables-payments"] as const,
  },
  procurement: {
    needsAction: ["procurement", "needs-action"] as const,
    rfqs: ["procurement", "rfqs"] as const,
    rfq: (id: number) => ["procurement", "rfq", id] as const,
    purchaseOrders: (status?: string) =>
      ["procurement", "purchase-orders", status ?? "all"] as const,
    purchaseOrder: (id: number) => ["procurement", "purchase-order", id] as const,
  },
  hr: {
    myAppraisals: ["hr", "my-appraisals"] as const,
    myPayroll: ["hr", "my-payroll"] as const,
    leaves: ["hr", "leaves"] as const,
    payroll: ["hr", "payroll"] as const,
    allowances: ["hr", "allowances"] as const,
    deductions: ["hr", "deductions"] as const,
    payrollSummary: (month: string) => ["hr", "payroll-summary", month] as const,
    myAttendance: (filters: { startDate?: string; endDate?: string }) =>
      ["hr", "my-attendance", filters] as const,
    attendanceReport: (filters: {
      staffId?: number;
      startDate?: string;
      endDate?: string;
    }) => ["hr", "attendance-report", filters] as const,
  },
  forms: {
    templates: ["forms", "templates"] as const,
    responses: (templateId: number) =>
      ["forms", "responses", templateId] as const,
    shared: (templateId: number) => ["forms", "shared", templateId] as const,
    sharedResults: (templateId: number) =>
      ["forms", "shared-results", templateId] as const,
  },
  tickets: {
    all: ["tickets"] as const,
  },
  projects: {
    all: ["projects"] as const,
    finances: (id: number) => ["projects", "finances", id] as const,
    audit: (id: number) => ["projects", "audit", id] as const,
  },
  lookups: {
    campuses: ["lookups", "campuses"] as const,
    departments: ["lookups", "departments"] as const,
    roles: ["lookups", "roles"] as const,
    titles: ["lookups", "titles"] as const,
    genders: ["lookups", "genders"] as const,
    maritalStatuses: ["lookups", "marital-statuses"] as const,
    banks: ["lookups", "banks"] as const,
    employmentStatuses: ["lookups", "employment-statuses"] as const,
    taxExemptReasons: ["lookups", "tax-exempt-reasons"] as const,
    counties: ["lookups", "counties"] as const,
    classes: ["lookups", "classes"] as const,
    streams: ["lookups", "streams"] as const,
    zones: ["lookups", "zones"] as const,
    houses: ["lookups", "houses"] as const,
  },
} as const;
