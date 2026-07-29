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
import { getToken } from '../utils/secureStore'

// Fallback to localhost for the Metro bundler's dev environment (simulator).
// Physical devices MUST set EXPO_PUBLIC_API_BASE_URL to the LAN IP.
const BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000') + '/api/v1'

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

// Inject the Bearer token before every request
apiClient.interceptors.request.use(async (config) => {
  const token = await getToken()
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

// Normalise error messages
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err.response?.data?.detail ?? err.message ?? 'Unknown error'
    return Promise.reject(new Error(String(message)))
  }
)
