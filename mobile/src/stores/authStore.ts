import { create } from 'zustand'
import { authApi } from '../api/auth'
import { saveToken, getToken, deleteToken } from '../utils/secureStore'
import type { User } from '../types'

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  isInitialized: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  initialize: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isInitialized: false,

  login: async (email, password) => {
    const data = await authApi.login(email, password)
    await saveToken(data.token)
    set({ user: { id: data.id, email: data.email }, token: data.token })
  },

  signup: async (email, password) => {
    const data = await authApi.signup(email, password)
    await saveToken(data.token)
    set({ user: { id: data.id, email: data.email }, token: data.token })
  },

  logout: async () => {
    try {
      await authApi.logout()
    } catch {
      // ignore backend error — clear local state regardless
    }
    await deleteToken()
    set({ user: null, token: null })
  },

  initialize: async () => {
    if (get().isInitialized) return
    set({ isLoading: true })
    try {
      const token = await getToken()
      if (token) {
        // Token exists — validate with the backend
        const user = await authApi.getMe()
        set({ user, token, isInitialized: true, isLoading: false })
      } else {
        set({ user: null, token: null, isInitialized: true, isLoading: false })
      }
    } catch {
      // Token stale or backend unreachable
      await deleteToken()
      set({ user: null, token: null, isInitialized: true, isLoading: false })
    }
  },
}))
