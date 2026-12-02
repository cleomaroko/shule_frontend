/**
 * Types mirroring the backend authentication contract exactly.
 * Source: `com.lyrt.shule.auth.AuthController`.
 */

/**
 * Role string as persisted on `users.role`. The backend stores this as a free
 * -form column (seeded with `ROLE_SUPER_ADMIN`) and does *not* encode it into the
 * JWT, so it is kept as a plain string rather than a speculative union.
 */
export type UserRole = string

export interface AccessScope {
  scopeLevel: string
  campusId?: number | null
  campusName?: string | null
  department?: string | null
  section?: string | null
  assignedClassIds?: number[]
  assignedClassNames?: string[]
}

export interface AccessMenuItem {
  id: number
  key: string
  label: string
  path?: string | null
  icon?: string | null
  badgeKey?: string | null
  children: AccessMenuItem[]
}

export interface AccessMenuSection {
  section: string
  items: AccessMenuItem[]
}

/** Access fields returned by login and `GET /api/rbac/my-access`. */
export interface AccessProfile {
  userId?: number
  username: string
  email?: string | null
  fullName?: string
  roles?: string[]
  normalizedRoles?: string[]
  permissions?: string[]
  scope?: AccessScope
  menu?: AccessMenuSection[]
}

/** User identity and the resolved access profile for the current session. */
export interface AuthenticatedUser {
  username: string
  role: UserRole
  /**
   * Account email from login. Visitor alerts are published to the staff work
   * email, which the backend matches against this value or the username.
   */
  email?: string
  userId?: number
  fullName?: string
  roles?: string[]
  normalizedRoles?: string[]
  permissions?: string[]
  scope?: AccessScope
  menu?: AccessMenuSection[]
}

/** `data` payload of a successful `POST /api/auth/login`. */
export interface LoginResponseData extends AccessProfile {
  token: string
  role: UserRole
}

/** Request body for `POST /api/auth/login`. */
export interface LoginRequest {
  username: string
  password: string
}

/** Request body for `POST /api/auth/forgot-password`. */
export interface ForgotPasswordRequest {
  email: string
}

/**
 * Request body for `POST /api/auth/reset-password`.
 *
 * `confirmPassword` is required: the controller compares it against
 * `newPassword` before doing anything else, so omitting it fails the request.
 */
export interface ResetPasswordRequest {
  email: string
  code: string
  newPassword: string
  confirmPassword: string
}

/** A persisted, client-side session. */
export interface Session {
  token: string
  user: AuthenticatedUser
  /** Absolute expiry from the JWT `exp` claim, or `null` if unbounded. */
  expiresAt: number | null
}

export type AuthStatus = 'initialising' | 'authenticated' | 'unauthenticated'

/** Why a session ended — drives the message shown on the login screen. */
export type LogoutReason = 'user' | 'expired'
