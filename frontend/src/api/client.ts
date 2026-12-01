import axios, { type AxiosRequestConfig } from 'axios'

const rawBase = import.meta.env.VITE_API_BASE_URL ?? ''
export const baseURL = rawBase ? `${rawBase.replace(/\/+$/, '')}/api/v1` : '/api/v1'

export const apiClient = axios.create({
  baseURL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Single-flight refresh promise so concurrent 401s share one refresh request
let refreshPromise: Promise<string | null> | null = null

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const refreshToken = localStorage.getItem('refresh_token')
    try {
      const { data } = await axios.post<{
        id: string
        email: string
        token: string
        refresh_token?: string
      }>(
        `${baseURL}/auth/refresh`,
        refreshToken ? { refresh_token: refreshToken } : {},
        { withCredentials: true, timeout: 15_000 }
      )

      if (data?.token) {
        localStorage.setItem('auth_token', data.token)
        if (data.refresh_token) {
          localStorage.setItem('refresh_token', data.refresh_token)
        }
        window.dispatchEvent(new CustomEvent('auth:refreshed', { detail: data }))
        return data.token
      }
      return null
    } catch (err: any) {
      const status = err?.response?.status
      // Only log out if the server explicitly rejected the refresh token (401/400/403).
      // Transient network errors / 5xx / timeouts must NOT kick the user out.
      if (status === 401 || status === 400 || status === 403) {
        window.dispatchEvent(new Event('auth:unauthorized'))
      }
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

interface RetryableConfig extends AxiosRequestConfig {
  _retry?: boolean
}

apiClient.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config as RetryableConfig | undefined
    const status = err.response?.status
    const url = originalRequest?.url ?? ''

    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout')

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      const newToken = await refreshAccessToken()
      if (newToken) {
        originalRequest.headers = {
          ...originalRequest.headers,
          Authorization: `Bearer ${newToken}`,
        }
        return apiClient(originalRequest)
      }
    }

    const message =
      err.response?.data?.error?.message ??
      err.response?.data?.detail ??
      err.message ??
      'Unknown error'
    return Promise.reject(new Error(String(message)))
  }
)
