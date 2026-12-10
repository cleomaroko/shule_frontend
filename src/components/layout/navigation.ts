import {
  BarChart3,
  Briefcase,
  BookOpen,
  Building2,
  Bus,
  CalendarCheck,
  CarFront,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  NotebookPen,
  Package,
  ShoppingCart,
  Receipt,
  Settings,
  Settings2,
  Ticket,
  Truck,
  UserRound,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { paths } from "@/routes/paths";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  permissionCodes?: string[];
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navigation: NavSection[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", to: paths.app, icon: LayoutDashboard, end: true, permissionCodes: ["DASHBOARD_VIEW"] },
    ],
  },
  {
    title: "People",
    items: [
      { label: "Learners", to: paths.learners, icon: GraduationCap, permissionCodes: ["LEARNERS_VIEW", "LEARNERS_MANAGE"] },
      { label: "Staff", to: paths.staff, icon: Users, permissionCodes: ["STAFF_VIEW", "STAFF_MANAGE"] },
      { label: "Admissions", to: paths.admissions, icon: ClipboardList, permissionCodes: ["ADMISSIONS_VIEW", "ADMISSIONS_MANAGE"] },
      { label: "Visitors", to: paths.visitors, icon: UserRound, permissionCodes: ["VISITORS_VIEW", "VISITORS_CHECKIN", "OPERATIONS_SECURITY"] },
    ],
  },
  {
    title: "School",
    items: [
      { label: "Academics", to: paths.academics, icon: BookOpen, permissionCodes: ["ACADEMICS_VIEW", "ACADEMICS_MANAGE"] },
      { label: "Attendance", to: paths.attendance, icon: CalendarCheck, permissionCodes: ["ATTENDANCE_VIEW", "ATTENDANCE_MARK"] },
      { label: "Exams", to: paths.exams, icon: ClipboardCheck, permissionCodes: ["EXAMS_VIEW", "EXAMS_ENTER"] },
      { label: "Schemes of work", to: paths.schemes, icon: NotebookPen, permissionCodes: ["SCHEMES_MANAGE"] },
      { label: "Forms", to: paths.forms, icon: ClipboardList, permissionCodes: ["FORMS_VIEW"] },
      { label: "Tickets", to: paths.tickets, icon: Ticket, permissionCodes: ["TICKETS_VIEW"] },
      { label: "Projects", to: paths.projects, icon: FolderKanban, permissionCodes: ["PROJECTS_VIEW"] },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Transport", to: `${paths.transport}?tab=register`, icon: Truck, permissionCodes: ["TRANSPORT_FUEL_LOG", "TRANSPORT_MANAGE"] },
      { label: "Vehicles", to: `${paths.transport}?tab=fleet`, icon: CarFront, permissionCodes: ["VEHICLES_VIEW", "TRANSPORT_MANAGE", "TRANSPORT_FUEL_LOG"] },
      { label: "Logistics", to: paths.logistics, icon: Bus, permissionCodes: ["LOGISTICS_VIEW", "TRANSPORT_MANAGE"] },
      { label: "Stores", to: paths.store, icon: Warehouse, permissionCodes: ["STORES_CAMPUS", "STORES_MAIN"] },
      { label: "Assets", to: paths.assets, icon: Package, permissionCodes: ["ASSETS_VIEW", "ASSETS_MANAGE"] },
      { label: "Requisitions", to: paths.requisitions, icon: FileText, permissionCodes: ["REQUISITIONS_CREATE", "REQUISITIONS_APPROVE", "REQUISITIONS_VIEW_ALL"] },
      { label: "Procurement", to: paths.procurement, icon: ShoppingCart, permissionCodes: ["PROCUREMENT_MANAGE"] },
      { label: "Suppliers", to: paths.suppliers, icon: Building2, permissionCodes: ["SUPPLIERS_VIEW", "PROCUREMENT_MANAGE"] },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Fees", to: paths.fees, icon: Receipt, permissionCodes: ["FEES_COLLECT", "FEES_SETUP", "FEES_REPORTS"] },
      { label: "Finance", to: paths.finance, icon: Wallet, permissionCodes: ["FINANCE_PAYABLES", "FINANCE_BUDGETS"] },
      { label: "Budget Monitor", to: paths.budgetMonitor, icon: BarChart3, permissionCodes: ["FINANCE_BUDGETS"] },
      { label: "Budget Settings", to: paths.budgetSettings, icon: Settings, permissionCodes: ["FINANCE_BUDGETS"] },
    ],
  },
  {
    title: "HR",
    items: [{ label: "HR", to: paths.hr, icon: Briefcase, permissionCodes: ["HR_SELF_SERVICE", "HR_MANAGE", "HR_PAYROLL"] }],
  },
  {
    title: "Admin",
    items: [
      { label: "System", to: paths.system, icon: Settings2, permissionCodes: ["ADMIN_SYSTEM", "ADMIN_AUDIT_LOGS"] },
      { label: "Reports", to: paths.reports, icon: BarChart3, permissionCodes: ["ADMIN_REPORTS", "FEES_REPORTS", "FINANCE_BUDGETS"] },
      { label: "Roles & Access", to: paths.roles, icon: Settings2, permissionCodes: ["ADMIN_RBAC"] },
      { label: "Workflows", to: paths.workflows, icon: Settings, permissionCodes: ["ADMIN_WORKFLOWS"] },
    ],
  },
];
