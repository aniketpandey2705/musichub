export const ERROR_MESSAGES = {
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
} as const

export type ApiErrorCode = keyof typeof ERROR_MESSAGES

export class ApiError extends Error {
  code: ApiErrorCode | string
  retryable: boolean
  correlationId?: string

  constructor(message: string, code: ApiErrorCode | string, retryable: boolean, correlationId?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.retryable = retryable
    this.correlationId = correlationId
  }
}
