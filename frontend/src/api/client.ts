import axios from 'axios'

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

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      window.dispatchEvent(new Event('auth:unauthorized'))
    }
    const message =
      err.response?.data?.error?.message ??
      err.response?.data?.detail ??
      err.message ??
      'Unknown error'
    return Promise.reject(new Error(String(message)))
  }
)

