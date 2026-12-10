import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building,
  CalendarDays,
  CalendarCheck,
  CarFront,
  ChartPie,
  Clipboard,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  FileCheck,
  FilePlus,
  FileText,
  Folder,
  FolderKanban,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  MapPin,
  Megaphone,
  NotebookPen,
  Package,
  Receipt,
  Settings,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Ticket,
  Truck,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  Utensils,
  Wallet,
  Warehouse,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

import type { AccessMenuItem, AccessMenuSection, AuthenticatedUser } from '@/auth/auth.types'
import { hasPermission } from '@/auth/permissions'
import { formatRoleLabel, getUserInitials } from '@/auth/user-display'
import { DiraMark } from '@/components/branding/DiraMark'
import { navigation } from '@/components/layout/navigation'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useCurrentAcademicCalendar } from '@/features/academic/hooks/useAcademic'
import { formatAcademicYearDisplay } from '@/features/academic/types/academic.types'
import { usePendingApprovals } from '@/features/requisitions/hooks/useRequisitions'
import { env } from '@/lib/env'
import { paths } from '@/routes/paths'
import { cn } from '@/lib/utils'

const ICONS: Record<string, LucideIcon> = {
  'bar-chart': BarChart3,
  book: BookOpen,
  'book-open': BookOpen,
  briefcase: Briefcase,
  building: Building,
  bus: Truck,
  'calendar-check': CalendarCheck,
  'car-front': CarFront,
  clipboard: Clipboard,
  'clipboard-check': ClipboardCheck,
  'clipboard-list': ClipboardList,
  'dollar-sign': DollarSign,
  'file-check': FileCheck,
  'file-plus': FilePlus,
  'file-text': FileText,
  folder: Folder,
  'folder-kanban': FolderKanban,
  'git-branch': GitBranch,
  graduation: GraduationCap,
  'layout-dashboard': LayoutDashboard,
  lock: Lock,
  'map-pin': MapPin,
  megaphone: Megaphone,
  package: Package,
  receipt: Receipt,
  settings: Settings,
  shield: Shield,
  'shopping-cart': ShoppingCart,
  sliders: SlidersHorizontal,
  sparkles: Sparkles,
  tag: Tag,
  truck: Truck,
  'user-check': UserCheck,
  'user-plus': UserPlus,
  'user-round': UserRound,
  users: Users,
  utensils: Utensils,
  wallet: Wallet,
  warehouse: Warehouse,
  'pie-chart': ChartPie,
  dashboard: LayoutDashboard,
  learners: GraduationCap,
  staff: Users,
  admissions: ClipboardList,
  visitors: UserRound,
  academics: BookOpen,
  attendance: CalendarCheck,
  exams: ClipboardCheck,
  'schemes of work': NotebookPen,
  forms: Clipboard,
  tickets: Ticket,
  projects: FolderKanban,
  transport: Truck,
  vehicles: CarFront,
  logistics: Truck,
  stores: Warehouse,
  assets: Package,
  requisitions: FileText,
  procurement: ShoppingCart,
  suppliers: Building,
  fees: Receipt,
  finance: Wallet,
  'budget monitor': BarChart3,
  'budget settings': SlidersHorizontal,
  hr: Briefcase,
  system: Settings,
  reports: BarChart3,
  'roles & access': Lock,
  workflows: GitBranch,
}

function getIcon(icon?: string | null): LucideIcon {
  return icon ? ICONS[icon.trim().toLowerCase()] ?? LayoutGrid : LayoutGrid
}

function safeMenuPath(path?: string | null): string | null {
  return path && path === path.trim() && path.startsWith('/')
    && !path.startsWith('//') && !path.includes('\\')
    ? path
    : null
}

function formatMenuLabel(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function pathIsActive(to: string | null | undefined, pathname: string, search: string): boolean {
  const safePath = safeMenuPath(to)
  if (!safePath) return false
  const [path, query = ''] = safePath.split('?')
  const pathMatches = path === paths.app
    ? pathname === path
    : pathname === path || pathname.startsWith(`${path}/`)
  if (!pathMatches) return false

  const expected = new URLSearchParams(query)
  const current = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  if (path === paths.transport) {
    const tab = current.get('tab')
    return expected.get('tab') === 'fleet' ? tab === 'fleet' : tab !== 'fleet'
  }
  for (const [key, value] of expected) {
    if (current.get(key) !== value) return false
  }
  return true
}

function containsActivePath(item: AccessMenuItem, pathname: string, search: string): boolean {
  return pathIsActive(item.path, pathname, search)
    || item.children.some((child) => containsActivePath(child, pathname, search))
}

function resolveNavigation(user: AuthenticatedUser): AccessMenuSection[] {
  if (user.menu?.length) return user.menu

  return navigation
    .map((section) => ({
      section: section.title,
      items: section.items
        .filter((item) => {
          if (!user.permissions) return item.to === paths.app
          return item.permissionCodes?.some((code) => user.permissions?.includes(code)) ?? false
        })
        .map((item, index) => ({
          id: index + 1,
          key: item.to,
          label: item.label,
          path: item.to,
          icon: item.label.toLowerCase(),
          badgeKey: null,
          children: [],
        })),
    }))
    .filter((section) => section.items.length > 0)
}

interface MenuNodeProps {
  item: AccessMenuItem
  depth: number
  expandedItems: Set<string>
  pendingCount: number
  pathname: string
  search: string
  onToggle: (key: string) => void
  onNavigate: (() => void) | undefined
}

function MenuNode({
  item,
  depth,
  expandedItems,
  pendingCount,
  pathname,
  search,
  onToggle,
  onNavigate,
}: MenuNodeProps): ReactNode {
  const Icon = getIcon(item.icon)
  const href = safeMenuPath(item.path)
  const hasChildren = item.children.length > 0
  const active = pathIsActive(item.path, pathname, search)
  const isExpanded = expandedItems.has(String(item.id))
    || (hasChildren && item.children.some((child) => containsActivePath(child, pathname, search)))
  const badge = item.badgeKey?.toLowerCase() === 'pendingapprovals' ? pendingCount : 0
  const itemClass = cn(
    'flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2 type-label transition-colors',
    active
      ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-subtle'
      : 'text-sidebar-foreground/80 hover:bg-white/10 hover:text-white',
    depth > 0 && 'text-[0.8rem]',
  )

  return (
    <li>
      <div className="flex items-center gap-1" style={{ paddingLeft: depth ? `${depth * 0.6}rem` : undefined }}>
        {href ? (
          <Link
            to={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(itemClass, 'flex-1')}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {badge > 0 ? (
              <span
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-sidebar-accent px-1.5 py-0.5 text-[0.65rem] font-semibold text-sidebar-accent-foreground"
                aria-label={`${badge} pending approvals`}
              >
                {badge}
              </span>
            ) : null}
          </Link>
        ) : hasChildren ? (
          <button type="button" className={cn(itemClass, 'flex-1 text-left')} onClick={() => onToggle(String(item.id))}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {badge > 0 ? (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-sidebar-accent px-1.5 py-0.5 text-[0.65rem] font-semibold text-sidebar-accent-foreground">
                {badge}
              </span>
            ) : null}
            {hasChildren ? (
              <ChevronDown className={cn('size-4 shrink-0 transition-transform', isExpanded && 'rotate-180')} aria-hidden="true" />
            ) : null}
          </button>
        ) : (
          <span className={cn(itemClass, 'flex-1 opacity-60')} aria-disabled="true">
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
          </span>
        )}
        {href && hasChildren ? (
          <button
            type="button"
            className="rounded-md p-1.5 text-sidebar-muted hover:bg-white/10 hover:text-white"
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.label}`}
            aria-expanded={isExpanded}
            onClick={() => onToggle(String(item.id))}
          >
            <ChevronDown className={cn('size-4 transition-transform', isExpanded && 'rotate-180')} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {hasChildren && isExpanded ? (
        <ul className="mt-0.5 space-y-0.5">
          {item.children.map((child) => (
            <MenuNode
              key={child.id}
              item={child}
              depth={depth + 1}
              expandedItems={expandedItems}
              pendingCount={pendingCount}
              pathname={pathname}
              search={search}
              onToggle={onToggle}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export interface AppSidebarProps {
  user: AuthenticatedUser
  onNavigate?: () => void
}

export function AppSidebar({ user, onNavigate }: AppSidebarProps): ReactNode {
  const location = useLocation()
  const calendar = useCurrentAcademicCalendar()
  const [expandedItems, setExpandedItems] = useState<Set<string>>(() => new Set())
  const menu = resolveNavigation(user)
  const canViewApprovals = hasPermission(user.permissions, 'REQUISITIONS_APPROVE')
  const approvals = usePendingApprovals(canViewApprovals)
  const pendingCount = approvals.data?.length ?? 0
  const yearLabel = calendar.isLoading
    ? 'Loading…'
    : (formatAcademicYearDisplay(calendar.yearName) ?? 'Not set')
  const termLabel = calendar.isLoading ? 'Loading…' : (calendar.termName ?? 'No active term')

  const toggleItem = (key: string) => {
    setExpandedItems((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_0%_100%,color-mix(in_oklab,var(--sidebar-accent)_22%,transparent),transparent_58%)]"
        aria-hidden="true"
      />

      <div className="relative px-5 pt-6 pb-5">
        <span className="inline-flex items-center gap-2">
          <DiraMark className="size-7" />
          <span className="type-wordmark -me-[0.3em] text-base leading-none text-white">{env.appName}</span>
        </span>
        <p className="type-caption mt-2.5 text-sidebar-muted">Intelligent direction for education.</p>
      </div>

      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label="Application">
        {menu.map((section) => (
          <div key={section.section}>
            <p className="type-caption mb-2 px-2.5 font-semibold tracking-[0.14em] text-sidebar-muted uppercase">
              {formatMenuLabel(section.section)}
            </p>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <MenuNode
                  key={item.id}
                  item={item}
                  depth={0}
                  expandedItems={expandedItems}
                  pendingCount={pendingCount}
                  pathname={location.pathname}
                  search={location.search}
                  onToggle={toggleItem}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative mt-auto space-y-3 border-t border-sidebar-border px-4 py-4">
        <div
          className="flex items-center gap-2.5 rounded-lg border border-sidebar-border bg-white/5 px-3 py-2"
          aria-label={`Academic year ${yearLabel}, ${termLabel}`}
        >
          <CalendarDays className="size-4 shrink-0 text-sidebar-accent" aria-hidden="true" />
          <div className="min-w-0">
            <p className="type-caption text-sidebar-muted">Academic year</p>
            <p className="type-label truncate text-white">{yearLabel}</p>
            <p className="type-caption truncate text-sidebar-muted">{termLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-white/5 px-3 py-2.5">
          <div className="relative shrink-0">
            <Avatar className="size-9">
              <AvatarFallback className="bg-white/10 text-white">{getUserInitials(user)}</AvatarFallback>
            </Avatar>
            <span
              className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-sidebar bg-success"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <p className="type-label truncate text-white">{user.fullName || user.username}</p>
            <p className="type-caption truncate text-sidebar-muted">
              {user.roles?.length ? user.roles.join(', ') : formatRoleLabel(user.role)}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
