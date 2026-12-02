import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { toUserMessage } from '@/api/errors'
import { queryKeys } from '@/api/endpoints'
import { hasPermission } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { EmptyState, ErrorState, PageHeader } from '@/components/feedback/PageStates'
import { SelectField } from '@/components/forms/SelectField'
import { TextField } from '@/components/forms/TextField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { rbacApi } from '@/features/rbac/api/rbac.api'
import type {
  MenuPayload,
  MenuRecord,
  PermissionDefinition,
  RbacRole,
  RbacUserAccess,
  RolePayload,
  UserAccessPayload,
} from '@/features/rbac/types/rbac.types'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/utils'

const SCOPE_OPTIONS = [
  { value: 'ALL_CAMPUSES', label: 'All campuses' },
  { value: 'CAMPUS', label: 'Campus' },
  { value: 'SECTION', label: 'Section' },
  { value: 'CLASS', label: 'Class' },
]

function toggleSet(current: string[], code: string): string[] {
  return current.includes(code) ? current.filter((value) => value !== code) : [...current, code]
}

function PermissionSelection({
  permissions,
  selected,
  onChange,
  idPrefix,
  className,
}: {
  permissions: PermissionDefinition[]
  selected: string[]
  onChange: (permission: string) => void
  idPrefix: string
  className?: string
}): ReactNode {
  const grouped = useMemo(() => {
    const groups = new Map<string, PermissionDefinition[]>()
    for (const permission of permissions) {
      const current = groups.get(permission.group) ?? []
      current.push(permission)
      groups.set(permission.group, current)
    }
    return [...groups.entries()]
  }, [permissions])

  if (permissions.length === 0) {
    return <p className="type-caption text-muted-foreground">No permissions available.</p>
  }

  return (
    <div className={cn('space-y-3', className)}>
      {grouped.map(([group, entries]) => (
        <details key={group} className="rounded-lg border border-border bg-background/50">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 type-label">
            <span>{group}</span>
            <span className="type-caption text-muted-foreground">
              {entries.filter((entry) => selected.includes(entry.code)).length}/{entries.length}
            </span>
          </summary>
          <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2">
            {entries.map((permission) => {
              const id = `permission-${idPrefix}-${permission.code}`
              return (
                <label key={permission.code} htmlFor={id} className="flex min-w-0 items-start gap-2.5 rounded-md p-2 hover:bg-muted/60">
                  <Checkbox
                    id={id}
                    checked={selected.includes(permission.code)}
                    onCheckedChange={() => onChange(permission.code)}
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="type-label block">{permission.label}</span>
                    <span className="type-caption block break-words text-muted-foreground">
                      {permission.description}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </details>
      ))}
    </div>
  )
}

export function RolesPage(): ReactNode {
  useDocumentTitle('Roles & Access')
  const { user } = useAuth()
  const isAdmin = hasPermission(user?.permissions, 'ADMIN_RBAC')
    || user?.normalizedRoles?.includes('SUPER_ADMIN') === true
  const queryClient = useQueryClient()
  const permissions = useQuery({
    queryKey: queryKeys.rbac.permissions,
    queryFn: rbacApi.permissions,
    enabled: isAdmin,
    staleTime: 300_000,
  })
  const roles = useQuery({
    queryKey: queryKeys.rbac.roles,
    queryFn: rbacApi.roles,
    enabled: isAdmin,
  })
  const users = useQuery({
    queryKey: queryKeys.rbac.users,
    queryFn: rbacApi.users,
    enabled: isAdmin,
  })
  const menus = useQuery({
    queryKey: queryKeys.rbac.menus,
    queryFn: rbacApi.menus,
    enabled: isAdmin,
  })

  const invalidateRoles = () => queryClient.invalidateQueries({ queryKey: queryKeys.rbac.roles })
  const invalidateUsers = () => queryClient.invalidateQueries({ queryKey: queryKeys.rbac.users })
  const invalidateMenus = () => queryClient.invalidateQueries({ queryKey: queryKeys.rbac.menus })
  const createRole = useMutation({
    mutationFn: rbacApi.createRole,
    onSuccess: async () => {
      await invalidateRoles()
      toast.success('Role created')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const updateRole = useMutation({
    mutationFn: ({ id, body }: { id: number; body: RolePayload }) => rbacApi.updateRole(id, body),
    onSuccess: async () => {
      await invalidateRoles()
      toast.success('Role updated')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const deleteRole = useMutation({
    mutationFn: rbacApi.deleteRole,
    onSuccess: async () => {
      await invalidateRoles()
      toast.success('Role deleted')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const updateUser = useMutation({
    mutationFn: ({ id, body }: { id: number; body: UserAccessPayload }) => rbacApi.updateUserAccess(id, body),
    onSuccess: async () => {
      await invalidateUsers()
      toast.success('User access updated')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const createMenu = useMutation({
    mutationFn: rbacApi.createMenu,
    onSuccess: async () => {
      await invalidateMenus()
      toast.success('Menu item created')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const updateMenu = useMutation({
    mutationFn: ({ id, body }: { id: number; body: MenuPayload }) => rbacApi.updateMenu(id, body),
    onSuccess: async () => {
      await invalidateMenus()
      toast.success('Menu item updated')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const deleteMenu = useMutation({
    mutationFn: rbacApi.deleteMenu,
    onSuccess: async () => {
      await invalidateMenus()
      toast.success('Menu item deleted')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })
  const reorderMenus = useMutation({
    mutationFn: rbacApi.reorderMenus,
    onSuccess: async () => {
      await invalidateMenus()
      toast.success('Menu order updated')
    },
    onError: (error: unknown) => toast.error(toUserMessage(error)),
  })

  if (!isAdmin) {
    return (
      <ErrorState
        title="Access restricted"
        message="You need the ADMIN_RBAC permission to manage roles, user access, and menu configuration."
      />
    )
  }

  const loadError = permissions.error ?? roles.error ?? users.error ?? menus.error
  if (loadError) return <ErrorState message={toUserMessage(loadError)} />
  const loading = permissions.isLoading || roles.isLoading || users.isLoading || menus.isLoading
  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Roles & Access" description="Manage permissions, user scopes, and sidebar menus." />
        <div className="rounded-xl border border-border bg-card p-6 type-body text-muted-foreground">Loading access settings…</div>
      </div>
    )
  }
  if (!permissions.data) {
    return <ErrorState message="The permission catalog was empty. Reload the page or contact an administrator." />
  }

  const catalog = permissions.data
  const roleRows = roles.data ?? []
  const userRows = users.data ?? []
  const menuRows = menus.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Roles & Access"
        description="Configure role permissions, assign access scopes, and maintain the database-driven navigation."
      />
      <Tabs defaultValue="roles">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="roles">Role permissions</TabsTrigger>
          <TabsTrigger value="users">User access</TabsTrigger>
          <TabsTrigger value="menus">Menu builder</TabsTrigger>
        </TabsList>
        <TabsContent value="roles">
          <RolesPanel
            roles={roleRows}
            permissions={catalog.all}
            onCreate={(body) => createRole.mutate(body)}
            onUpdate={(id, body) => updateRole.mutate({ id, body })}
            onDelete={(id) => deleteRole.mutate(id)}
            saving={createRole.isPending || updateRole.isPending || deleteRole.isPending}
          />
        </TabsContent>
        <TabsContent value="users">
          <UsersPanel
            users={userRows}
            roles={roleRows}
            permissions={catalog.all}
            onSave={(id, body) => updateUser.mutate({ id, body })}
            saving={updateUser.isPending}
          />
        </TabsContent>
        <TabsContent value="menus">
          <MenusPanel
            menus={menuRows}
            permissions={catalog.all}
            onCreate={(body) => createMenu.mutate(body)}
            onUpdate={(id, body) => updateMenu.mutate({ id, body })}
            onDelete={(id) => deleteMenu.mutate(id)}
            onReorder={(updates) => reorderMenus.mutate(updates)}
            saving={createMenu.isPending || updateMenu.isPending || deleteMenu.isPending || reorderMenus.isPending}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function RolesPanel({
  roles,
  permissions,
  onCreate,
  onUpdate,
  onDelete,
  saving,
}: {
  roles: RbacRole[]
  permissions: PermissionDefinition[]
  onCreate: (body: RolePayload) => void
  onUpdate: (id: number, body: RolePayload) => void
  onDelete: (id: number) => void
  saving: boolean
}): ReactNode {
  const [selectedId, setSelectedId] = useState<number | null>(roles[0]?.id ?? null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [defaultScope, setDefaultScope] = useState(roles[0]?.defaultScope || 'CAMPUS')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const selectedRole = roles.find((role) => role.id === selectedId)

  useEffect(() => {
    if (creating) return
    if (!roles.some((role) => role.id === selectedId)) {
      setSelectedId(roles[0]?.id ?? null)
    }
  }, [creating, roles, selectedId])

  useEffect(() => {
    if (creating) return
    if (!selectedRole) return
    setName(selectedRole.name)
    setDescription(selectedRole.description ?? '')
    setDefaultScope(selectedRole.defaultScope || 'CAMPUS')
    setSelectedPermissions(selectedRole.permissions ?? [])
  }, [creating, selectedRole])

  const startNew = () => {
    setSelectedId(null)
    setCreating(true)
    setName('')
    setDescription('')
    setDefaultScope('CAMPUS')
    setSelectedPermissions([])
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    const body = { name: name.trim(), description: description.trim(), defaultScope, permissions: selectedPermissions }
    if (!body.name) {
      toast.error('Enter a role name')
      return
    }
    if (creating) {
      onCreate(body)
      setCreating(false)
      return
    }
    if (selectedRole) onUpdate(selectedRole.id, body)
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.8fr)]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="type-section-title">Roles</CardTitle>
          <Button type="button" size="sm" onClick={startNew}>
            <Plus aria-hidden="true" />
            New role
          </Button>
        </CardHeader>
        <CardContent className="space-y-1">
          {roles.length === 0 ? <p className="type-caption text-muted-foreground">No roles configured yet.</p> : null}
          {roles.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => {
                setCreating(false)
                setSelectedId(role.id)
              }}
              aria-pressed={!creating && selectedId === role.id}
              className={cn(
                'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                !creating && selectedId === role.id
                  ? 'border-primary/40 bg-primary/5'
                  : 'border-transparent hover:bg-muted/70',
              )}
            >
              <span className="type-label block">{role.name}</span>
              <span className="type-caption text-muted-foreground">
                {role.permissions?.length ?? 0} permissions · {role.defaultScope || 'CAMPUS'}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="type-section-title">{creating ? 'Create role' : selectedRole?.name ?? 'Select a role'}</CardTitle>
        </CardHeader>
        <CardContent>
          {!creating && !selectedRole ? (
            <EmptyState title="No role selected" description="Choose a role or create a new one to edit its permissions." />
          ) : (
            <form onSubmit={save} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Role name" value={name} onChange={(event) => setName(event.target.value)} required />
                <SelectField
                  label="Default data scope"
                  value={defaultScope}
                  onChange={setDefaultScope}
                  options={SCOPE_OPTIONS}
                  allowEmpty={false}
                />
              </div>
              <TextField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} />
              <section className="space-y-2">
                <div>
                  <h3 className="type-label">Permission matrix</h3>
                  <p className="type-caption text-muted-foreground">Select the permissions granted by this role.</p>
                </div>
                <PermissionSelection
                  idPrefix="role-matrix"
                  permissions={permissions}
                  selected={selectedPermissions}
                  onChange={(code) => setSelectedPermissions((current) => toggleSet(current, code))}
                />
              </section>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  <Save aria-hidden="true" />
                  {creating ? 'Create role' : 'Save role'}
                </Button>
                {!creating && selectedRole ? (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={saving}
                    onClick={() => {
                      if (window.confirm(`Delete the ${selectedRole.name} role?`)) onDelete(selectedRole.id)
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete role
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function UsersPanel({
  users,
  roles,
  permissions,
  onSave,
  saving,
}: {
  users: RbacUserAccess[]
  roles: RbacRole[]
  permissions: PermissionDefinition[]
  onSave: (id: number, body: UserAccessPayload) => void
  saving: boolean
}): ReactNode {
  const [selectedId, setSelectedId] = useState<number | null>(users[0]?.userId ?? null)
  const selectedUser = users.find((item) => item.userId === selectedId)
  const [assignedRoles, setAssignedRoles] = useState<string[]>([])
  const [extraPermissions, setExtraPermissions] = useState<string[]>([])
  const [revokedPermissions, setRevokedPermissions] = useState<string[]>([])
  const [scopeOverride, setScopeOverride] = useState('')
  const [assignedSection, setAssignedSection] = useState('')
  const [clearSection, setClearSection] = useState(false)

  useEffect(() => {
    if (!users.some((item) => item.userId === selectedId)) setSelectedId(users[0]?.userId ?? null)
  }, [selectedId, users])

  useEffect(() => {
    if (!selectedUser) return
    setAssignedRoles(selectedUser.roles ?? [])
    setExtraPermissions(selectedUser.extraPermissions ?? [])
    setRevokedPermissions(selectedUser.revokedPermissions ?? [])
    setScopeOverride('')
    setAssignedSection('')
    setClearSection(false)
  }, [selectedUser])

  const save = () => {
    if (!selectedUser) return
    const body: UserAccessPayload = {
      assignedRoles,
      extraPermissions,
      revokedPermissions,
    }
    if (scopeOverride) body.scopeOverride = scopeOverride
    if (clearSection) body.assignedSection = ''
    else if (assignedSection.trim()) body.assignedSection = assignedSection.trim()
    onSave(selectedUser.userId, body)
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(15rem,0.7fr)_minmax(0,1.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle className="type-section-title">User accounts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {users.length === 0 ? <p className="type-caption text-muted-foreground">No users found.</p> : null}
          {users.map((item) => (
            <button
              key={item.userId}
              type="button"
              onClick={() => setSelectedId(item.userId)}
              aria-pressed={selectedId === item.userId}
              className={cn(
                'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                selectedId === item.userId ? 'border-primary/40 bg-primary/5' : 'border-transparent hover:bg-muted/70',
              )}
            >
              <span className="type-label block">{item.fullName || item.username}</span>
              <span className="type-caption block text-muted-foreground">{item.username}</span>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="type-section-title">User assignments</CardTitle>
        </CardHeader>
        <CardContent>
          {!selectedUser ? (
            <EmptyState title="No user selected" description="Select a user account to manage its roles and scope." />
          ) : (
            <div className="space-y-5">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="type-label">{selectedUser.fullName || selectedUser.username}</p>
                <p className="type-caption mt-1 text-muted-foreground">
                  Effective scope: {selectedUser.scope?.scopeLevel ?? 'Unknown'}
                  {selectedUser.scope?.campusName ? ` · ${selectedUser.scope.campusName}` : ''}
                  {selectedUser.scope?.section ? ` · ${selectedUser.scope.section}` : ''}
                </p>
              </div>

              <section className="space-y-2">
                <div>
                  <h3 className="type-label">Assigned roles</h3>
                  <p className="type-caption text-muted-foreground">Multiple roles are combined to calculate effective permissions.</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {roles.map((role) => (
                    <label key={role.id} htmlFor={`user-role-${role.id}`} className="flex items-center gap-2 rounded-md border border-border p-2.5">
                      <Checkbox
                        id={`user-role-${role.id}`}
                        checked={assignedRoles.includes(role.name)}
                        onCheckedChange={() => setAssignedRoles((current) => toggleSet(current, role.name))}
                      />
                      <span className="type-label">{role.name}</span>
                    </label>
                  ))}
                </div>
              </section>

              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField
                  label="Scope override"
                  value={scopeOverride}
                  onChange={setScopeOverride}
                  options={SCOPE_OPTIONS}
                  placeholder="No change"
                  emptyLabel="No change"
                  hint="The current API does not expose the saved override; leave unchanged unless intentionally setting a new one."
                />
                <TextField
                  label="Assigned section"
                  value={assignedSection}
                  onChange={(event) => setAssignedSection(event.target.value)}
                  disabled={clearSection}
                  hint="Leave blank to keep the current assignment."
                />
              </div>
              <label htmlFor="clear-assigned-section" className="flex items-center gap-2 type-caption text-muted-foreground">
                <Checkbox id="clear-assigned-section" checked={clearSection} onCheckedChange={(checked) => setClearSection(checked === true)} />
                Clear assigned section
              </label>

              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer type-label">Additional permissions ({extraPermissions.length})</summary>
                <PermissionSelection
                  className="mt-3"
                  idPrefix="user-extra"
                  permissions={permissions}
                  selected={extraPermissions}
                  onChange={(code) => setExtraPermissions((current) => toggleSet(current, code))}
                />
              </details>
              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer type-label">Revoked permissions ({revokedPermissions.length})</summary>
                <PermissionSelection
                  className="mt-3"
                  idPrefix="user-revoked"
                  permissions={permissions}
                  selected={revokedPermissions}
                  onChange={(code) => setRevokedPermissions((current) => toggleSet(current, code))}
                />
              </details>

              <Button type="button" onClick={save} disabled={saving}>
                <Save aria-hidden="true" />
                Save user access
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

const EMPTY_MENU: MenuPayload = {
  parentId: null,
  section: 'GENERAL',
  sectionOrder: 10,
  itemOrder: 10,
  itemKey: '',
  label: '',
  path: '',
  icon: '',
  badgeKey: '',
  requiredPermissions: [],
  active: true,
}

function MenusPanel({
  menus,
  permissions,
  onCreate,
  onUpdate,
  onDelete,
  onReorder,
  saving,
}: {
  menus: MenuRecord[]
  permissions: PermissionDefinition[]
  onCreate: (body: MenuPayload) => void
  onUpdate: (id: number, body: MenuPayload) => void
  onDelete: (id: number) => void
  onReorder: (updates: { id: number; parentId: number | null; section: string; sectionOrder: number; itemOrder: number }[]) => void
  saving: boolean
}): ReactNode {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<MenuPayload>(EMPTY_MENU)
  const sortedMenus = useMemo(
    () => [...menus].sort((a, b) => a.sectionOrder - b.sectionOrder || a.itemOrder - b.itemOrder || a.id - b.id),
    [menus],
  )
  const selectedMenu = menus.find((item) => item.id === selectedId)

  useEffect(() => {
    if (creating) return
    if (!menus.some((item) => item.id === selectedId)) setSelectedId(menus[0]?.id ?? null)
  }, [creating, menus, selectedId])

  useEffect(() => {
    if (creating) return
    if (!selectedMenu) return
    setForm({
      parentId: selectedMenu.parentId,
      section: selectedMenu.section,
      sectionOrder: selectedMenu.sectionOrder,
      itemOrder: selectedMenu.itemOrder,
      itemKey: selectedMenu.itemKey,
      label: selectedMenu.label,
      path: selectedMenu.path ?? '',
      icon: selectedMenu.icon ?? '',
      badgeKey: selectedMenu.badgeKey ?? '',
      requiredPermissions: selectedMenu.requiredPermissions ?? [],
      active: selectedMenu.active,
    })
  }, [creating, selectedMenu])

  const updateField = <K extends keyof MenuPayload,>(key: K, value: MenuPayload[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const startNew = () => {
    setSelectedId(null)
    setCreating(true)
    setForm({ ...EMPTY_MENU })
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    const body: MenuPayload = {
      ...form,
      section: form.section.trim().toUpperCase(),
      itemKey: form.itemKey.trim(),
      label: form.label.trim(),
      path: form.path?.trim() || null,
      icon: form.icon?.trim() || null,
      badgeKey: form.badgeKey?.trim() || null,
    }
    if (!body.itemKey || !body.label || !body.section) {
      toast.error('Section, item key, and label are required')
      return
    }
    if (body.path && (
      body.path !== body.path.trim()
      || !body.path.startsWith('/')
      || body.path.startsWith('//')
      || body.path.includes('\\')
    )) {
      toast.error('Menu routes must be internal paths beginning with a single slash.')
      return
    }
    if (creating) {
      onCreate(body)
      setCreating(false)
      return
    }
    if (selectedMenu) onUpdate(selectedMenu.id, body)
  }

  const move = (item: MenuRecord, direction: -1 | 1) => {
    const siblings = sortedMenus.filter((candidate) =>
      candidate.section === item.section && candidate.parentId === item.parentId,
    )
    const index = siblings.findIndex((candidate) => candidate.id === item.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= siblings.length) return
    const reordered = [...siblings]
    const moved = reordered[index]!
    reordered[index] = reordered[target]!
    reordered[target] = moved
    onReorder(reordered.map((entry, order) => ({
      id: entry.id,
      parentId: entry.parentId,
      section: entry.section,
      sectionOrder: entry.sectionOrder,
      itemOrder: (order + 1) * 10,
    })))
  }

  const topLevelParents = menus.filter((item) => item.parentId == null && item.id !== selectedId)

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.6fr)]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="type-section-title">Sidebar items</CardTitle>
          <Button type="button" size="sm" onClick={startNew}>
            <Plus aria-hidden="true" />
            Add item
          </Button>
        </CardHeader>
        <CardContent className="space-y-1">
          {sortedMenus.length === 0 ? <p className="type-caption text-muted-foreground">No menu items configured.</p> : null}
          {sortedMenus.map((item) => {
            const parent = item.parentId == null ? null : menus.find((candidate) => candidate.id === item.parentId)
            const siblings = sortedMenus.filter((candidate) =>
              candidate.section === item.section && candidate.parentId === item.parentId,
            )
            const position = siblings.findIndex((candidate) => candidate.id === item.id)
            return (
              <div
                key={item.id}
                className={cn(
                  'flex items-center gap-1 rounded-lg border px-2 py-2',
                  selectedId === item.id && !creating ? 'border-primary/40 bg-primary/5' : 'border-transparent',
                  parent && 'ml-4',
                )}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    setCreating(false)
                    setSelectedId(item.id)
                  }}
                  aria-pressed={selectedId === item.id && !creating}
                >
                  <span className="type-label block truncate">{item.label}</span>
                  <span className="type-caption block truncate text-muted-foreground">
                    {item.section}{parent ? ` · ${parent.label}` : ''}{item.active ? '' : ' · hidden'}
                  </span>
                </button>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${item.label} up`} disabled={saving || position <= 0} onClick={() => move(item, -1)}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${item.label} down`} disabled={saving || position === siblings.length - 1} onClick={() => move(item, 1)}>
                  <ArrowDown aria-hidden="true" />
                </Button>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="type-section-title">{creating ? 'Create menu item' : selectedMenu?.label ?? 'Select a menu item'}</CardTitle>
        </CardHeader>
        <CardContent>
          {!creating && !selectedMenu ? (
            <EmptyState title="No menu item selected" description="Choose a menu item or add one to configure the sidebar." />
          ) : (
            <form onSubmit={save} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Section" value={form.section} onChange={(event) => updateField('section', event.target.value)} required />
                <TextField label="Item key" value={form.itemKey} onChange={(event) => updateField('itemKey', event.target.value)} required />
                <TextField label="Label" value={form.label} onChange={(event) => updateField('label', event.target.value)} required />
                <TextField label="Route path" value={form.path ?? ''} onChange={(event) => updateField('path', event.target.value)} hint="Leave blank for a folder with sub-items." />
                <TextField label="Icon key" value={form.icon ?? ''} onChange={(event) => updateField('icon', event.target.value)} hint="Lucide icon identifier, e.g. users or wallet." />
                <TextField label="Badge key" value={form.badgeKey ?? ''} onChange={(event) => updateField('badgeKey', event.target.value)} hint="Optional; pendingApprovals is supported." />
                <SelectField
                  label="Parent menu"
                  value={form.parentId == null ? '' : String(form.parentId)}
                  onChange={(value) => updateField('parentId', value ? Number(value) : null)}
                  options={topLevelParents.map((item) => ({ value: String(item.id), label: item.label }))}
                  placeholder="Top-level item"
                  emptyLabel="Top-level item"
                />
                <div className="grid grid-cols-2 gap-3">
                  <TextField label="Section order" type="number" min={0} value={String(form.sectionOrder)} onChange={(event) => updateField('sectionOrder', Number(event.target.value) || 0)} />
                  <TextField label="Item order" type="number" min={0} value={String(form.itemOrder)} onChange={(event) => updateField('itemOrder', Number(event.target.value) || 0)} />
                </div>
              </div>
              <label htmlFor="menu-active" className="flex items-center gap-2 type-label">
                <Checkbox id="menu-active" checked={form.active} onCheckedChange={(checked) => updateField('active', checked === true)} />
                Show this menu item
              </label>
              <details className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer type-label">
                  Required permissions ({form.requiredPermissions.length})
                </summary>
                <p className="mt-1 type-caption text-muted-foreground">A menu item is visible when the user has any one of these permissions. Leave all unchecked to show it to every authenticated user.</p>
                <PermissionSelection
                  className="mt-3"
                  idPrefix="menu-required"
                  permissions={permissions}
                  selected={form.requiredPermissions}
                  onChange={(code) => updateField('requiredPermissions', toggleSet(form.requiredPermissions, code))}
                />
              </details>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  <Save aria-hidden="true" />
                  {creating ? 'Create menu item' : 'Save menu item'}
                </Button>
                {!creating && selectedMenu ? (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={saving}
                    onClick={() => {
                      if (window.confirm(`Delete ${selectedMenu.label} and its direct sub-items?`)) onDelete(selectedMenu.id)
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete item
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
