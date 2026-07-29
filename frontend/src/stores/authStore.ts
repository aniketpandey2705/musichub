import { create } from 'zustand'
import { authApi, User } from '../api/auth'

interface AuthState {
  user: User | null
  isLoading: boolean
  isInitialized: boolean
  login: (user: User) => void
  logout: () => Promise<void>
  checkSession: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isInitialized: false,
  
  login: (user: User) => {
    set({ user, isInitialized: true, isLoading: false })
  },
  
  logout: async () => {
    try {
      await authApi.logout()
    } catch (e) {
      console.error('Logout error', e)
    } finally {
      set({ user: null })
    }
  },
  
  checkSession: async () => {
    // Only check if we haven't already verified
    if (get().isInitialized) return
    
    set({ isLoading: true })
    try {
      const user = await authApi.getMe()
      set({ user, isInitialized: true, isLoading: false })
    } catch (e) {
      // 401 just means not logged in, no big deal
      set({ user: null, isInitialized: true, isLoading: false })
    }
  }
}))

// Handle 401 events globally to clear auth state
window.addEventListener('auth:unauthorized', () => {
  useAuthStore.setState({ user: null })
})
