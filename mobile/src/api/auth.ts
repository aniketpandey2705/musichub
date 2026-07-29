import { apiClient } from './client'
import type { User } from '../types'

export interface AuthResponse {
  id: number
  email: string
  token: string
}

export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<AuthResponse>('/auth/login', { email, password }).then((r) => r.data),

  signup: (email: string, password: string) =>
    apiClient.post<AuthResponse>('/auth/signup', { email, password }).then((r) => r.data),

  logout: () =>
    apiClient.post('/auth/logout').then((r) => r.data),

  getMe: () =>
    apiClient.get<User>('/auth/me').then((r) => r.data),
}
