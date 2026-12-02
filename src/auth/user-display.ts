import type { AuthenticatedUser, UserRole } from '@/auth/auth.types'

/**
 * Presentation helpers for the identity and access profile returned by auth.
 */

/**
 * Turns a Spring-style authority into a readable label,
 * e.g. `ROLE_SUPER_ADMIN` → `Super Admin`.
 */
export function formatRoleLabel(role: UserRole): string {
  const cleaned = role.replace(/^ROLE_/i, '').replace(/[_-]+/g, ' ').trim()
  if (!cleaned) return 'Member'

  return cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * A short name for greetings. Prefer the backend profile, then fall back to
 * the first username token (`jane.doe` → `Jane`).
 */
export function getGreetingName(user: AuthenticatedUser): string {
  const displayName = user.fullName?.trim() || user.username
  const token = displayName.split(/[\s._@-]+/).find(Boolean)
  if (!token) return displayName

  return token.charAt(0).toUpperCase() + token.slice(1)
}

/**
 * Derives up to two initials from the profile name, falling back to username.
 * Handles separators (`Jane Doe` → `JD`) and single tokens (`mgaschool` → `MG`).
 */
export function getUserInitials(user: AuthenticatedUser): string {
  const displayName = user.fullName?.trim() || user.username
  const tokens = displayName.split(/[\s._@-]+/).filter(Boolean)

  if (tokens.length === 0) return '?'
  if (tokens.length === 1) return tokens[0]!.slice(0, 2).toUpperCase()

  return `${tokens[0]!.charAt(0)}${tokens[1]!.charAt(0)}`.toUpperCase()
}
