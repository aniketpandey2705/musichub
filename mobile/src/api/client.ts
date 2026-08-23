/**
 * Axios client for the MusicHub backend.
 *
 * Base URL comes from app.json / environment — see README.md for how to
 * set EXPO_PUBLIC_API_BASE_URL for your local machine's LAN IP when testing
 * with Expo Go on a physical device.
 *
 * Auth: the mobile app sends a JWT as `Authorization: Bearer <token>` (stored
 * in expo-secure-store). Cookie-based session is not used on mobile.
 */
import axios from 'axios'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { getToken } from '../utils/secureStore'

function getLocalIp(): string {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL
  }
  // Infer computer LAN IP automatically from Expo packager hostUri
  const hostUri = Constants.expoConfig?.hostUri || (Constants.manifest as any)?.debuggerHost
  if (hostUri) {
    const ip = hostUri.split(':')[0]
    if (ip) {
      return `http://${ip}:8000`
    }
  }
  // Android emulator loopback fallback
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000'
  }
  return 'http://localhost:8000'
}

const rawBase = getLocalIp()
const BASE_URL = rawBase.replace(/\/+$/, '') + '/api/v1'

console.log(`[API CLIENT INITIALIZED] BASE_URL = ${BASE_URL}`)

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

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

// Normalise error messages & log response
apiClient.interceptors.response.use(
  (res) => {
    console.log(`[API RESPONSE SUCCESS] ${res.status} <- ${res.config.url}`)
    return res
  },
  (err) => {
    console.log(`[API RESPONSE ERROR] ${err.message} (Code: ${err.code}) <- ${err.config?.url}`)
    const message =
      err.response?.data?.detail ?? err.message ?? 'Unknown error'
    return Promise.reject(new Error(String(message)))
  }
)
