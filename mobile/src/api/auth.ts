import { apiClient, clearTokens, saveRefreshToken, saveToken } from './client'
import type { User } from '../types'

export const authApi = {
  login: async (email: string, password: string): Promise<User> => {
    const { data } = await apiClient.post<any>('/auth/login', { email, password })
    const token = data?.token || data?.access_token
    const refreshToken = data?.refresh_token
    if (token) saveToken(token)
    if (refreshToken) saveRefreshToken(refreshToken)
    return (data?.user ?? data) as User
  },
  signup: async (payload: { name: string; username: string; email: string; password: string }): Promise<User | null> => {
    const { data } = await apiClient.post<any>('/auth/signup', payload)
    const token = data?.token || data?.access_token
    const refreshToken = data?.refresh_token
    if (token) saveToken(token)
    if (refreshToken) saveRefreshToken(refreshToken)
    const user = data?.user ?? (data?.id || data?.email ? data : null)
    return user as User | null
  },
  me: () => apiClient.get<User>('/auth/me').then((r) => r.data),
  updateProfile: (payload: { name?: string; username?: string; bio?: string }) =>
    apiClient.patch<User>('/auth/me/profile', payload).then((r) => r.data),
  logout: async () => {
    try {
      await apiClient.post('/auth/logout')
    } catch {}
    clearTokens()
  },
}
