import { create } from 'zustand'
import { authApi, User } from '../api/auth'
import { refreshAccessToken } from '../api/client'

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

function saveCachedAuthUser(user: User) {
  try {
    localStorage.setItem('auth_user', JSON.stringify({ id: user.id, email: user.email }))
  } catch (e) {
    console.error('Failed to cache auth user', e)
  }
}

function loadCachedAuthUser(): User | null {
  try {
    const raw = localStorage.getItem('auth_user')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.id) return parsed as User
    }
  } catch {}
  return null
}

// Keep session alive proactively (every 45 minutes) while app is open
let refreshIntervalId: ReturnType<typeof setInterval> | null = null

function startSessionKeepAlive() {
  if (refreshIntervalId) return
  refreshIntervalId = setInterval(() => {
    if (localStorage.getItem('refresh_token')) {
      refreshAccessToken()
    }
  }, 45 * 60 * 1000)
}

function stopSessionKeepAlive() {
  if (refreshIntervalId) {
    clearInterval(refreshIntervalId)
    refreshIntervalId = null
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isInitialized: false,
  
  login: (user: User) => {
    if (user.token) {
      localStorage.setItem('auth_token', user.token)
    }
    if (user.refresh_token) {
      localStorage.setItem('refresh_token', user.refresh_token)
    }
    if (user.name || user.username) {
      try {
        const existing = JSON.parse(localStorage.getItem('user_profile') || '{}')
        localStorage.setItem('user_profile', JSON.stringify({
          ...existing,
          ...(user.name ? { name: user.name } : {}),
          ...(user.username ? { username: user.username } : {}),
        }))
      } catch {}
    }
    saveCachedAuthUser(user)
    startSessionKeepAlive()
    const fullUser = loadSavedProfile(user)
    set({ user: fullUser, isInitialized: true, isLoading: false })
  },
  
  logout: async () => {
    stopSessionKeepAlive()
    try {
      await authApi.logout()
    } catch (e) {
      console.error('Logout error', e)
    } finally {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('auth_user')
      set({ user: null })
    }
  },
  
  checkSession: async () => {
    if (get().isInitialized) return
    
    set({ isLoading: true })
    try {
      const user = await authApi.getMe()
      if (user.name || user.username || user.bio) {
        try {
          const existing = JSON.parse(localStorage.getItem('user_profile') || '{}')
          localStorage.setItem('user_profile', JSON.stringify({
            ...existing,
            ...(user.name ? { name: user.name } : {}),
            ...(user.username ? { username: user.username } : {}),
            ...(user.bio ? { bio: user.bio } : {}),
          }))
        } catch {}
      }
      saveCachedAuthUser(user)
      startSessionKeepAlive()
      const fullUser = loadSavedProfile(user)
      set({ user: fullUser, isInitialized: true, isLoading: false })
    } catch {
      // If tokens are still present (e.g. offline/backend restart), keep user signed in
      const hasTokens = Boolean(localStorage.getItem('auth_token') || localStorage.getItem('refresh_token'))
      if (hasTokens) {
        const cached = loadCachedAuthUser()
        if (cached) {
          startSessionKeepAlive()
          set({ user: loadSavedProfile(cached), isInitialized: true, isLoading: false })
          return
        }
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

    // Sync name, username, and bio to Supabase user_metadata via backend
    if (
      (profile.name !== undefined || profile.username !== undefined || profile.bio !== undefined) &&
      localStorage.getItem('auth_token')
    ) {
      authApi
        .updateProfile({
          ...(profile.name !== undefined ? { name: profile.name } : {}),
          ...(profile.username !== undefined ? { username: profile.username } : {}),
          ...(profile.bio !== undefined ? { bio: profile.bio } : {}),
        })
        .catch((err) => console.debug('Profile remote sync skipped/failed:', err))
    }
  }
}))

// Update cached user when token refreshes silently
window.addEventListener('auth:refreshed', (e: Event) => {
  const detail = (e as CustomEvent<User>).detail
  if (detail?.id) {
    saveCachedAuthUser(detail)
    const current = useAuthStore.getState().user
    if (!current) {
      useAuthStore.setState({ user: loadSavedProfile(detail), isInitialized: true, isLoading: false })
    }
  }
})

// Handle explicit invalid/revoked session events
window.addEventListener('auth:unauthorized', () => {
  stopSessionKeepAlive()
  localStorage.removeItem('auth_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('auth_user')
  useAuthStore.setState({ user: null })
})
