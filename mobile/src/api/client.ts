import axios, { type AxiosRequestConfig } from 'axios'

const API_URL_STORAGE_KEY = 'audixel_api_base_url'
const DEFAULT_ORIGIN =
  (import.meta as any).env?.EXPO_PUBLIC_API_BASE_URL ||
  (import.meta as any).env?.VITE_API_BASE_URL ||
  'https://musichub-backend-7kuk.onrender.com'

export function getApiOrigin(): string {
  try {
    const saved = localStorage.getItem(API_URL_STORAGE_KEY)?.trim()
    if (saved) return saved.replace(/\/+$/, '')
  } catch {}
  if ((import.meta as any).env?.DEV) {
    return ''
  }
  return String(DEFAULT_ORIGIN).replace(/\/+$/, '')
}

export function setApiOrigin(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, '')
  if (cleaned) {
    localStorage.setItem(API_URL_STORAGE_KEY, cleaned)
  } else {
    localStorage.removeItem(API_URL_STORAGE_KEY)
  }
  apiClient.defaults.baseURL = getApiOrigin() + '/api/v1'
  return getApiOrigin()
}

export const TOKEN_KEY = 'audixel_access_token'
export const REFRESH_KEY = 'audixel_refresh_token'

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}
export function saveToken(t: string): void {
  try { localStorage.setItem(TOKEN_KEY, t) } catch {}
}
export function getRefreshToken(): string | null {
  try { return localStorage.getItem(REFRESH_KEY) } catch { return null }
}
export function saveRefreshToken(t: string): void {
  try { localStorage.setItem(REFRESH_KEY, t) } catch {}
}
export function clearTokens(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_KEY)
  } catch {}
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

export const apiClient = axios.create({
  baseURL: getApiOrigin() + '/api/v1',
  timeout: 45_000,
})

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    const rt = getRefreshToken()
    if (!rt) {
      clearTokens()
      onUnauthorized?.()
      return null
    }
    try {
      const { data } = await axios.post<{ token: string; refresh_token?: string }>(
        `${getApiOrigin()}/api/v1/auth/refresh`,
        { refresh_token: rt },
        { timeout: 15_000 }
      )
      if (data?.token) {
        saveToken(data.token)
        if (data.refresh_token) saveRefreshToken(data.refresh_token)
        return data.token
      }
      return null
    } catch (err: any) {
      const status = err?.response?.status
      if (status === 401 || status === 400 || status === 403) {
        clearTokens()
        onUnauthorized?.()
      }
      return null
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

interface RetryConfig extends AxiosRequestConfig {
  _retry?: boolean
}

apiClient.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config as RetryConfig | undefined
    const status = err.response?.status
    const url = original?.url ?? ''
    const isAuth =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('/auth/refresh')

    if (status === 401 && original && !original._retry && !isAuth) {
      original._retry = true
      const newToken = await refreshAccessToken()
      if (newToken) {
        original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` }
        return apiClient(original)
      }
    }
    return Promise.reject(err)
  }
)
