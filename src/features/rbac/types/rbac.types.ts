import type { AccessScope } from '@/auth/auth.types'

export interface PermissionDefinition {
  code: string
  group: string
  label: string
  description: string
}

export interface PermissionCatalog {
  grouped: Record<string, PermissionDefinition[]>
  all: PermissionDefinition[]
}

export interface RbacRole {
  id: number
  name: string
  code?: string | null
  description?: string | null
  defaultScope: string
  permissions: string[]
}

export interface RbacUserAccess {
  userId: number
  username: string
  fullName: string
  roles: string[]
  scope: AccessScope
  extraPermissions?: string[] | null
  revokedPermissions?: string[] | null
}

export interface MenuRecord {
  id: number
  parentId: number | null
  section: string
  sectionOrder: number
  itemOrder: number
  itemKey: string
  label: string
  path: string | null
  icon: string | null
  badgeKey: string | null
  requiredPermissions: string[]
  active: boolean
}

export interface RolePayload {
  name: string
  description: string
  defaultScope: string
  permissions: string[]
}

export interface UserAccessPayload {
  assignedRoles: string[]
  extraPermissions: string[]
  revokedPermissions: string[]
  scopeOverride?: string
  assignedSection?: string
}

export interface MenuPayload {
  parentId: number | null
  section: string
  sectionOrder: number
  itemOrder: number
  itemKey: string
  label: string
  path: string | null
  icon: string | null
  badgeKey: string | null
  requiredPermissions: string[]
  active: boolean
}

export interface MenuOrderUpdate {
  id: number
  parentId: number | null
  section: string
  sectionOrder: number
  itemOrder: number
}
