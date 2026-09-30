import { apiClient } from './client'

export interface User {
  id: string | number
  email: string
  created_at?: string
  token?: string
  name?: string
  username?: string
  avatar_url?: string
  bio?: string
}

export const authApi = {
  async signup(email: string, password: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/signup', { email, password })
    return data
  },
  
  async login(email: string, password: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/login', { email, password })
    return data
  },
  
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout')
  },
  
  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me')
    return data
  },
  
  async deleteAccount(): Promise<void> {
    await apiClient.delete('/auth/me')
  },

  async resetData(): Promise<void> {
    await apiClient.delete('/auth/me/data')
  }
}
