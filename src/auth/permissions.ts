import type { UserRole } from "@/auth/auth.types";

/**
 * Capability checks derived from the actual Java controllers.
 *
 * Staff mutations (`StaffController.isAuthorized`):
 *   role equals `ROLE_SUPER_ADMIN` OR role contains `ADMIN`
 *
 * Learner mutations (`LearnerController.isAuthorized`):
 *   role contains `ADMIN` OR role contains `HEAD`
 *
 * Subject mutations (`SubjectController.isAuthorized`):
 *   role equals `ROLE_SUPER_ADMIN` OR contains `IT_ADMIN` OR `HEAD_OF_SCHOOL`
 *   OR `SECTION_HEAD`
 *
 * Teacher assignment mutations (`TeacherAssignmentController.isAuthorized`):
 *   role contains `ADMIN` OR role contains `HEAD`
 *
 * Asset mutations (`AssetController.isAuthorized`):
 *   role contains `ADMIN` OR `PROCUREMENT` OR `IT`
 *
 * Transport mutations (`TransportController.isAuthorized`):
 *   role contains `ADMIN` OR role contains `OPERATOR`
 *   POST /hires, POST/DELETE /assignments, and POST /logs require an
 *   Authorization header for audit logging but have no role check. The UI
 *   still gates them with `transport:write`.
 *
 * Store mutations (`StoreController.isAuthorized`):
 *   role contains `ADMIN` OR `MANAGER` OR `OPERATOR`
 *
 * Supplier and visitor writes require an Authorization header for audit
 * logging but have no role check. The UI still gates them.
 *
 * System logs / reset / email usage (`SystemController.isSuperAdmin`):
 *   role equals `ROLE_SUPER_ADMIN`
 *
 * System analytics (`SystemController.isITOrSuperAdmin`):
 *   role equals `ROLE_SUPER_ADMIN` OR contains `IT_ADMIN` OR `IT_OFFICER`
 *
 * Academic year/term mutations (`AcademicController.isAuthorized`):
 *   role contains `ADMIN` OR role contains `HEAD`. No DELETE in the controller.
 *
 * Staff role mutations (`LookupController`): no role check; Authorization is
 * used for audit logging. GET `/lookups/roles` returns a raw array.
 *
 * Class, stream, zone and house POSTs have no role check in the controller but
 * require an Authorization header for audit logging. The UI still gates them.
 *
 * Requisition writes (`RequisitionController`) have no role check. Create,
 * review, approve, receive, reject, and cost-center mutations require an
 * Authorization header so the controller can resolve staff via workEmail and
 * write audit logs. The UI still gates workflow and settings actions.
 *
 * Attendance writes (`AttendanceController`) have no role check. Mark,
 * session, and activity mutations require an Authorization header for
 * `recordedBy` / audit logs. The UI still gates register and lookup edits.
 *
 * Scheme of Work uploads (`SchemeOfWorkController`) have no role check. The
 * controller comments that only teachers should upload; the UI hides the form
 * from other roles. GET `/sow/report` is unauthenticated in the controller.
 *
 * Exam mark, type, and config writes (`ExamController`, `ExamTypeController`)
 * require an Authorization header for audit logging and have no role check.
 * Grading GET/POST/PUT/DELETE (`GradingScaleController`) have no Authorization
 * parameter. The UI still gates marks vs setup.
 *
 * Legacy fee payments (`FeeController.pay`) have no role check and no
 * Authorization parameter. The balance GET has no `termId` query — the
 * controller hardcodes term `1L`. Fee setup, campus-bank, catalog, invoicing,
 * receipt, and allocation writes check finance access or `CAMPUS_ADMIN`.
 *
 * Finance writes (`FinanceController`, `FinanceReportController`,
 * `PayablesController`) call `SecurityUtils.hasFinanceAccess` against
 * `users.role`; payables dashboard and payment-list reads have no role check.
 * Procurement writes (`ProcurementController`) call
 * `SecurityUtils.hasProcurementAccess` except goods receipt, which only needs
 * Authorization for staff attribution. These checks use `users.role`:
 *   finance: ROLE_SUPER_ADMIN, FINANCE_ADMIN, FINANCE_OFFICER,
 *            HEAD_OF_ADMINS_AND_FINANCE
 *   procurement: ROLE_SUPER_ADMIN, PROCUREMENT_ADMIN, PROCUREMENT_OFFICER
 * The procurement controllers provide RFQ/LPO/receipt reads and updates.
 *
 * GRN POST (`GrnController`) requires Authorization for `recordedBy` and has no
 * role check. GET `/api/store/grn` returns a raw list.
 *
 * Forms, tickets, and projects have no role checks. Ticket create and GRN
 * create require an Authorization header. Project GET/POST are unwrapped.
 *
 * The backend remains the security authority — these helpers only hide UI that
 * the current session is known to be declined for.
 */
export type Capability =
  | "staff:write"
  | "learner:write"
  | "academic:setup"
  | "subject:write"
  | "assignment:write"
  | "asset:write"
  | "store:write"
  | "transport:write"
  | "supplier:write"
  | "visitor:write"
  | "admissions:write"
  | "requisition:create"
  | "requisition:review"
  | "requisition:approve"
  | "requisition:receive"
  | "requisition:release"
  | "requisition:settings"
  | "workflow:configure"
  | "attendance:write"
  | "attendance:settings"
  | "sow:upload"
  | "exam:write"
  | "exam:setup"
  | "fees:write"
  | "finance:access"
  | "procurement:access"
  | "grn:write"
  | "forms:write"
  | "ticket:create"
  | "ticket:manage"
  | "project:write"
  | "project:expense"
  | "system:super"
  | "system:analytics"
  | "system:admin"
  | "finance:payables"
  | "hr:manage";

const CAPABILITY_PERMISSION_CODES: Partial<Record<Capability, readonly string[]>> = {
  "staff:write": ["STAFF_MANAGE"],
  "learner:write": ["LEARNERS_MANAGE"],
  "academic:setup": ["ACADEMICS_MANAGE"],
  "subject:write": ["ACADEMICS_MANAGE"],
  "assignment:write": ["ACADEMICS_MANAGE"],
  "asset:write": ["ASSETS_MANAGE"],
  "store:write": ["STORES_CAMPUS", "STORES_MAIN"],
  "transport:write": ["TRANSPORT_MANAGE", "TRANSPORT_FUEL_LOG"],
  "supplier:write": ["PROCUREMENT_MANAGE"],
  "visitor:write": ["VISITORS_CHECKIN"],
  "admissions:write": ["ADMISSIONS_MANAGE"],
  "requisition:create": ["REQUISITIONS_CREATE"],
  "requisition:review": ["REQUISITIONS_APPROVE"],
  "requisition:approve": ["REQUISITIONS_APPROVE"],
  "requisition:receive": ["STORES_CAMPUS", "STORES_MAIN", "PROCUREMENT_MANAGE"],
  "requisition:release": ["FINANCE_PAYABLES"],
  "requisition:settings": ["FINANCE_BUDGETS"],
  "workflow:configure": ["ADMIN_WORKFLOWS"],
  "attendance:write": ["ATTENDANCE_MARK"],
  "attendance:settings": ["ACADEMICS_MANAGE"],
  "sow:upload": ["SCHEMES_MANAGE"],
  "exam:write": ["EXAMS_ENTER"],
  "exam:setup": ["EXAMS_ENTER"],
  "fees:write": ["FEES_SETUP", "FEES_COLLECT"],
  "finance:access": ["FINANCE_PAYABLES", "FINANCE_BUDGETS", "HR_PAYROLL"],
  "finance:payables": ["FINANCE_PAYABLES"],
  "procurement:access": ["PROCUREMENT_MANAGE"],
  "grn:write": ["STORES_CAMPUS", "STORES_MAIN", "PROCUREMENT_MANAGE"],
  "forms:write": ["FORMS_VIEW"],
  "ticket:create": ["TICKETS_VIEW"],
  "ticket:manage": ["TICKETS_VIEW"],
  "project:write": ["PROJECTS_VIEW"],
  "project:expense": ["PROJECTS_VIEW", "FINANCE_BUDGETS"],
  "system:analytics": ["ADMIN_REPORTS"],
  "system:admin": ["ADMIN_SYSTEM"],
  "hr:manage": ["HR_MANAGE", "HR_PAYROLL"],
}

export function hasPermission(
  permissions: readonly string[] | null | undefined,
  permission: string,
): boolean {
  return permissions?.includes(permission) ?? false
}

export function hasRole(
  role: UserRole | null | undefined,
  expected: string,
): boolean {
  if (!role) return false;
  return role.toUpperCase() === expected.toUpperCase();
}

export function hasAnyRole(
  role: UserRole | null | undefined,
  expected: string[],
): boolean {
  return expected.some((value) => hasRole(role, value));
}

export function roleContains(
  role: UserRole | null | undefined,
  fragment: string,
): boolean {
  if (!role) return false;
  return role.toUpperCase().includes(fragment.toUpperCase());
}

export function can(
  role: UserRole | null | undefined,
  capability: Capability,
  permissions?: readonly string[],
): boolean {
  if (permissions !== undefined && capability !== "system:super") {
    const required = CAPABILITY_PERMISSION_CODES[capability]
    return required?.some((permission) => permissions.includes(permission)) ?? false
  }

  switch (capability) {
    case "staff:write":
      return hasRole(role, "ROLE_SUPER_ADMIN") || roleContains(role, "ADMIN");
    case "learner:write":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "academic:setup":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "subject:write":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "IT_ADMIN") ||
        roleContains(role, "HEAD_OF_SCHOOL") ||
        roleContains(role, "SECTION_HEAD")
      );
    case "assignment:write":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "asset:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "PROCUREMENT") ||
        roleContains(role, "IT")
      );
    case "store:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "MANAGER") ||
        roleContains(role, "OPERATOR")
      );
    case "transport:write":
      return roleContains(role, "ADMIN") || roleContains(role, "OPERATOR");
    case "supplier:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "PROCUREMENT") ||
        roleContains(role, "MANAGER")
      );
    case "visitor:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "OPERATOR") ||
        roleContains(role, "HEAD")
      );
    case "admissions:write":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "requisition:create":
      return Boolean(role);
    case "requisition:review":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "HEAD") ||
        roleContains(role, "DEAN")
      );
    case "requisition:approve":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "HEAD_OF_SCHOOL") ||
        roleContains(role, "FINANCE")
      );
    case "requisition:receive":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "OPERATOR") ||
        roleContains(role, "HEAD")
      );
    case "requisition:release":
      return (
        roleContains(role, "FINANCE") ||
        roleContains(role, "CAMPUS_ADMIN") ||
        roleContains(role, "SUPER_ADMIN") ||
        roleContains(role, "HAF")
      );
    case "requisition:settings":
      return roleContains(role, "ADMIN");
    case "workflow:configure":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "IT_ADMIN") ||
        roleContains(role, "IT_OFFICER") ||
        roleContains(role, "HAF") ||
        roleContains(role, "CEO")
      );
    case "attendance:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "HEAD") ||
        roleContains(role, "TEACHER") ||
        roleContains(role, "OPERATOR")
      );
    case "attendance:settings":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "sow:upload":
      return (
        roleContains(role, "TEACHER") ||
        roleContains(role, "ADMIN") ||
        roleContains(role, "HEAD")
      );
    case "exam:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "HEAD") ||
        roleContains(role, "TEACHER")
      );
    case "exam:setup":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "fees:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "FINANCE") ||
        roleContains(role, "HEAD")
      );
    case "finance:access":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "FINANCE_ADMIN") ||
        roleContains(role, "FINANCE_OFFICER") ||
        roleContains(role, "HEAD_OF_ADMINS_AND_FINANCE") ||
        roleContains(role, "FINANCE") ||
        roleContains(role, "ADMIN")
      );
    case "procurement:access":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "PROCUREMENT_ADMIN") ||
        roleContains(role, "PROCUREMENT_OFFICER") ||
        roleContains(role, "PROCUREMENT") ||
        roleContains(role, "ADMIN")
      );
    case "grn:write":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "MANAGER") ||
        roleContains(role, "OPERATOR") ||
        roleContains(role, "PROCUREMENT")
      );
    case "forms:write":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "ticket:create":
      return Boolean(role);
    case "ticket:manage":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "IT") ||
        roleContains(role, "HEAD") ||
        roleContains(role, "OPERATOR")
      );
    case "project:write":
      return roleContains(role, "ADMIN") || roleContains(role, "HEAD");
    case "project:expense":
      return (
        roleContains(role, "ADMIN") ||
        roleContains(role, "FINANCE") ||
        roleContains(role, "HEAD")
      );
    case "system:super":
      return hasRole(role, "ROLE_SUPER_ADMIN");
    case "system:analytics":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "IT_ADMIN") ||
        roleContains(role, "IT_OFFICER")
      );
    case "system:admin":
      return hasRole(role, "ROLE_SUPER_ADMIN") || roleContains(role, "IT_ADMIN");
    case "finance:payables":
      return (
        hasRole(role, "ROLE_SUPER_ADMIN") ||
        roleContains(role, "FINANCE") ||
        roleContains(role, "HEAD_OF_ADMINS_AND_FINANCE")
      );
    case "hr:manage":
      return roleContains(role, "HR") || roleContains(role, "ADMIN");
  }
}
