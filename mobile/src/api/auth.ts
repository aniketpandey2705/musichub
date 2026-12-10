import { apiClient } from './client'
import type { User } from '../types'

export interface AuthResponse {
  id: string
  email: string
  name?: string | null
  username?: string | null
  token: string
  refresh_token?: string | null
}

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),

  signup: (email: string, password: string, name?: string, username?: string) =>
    apiClient
      .post<AuthResponse>('/auth/signup', {
        email,
        password,
        ...(name ? { name } : {}),
        ...(username ? { username } : {}),
      })
      .then((r) => r.data),

  refresh: (refreshToken?: string) =>
    apiClient
      .post<AuthResponse>('/auth/refresh', { refresh_token: refreshToken })
      .then((r) => r.data),

  logout: () =>
    apiClient.post('/auth/logout').then((r) => r.data),

  getMe: () =>
    apiClient.get<User>('/auth/me').then((r) => r.data),

  updateProfile: (profile: { name?: string; username?: string; bio?: string }) =>
    apiClient.patch<User>('/auth/me/profile', profile).then((r) => r.data),

  resetData: () =>
    apiClient.delete('/auth/me/data').then((r) => r.data),

  deleteAccount: () =>
    apiClient.delete('/auth/me').then((r) => r.data),
}
