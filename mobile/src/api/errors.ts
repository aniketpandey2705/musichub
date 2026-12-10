import type { ComponentProps } from 'react'
import { MaterialIcons } from '@expo/vector-icons'

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_AUTHENTICATED: 'NOT_AUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  BOT_DETECTED: 'BOT_DETECTED',
  SOURCE_UNAVAILABLE: 'SOURCE_UNAVAILABLE',
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNKNOWN_SOURCE_ERROR: 'UNKNOWN_SOURCE_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  AUTH_EXPIRED: 'AUTH_EXPIRED',
  SOURCE_PARSE_ERROR: 'SOURCE_PARSE_ERROR',
} as const

export type ApiErrorCode = keyof typeof ERROR_CODES

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  VALIDATION_ERROR: 'Some request fields are invalid.',
  NOT_AUTHENTICATED: 'Please sign in to continue.',
  FORBIDDEN: 'You do not have permission to do that.',
  NOT_FOUND: 'The requested item was not found.',
  CONFLICT: 'This request conflicts with the current state.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
  BOT_DETECTED: "We're having trouble reaching this source right now. Trying again shortly.",
  SOURCE_UNAVAILABLE: 'This track is unavailable. Try another result.',
  NETWORK_ERROR: 'The network request failed. Check your connection and try again.',
  UNKNOWN_SOURCE_ERROR: 'The source returned an unexpected error. Try again shortly.',
  INTERNAL_ERROR: 'Something went wrong. Please try again.',
  AUTH_EXPIRED: 'Session expired. Please sign in again.',
  SOURCE_PARSE_ERROR: 'Failed to parse source response structure.',
}

export class AppError extends Error {
  code: ApiErrorCode | string
  retryable: boolean
  correlationId?: string

  constructor(message: string, code: ApiErrorCode | string, retryable: boolean, correlationId?: string) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.retryable = retryable
    this.correlationId = correlationId
  }
}

export const ApiError = AppError

export type ErrorAction = 'retry' | 'skip' | 'remove' | 'sign-in' | 'dismiss' | 'none'

export interface ErrorUi {
  title: string
  message: string
  icon: ComponentProps<typeof MaterialIcons>['name']
  action: ErrorAction
  calming?: boolean
}

export const ERROR_UI: Record<ApiErrorCode, ErrorUi> = {
  VALIDATION_ERROR: {
    title: 'Check the details',
    message: ERROR_MESSAGES.VALIDATION_ERROR,
    icon: 'rule',
    action: 'dismiss',
  },
  NOT_AUTHENTICATED: {
    title: 'Sign in needed',
    message: ERROR_MESSAGES.NOT_AUTHENTICATED,
    icon: 'lock',
    action: 'sign-in',
  },
  FORBIDDEN: {
    title: 'Not allowed',
    message: ERROR_MESSAGES.FORBIDDEN,
    icon: 'block',
    action: 'dismiss',
  },
  NOT_FOUND: {
    title: 'Not found',
    message: ERROR_MESSAGES.NOT_FOUND,
    icon: 'search-off',
    action: 'dismiss',
  },
  CONFLICT: {
    title: 'Already exists',
    message: ERROR_MESSAGES.CONFLICT,
    icon: 'info',
    action: 'dismiss',
  },
  RATE_LIMITED: {
    title: 'Catching up',
    message: 'Too many requests right now. Retrying automatically.',
    icon: 'hourglass-top',
    action: 'retry',
    calming: true,
  },
  BOT_DETECTED: {
    title: 'Still trying',
    message: "Having trouble reaching this track right now. Retrying automatically.",
    icon: 'sync',
    action: 'retry',
    calming: true,
  },
  SOURCE_UNAVAILABLE: {
    title: 'Track unavailable',
    message: "This track isn't available anymore.",
    icon: 'music-off',
    action: 'remove',
  },
  NETWORK_ERROR: {
    title: 'Connection issue',
    message: "You're offline or the connection is unstable.",
    icon: 'wifi-off',
    action: 'retry',
  },
  UNKNOWN_SOURCE_ERROR: {
    title: "Couldn't play this",
    message: 'Something went wrong reaching the source. Try again shortly.',
    icon: 'error-outline',
    action: 'retry',
  },
  INTERNAL_ERROR: {
    title: 'Something went wrong',
    message: ERROR_MESSAGES.INTERNAL_ERROR,
    icon: 'error-outline',
    action: 'retry',
  },
  AUTH_EXPIRED: {
    title: 'Session expired',
    message: ERROR_MESSAGES.AUTH_EXPIRED,
    icon: 'lock',
    action: 'sign-in',
  },
  SOURCE_PARSE_ERROR: {
    title: "Couldn't load track",
    message: ERROR_MESSAGES.SOURCE_PARSE_ERROR,
    icon: 'error-outline',
    action: 'retry',
  },
}

const AUTO_RETRY_CODES = new Set<string>(['BOT_DETECTED', 'RATE_LIMITED'])

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError || (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    'retryable' in error
  )
}

export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error as AppError
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.'
  return new AppError(message, 'INTERNAL_ERROR', true)
}

export function getErrorUi(error: unknown): ErrorUi {
  const appError = toAppError(error)
  return ERROR_UI[appError.code as ApiErrorCode] ?? ERROR_UI.INTERNAL_ERROR
}

export function userMessageFor(error: unknown): string {
  return getErrorUi(error).message
}

export function shouldAutoRetry(error: unknown): boolean {
  const appError = toAppError(error)
  return appError.retryable && AUTO_RETRY_CODES.has(appError.code)
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const appError = toAppError(error)
  return appError.retryable && failureCount < 2
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 800,
): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      if (!shouldAutoRetry(error) || attempt === attempts - 1) break
      const jitter = Math.floor(Math.random() * 250)
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt + jitter))
    }
  }
  throw lastError
}
