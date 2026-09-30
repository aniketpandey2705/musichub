import { create } from 'zustand'
import { authApi, User } from '../api/auth'

interface AuthState {
  user: User | null
  isLoading: boolean
  isInitialized: boolean
  login: (user: User) => void
  logout: () => Promise<void>
  checkSession: () => Promise<void>
  updateProfile: (profile: Partial<Pick<User, 'name' | 'username' | 'avatar_url' | 'bio'>>) => void
}

function loadSavedProfile(user: User): User {
  try {
    const saved = localStorage.getItem('user_profile')
    if (saved) {
      const parsed = JSON.parse(saved)
      return { ...user, ...parsed }
    }
  } catch (e) {
    console.error('Failed to load saved profile', e)
  }
  return user
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isInitialized: false,
  
  login: (user: User) => {
    if (user.token) {
      localStorage.setItem('auth_token', user.token)
    }
    const fullUser = loadSavedProfile(user)
    set({ user: fullUser, isInitialized: true, isLoading: false })
  },
  
  logout: async () => {
    try {
      await authApi.logout()
    } catch (e) {
      console.error('Logout error', e)
    } finally {
      localStorage.removeItem('auth_token')
      set({ user: null })
    }
  },
  
  checkSession: async () => {
    // Only check if we haven't already verified
    if (get().isInitialized) return
    
    set({ isLoading: true })
    try {
      const user = await authApi.getMe()
      const fullUser = loadSavedProfile(user)
      set({ user: fullUser, isInitialized: true, isLoading: false })
    } catch (e) {
      // 401 just means not logged in, but we can still load local profile if present
      const saved = localStorage.getItem('user_profile')
      if (saved) {
        try {
          const parsed = JSON.parse(saved)
          set({
            user: { id: 'local_user', email: 'user@audixel.app', ...parsed },
            isInitialized: true,
            isLoading: false
          })
          return
        } catch (err) {}
      }
      set({ user: null, isInitialized: true, isLoading: false })
    }
  },

  updateProfile: (profile) => {
    set((state) => {
      const baseUser: User = state.user || {
        id: 'local_user',
        email: 'user@audixel.app',
      }
      const updatedUser: User = { ...baseUser, ...profile }
      try {
        localStorage.setItem('user_profile', JSON.stringify({
          name: updatedUser.name,
          username: updatedUser.username,
          avatar_url: updatedUser.avatar_url,
          bio: updatedUser.bio,
        }))
      } catch (e) {
        console.error('Failed to save profile to localStorage', e)
      }
      return { user: updatedUser }
    })
  }
}))

// Handle 401 events globally to clear auth state
window.addEventListener('auth:unauthorized', () => {
  localStorage.removeItem('auth_token')
  useAuthStore.setState({ user: null })
})
