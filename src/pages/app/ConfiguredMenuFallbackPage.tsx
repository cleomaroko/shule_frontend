import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

import type { AccessMenuItem } from '@/auth/auth.types'
import { useAuth } from '@/auth/useAuth'
import { ErrorState, PageHeader } from '@/components/feedback/PageStates'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

function findMenuItem(items: AccessMenuItem[], pathname: string): AccessMenuItem | null {
  for (const item of items) {
    if (item.path?.split('?')[0] === pathname) return item
    const child = findMenuItem(item.children, pathname)
    if (child) return child
  }
  return null
}

export function ConfiguredMenuFallbackPage(): ReactNode {
  const { user } = useAuth()
  const location = useLocation()
  const menuItem = user?.menu
    ?.flatMap((section) => section.items)
    .map((item) => findMenuItem([item], location.pathname))
    .find((item) => item !== null) ?? null
  const title = menuItem?.label ?? 'Page not found'
  useDocumentTitle(title)

  if (!menuItem) {
    return <ErrorState title="Page not found" message={`No page is registered for ${location.pathname}.`} />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description="This destination is present in the database-driven menu." />
      <ErrorState
        title="Page not available yet"
        message="The menu entry is configured, but this frontend does not have a page wired to its route. Update the menu path in Roles & Access or implement the corresponding module."
      />
    </div>
  )
}
