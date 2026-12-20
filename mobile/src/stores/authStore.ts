import { create } from 'zustand'
import { authApi } from '../api/auth'
import { clearTokens, getToken, setUnauthorizedHandler } from '../api/client'
import type { User } from '../types'

interface AuthState {
  user: User | null
  isReady: boolean
  hydrate: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  signup: (payload: { name: string; username: string; email: string; password: string }) => Promise<void>
  updateProfile: (payload: { name?: string; username?: string; bio?: string }) => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => {
  setUnauthorizedHandler(() => {
    set({ user: null, isReady: true })
  })

  return {
    user: null,
    isReady: false,

    hydrate: async () => {
      const token = getToken()
      if (!token) {
        set({ user: null, isReady: true })
        return
      }
      try {
        const user = await authApi.me()
        set({ user, isReady: true })
      } catch {
        clearTokens()
        set({ user: null, isReady: true })
      }
    },

    login: async (email, password) => {
      const user = await authApi.login(email, password)
      set({ user, isReady: true })
    },

    signup: async (payload) => {
      const user = await authApi.signup(payload)
      if (user) {
        set({ user, isReady: true })
      }
    },

    updateProfile: async (payload) => {
      const user = await authApi.updateProfile(payload)
      set({ user })
    },

    logout: async () => {
      await authApi.logout()
      set({ user: null })
    },
  }
})
