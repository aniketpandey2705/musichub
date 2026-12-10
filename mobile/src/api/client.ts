/**
 * Axios client for the MusicHub backend.
 *
 * Base URL comes from EXPO_PUBLIC_API_BASE_URL in mobile/.env, or automatically
 * infers the computer's LAN IP from Expo packager hostUri for local dev.
 *
 * Auth: sends `Authorization: Bearer <token>` (stored in expo-secure-store)
 * and transparently refreshes expired access tokens via `/auth/refresh`.
 */
import axios, { type AxiosRequestConfig } from 'axios'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import {
  getToken,
  saveToken,
  deleteToken,
  getRefreshToken,
  saveRefreshToken,
  deleteRefreshToken,
} from '../utils/secureStore'

function getApiOrigin(): string {
  const hostUri = Constants.expoConfig?.hostUri || (Constants.manifest as any)?.debuggerHost
  const lanIp = hostUri ? hostUri.split(':')[0] : null

  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim()
  if (envUrl) {
    // On a physical device, "localhost" points to the phone itself — swap to PC's LAN IP if available
    if (lanIp && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envUrl)) {
      return envUrl.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)/i, `$1${lanIp}`)
    }
    return envUrl
  }

  if (lanIp) {
    return `http://${lanIp}:8000`
  }
  return 'https://musichub-backend-7kuk.onrender.com'
}

const rawBase = getApiOrigin()
const BASE_URL = rawBase.replace(/\/+$/, '') + '/api/v1'

console.log(`[API CLIENT INITIALIZED] BASE_URL = ${BASE_URL}`)

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

// Listener for forced sign-out when refresh token is rejected
type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

function notifyUnauthorized() {
  unauthorizedListeners.forEach((fn) => {
    try {
      fn()
    } catch {}
  })
}

let refreshPromise: Promise<string | null> | null = null

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const refreshToken = await getRefreshToken()
    if (!refreshToken) {
      await deleteToken()
      notifyUnauthorized()
      return null
    }

    try {
      const { data } = await axios.post<{
        token: string
        refresh_token?: string
      }>(
        `${BASE_URL}/auth/refresh`,
        { refresh_token: refreshToken },
        { timeout: 15_000 }
      )

      if (data?.token) {
        await saveToken(data.token)
        if (data.refresh_token) {
          await saveRefreshToken(data.refresh_token)
        }
        return data.token
      }
      return null
    } catch (err: any) {
      const status = err?.response?.status
      if (status === 401 || status === 400 || status === 403) {
        await deleteToken()
        await deleteRefreshToken()
        notifyUnauthorized()
      }
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

// Inject the Bearer token before every request and log URL
apiClient.interceptors.request.use(async (config) => {
  const fullUrl = `${config.baseURL || ''}${config.url || ''}`
  console.log(`[API REQUEST] ${config.method?.toUpperCase()} -> ${fullUrl}`)
  const token = await getToken()
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

interface RetryableConfig extends AxiosRequestConfig {
  _retry?: boolean
}

// Auto-refresh on 401, normalise error messages & log response
apiClient.interceptors.response.use(
  (res) => {
    console.log(`[API RESPONSE SUCCESS] ${res.status} <- ${res.config.url}`)
    return res
  },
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

    console.log(`[API RESPONSE ERROR] ${err.message} (Code: ${err.code}) <- ${err.config?.url}`)
    const message =
      err.response?.data?.error?.message ??
      err.response?.data?.detail ??
      err.message ??
      'Unknown error'
    return Promise.reject(new Error(String(message)))
  }
)
