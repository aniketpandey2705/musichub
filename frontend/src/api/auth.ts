import { apiClient } from './client'

export interface ProfileSong {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration?: number
}

export interface User {
  id: string | number
  email: string
  created_at?: string
  token?: string
  refresh_token?: string
  name?: string
  username?: string
  avatar_url?: string
  bio?: string
  profile_song?: ProfileSong | null
}

export const authApi = {
  async signup(email: string, password: string, name?: string, username?: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/signup', {
      email,
      password,
      ...(name ? { name } : {}),
      ...(username ? { username } : {}),
    })
    return data
  },
  
  async login(email: string, password: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/login', { email, password })
    return data
  },

  async refresh(refreshToken?: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/refresh', {
      refresh_token: refreshToken ?? localStorage.getItem('refresh_token') ?? undefined,
    })
    return data
  },
  
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout')
  },
  
  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me')
    return data
  },

  async updateProfile(profile: { name?: string; username?: string; bio?: string }): Promise<User> {
    const { data } = await apiClient.patch<User>('/auth/me/profile', profile)
    return data
  },
  
  async deleteAccount(): Promise<void> {
    await apiClient.delete('/auth/me')
  },

  async resetData(): Promise<void> {
    await apiClient.delete('/auth/me/data')
  }
}
