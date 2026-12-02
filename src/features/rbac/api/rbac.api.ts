import { api } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  MenuOrderUpdate,
  MenuPayload,
  MenuRecord,
  PermissionCatalog,
  RbacRole,
  RbacUserAccess,
  RolePayload,
  UserAccessPayload,
} from '@/features/rbac/types/rbac.types'

export const rbacApi = {
  async permissions(): Promise<PermissionCatalog> {
    const result = await api.get<PermissionCatalog>(endpoints.rbac.permissions)
    return result.data
  },

  async roles(): Promise<RbacRole[]> {
    const result = await api.get<RbacRole[]>(endpoints.rbac.roles)
    return result.data
  },

  async createRole(body: RolePayload): Promise<RbacRole> {
    const result = await api.post<RbacRole>(endpoints.rbac.roles, body)
    return result.data
  },

  async updateRole(id: number, body: RolePayload): Promise<RbacRole> {
    const result = await api.put<RbacRole>(endpoints.rbac.roleById(id), body)
    return result.data
  },

  async deleteRole(id: number): Promise<void> {
    await api.delete<null>(endpoints.rbac.roleById(id))
  },

  async users(): Promise<RbacUserAccess[]> {
    const result = await api.get<RbacUserAccess[]>(endpoints.rbac.users)
    return result.data
  },

  async updateUserAccess(userId: number, body: UserAccessPayload): Promise<void> {
    await api.put(endpoints.rbac.userAccess(userId), body)
  },

  async menus(): Promise<MenuRecord[]> {
    const result = await api.get<MenuRecord[]>(endpoints.rbac.menus)
    return result.data
  },

  async createMenu(body: MenuPayload): Promise<MenuRecord> {
    const result = await api.post<MenuRecord>(endpoints.rbac.menus, body)
    return result.data
  },

  async updateMenu(id: number, body: MenuPayload): Promise<MenuRecord> {
    const result = await api.put<MenuRecord>(endpoints.rbac.menuById(id), body)
    return result.data
  },

  async deleteMenu(id: number): Promise<void> {
    await api.delete<null>(endpoints.rbac.menuById(id))
  },

  async reorderMenus(updates: MenuOrderUpdate[]): Promise<MenuRecord[]> {
    const result = await api.put<MenuRecord[]>(endpoints.rbac.reorderMenus, updates)
    return result.data
  },
}
