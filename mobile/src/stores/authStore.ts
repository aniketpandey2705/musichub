import { create } from 'zustand'
import { authApi } from '../api/auth'
import { onUnauthorized } from '../api/client'
import {
  saveToken,
  getToken,
  deleteToken,
  saveRefreshToken,
  getRefreshToken,
  deleteRefreshToken,
} from '../utils/secureStore'
import type { User } from '../types'

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  isInitialized: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string, name?: string, username?: string) => Promise<void>
  updateProfile: (profile: { name?: string; username?: string; bio?: string }) => Promise<void>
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
    if (data.refresh_token) {
      await saveRefreshToken(data.refresh_token)
    }
    set({
      user: {
        id: data.id,
        email: data.email,
        name: data.name ?? null,
        username: data.username ?? null,
      },
      token: data.token,
    })
  },

  signup: async (email, password, name, username) => {
    const data = await authApi.signup(email, password, name, username)
    await saveToken(data.token)
    if (data.refresh_token) {
      await saveRefreshToken(data.refresh_token)
    }
    set({
      user: {
        id: data.id,
        email: data.email,
        name: data.name ?? null,
        username: data.username ?? null,
      },
      token: data.token,
    })
  },

  updateProfile: async (profile) => {
    const updated = await authApi.updateProfile(profile)
    set((state) => ({
      user: state.user
        ? {
            ...state.user,
            name: updated.name ?? state.user.name ?? null,
            username: updated.username ?? state.user.username ?? null,
            bio: updated.bio ?? state.user.bio ?? null,
          }
        : state.user,
    }))
  },

  logout: async () => {
    try {
      await authApi.logout()
    } catch {
      // ignore backend error — clear local state regardless
    }
    await deleteToken()
    await deleteRefreshToken()
    set({ user: null, token: null })
  },

  initialize: async () => {
    if (get().isInitialized) return
    set({ isLoading: true })
    try {
      const token = await getToken()
      const refreshToken = await getRefreshToken()
      if (token || refreshToken) {
        // Validate (and auto-refresh on 401 via client.ts interceptor)
        const user = await authApi.getMe()
        const latestToken = await getToken()
        set({ user, token: latestToken, isInitialized: true, isLoading: false })
      } else {
        set({ user: null, token: null, isInitialized: true, isLoading: false })
      }
    } catch {
      // Only wipe tokens if they were already cleared by an explicit 401 refresh failure
      const remainingToken = await getToken()
      const remainingRefresh = await getRefreshToken()
      if (!remainingToken && !remainingRefresh) {
        set({ user: null, token: null, isInitialized: true, isLoading: false })
      } else {
        // Transient network / cold-start error: keep user state non-destructive
        set({ isInitialized: true, isLoading: false })
      }
    }
  },
}))

onUnauthorized(() => {
  useAuthStore.setState({ user: null, token: null })
})
