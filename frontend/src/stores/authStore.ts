import { create } from 'zustand'
import { authApi, User } from '../api/auth'
import { isTokenExpiringSoon, refreshAccessToken } from '../api/client'

interface AuthState {
  user: User | null
  isLoading: boolean
  isInitialized: boolean
  login: (user: User) => void
  logout: () => Promise<void>
  checkSession: () => Promise<void>
  updateProfile: (profile: Partial<Pick<User, 'name' | 'username' | 'avatar_url' | 'bio' | 'profile_song'>>) => Promise<void>
}

function loadSavedProfile(user: User): User {
  const sanitized: User = {
    ...user,
    name: user.name ?? undefined,
    username: user.username ?? undefined,
    bio: user.bio ?? undefined,
    avatar_url: user.avatar_url ?? undefined,
    profile_song: user.profile_song ?? undefined,
  }
  try {
    const saved = localStorage.getItem('user_profile')
    if (saved) {
      const parsed = JSON.parse(saved)
      return { ...sanitized, ...parsed }
    }
  } catch (e) {
    console.error('Failed to load saved profile', e)
  }
  return sanitized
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

// Keep session alive proactively (every 30 minutes) and on wake/focus
let refreshIntervalId: ReturnType<typeof setInterval> | null = null
let wakeListenerAttached = false

function trySilentRefresh() {
  if (localStorage.getItem('refresh_token')) {
    refreshAccessToken().catch(() => {})
  }
}

function handleWakeOrOnline() {
  if (document.visibilityState === 'visible') {
    trySilentRefresh()
  }
}

function startSessionKeepAlive() {
  if (!refreshIntervalId) {
    refreshIntervalId = setInterval(trySilentRefresh, 30 * 60 * 1000)
  }
  if (!wakeListenerAttached) {
    wakeListenerAttached = true
    window.addEventListener('focus', trySilentRefresh)
    window.addEventListener('online', trySilentRefresh)
    document.addEventListener('visibilitychange', handleWakeOrOnline)
  }
}

function stopSessionKeepAlive() {
  if (refreshIntervalId) {
    clearInterval(refreshIntervalId)
    refreshIntervalId = null
  }
  if (wakeListenerAttached) {
    wakeListenerAttached = false
    window.removeEventListener('focus', trySilentRefresh)
    window.removeEventListener('online', trySilentRefresh)
    document.removeEventListener('visibilitychange', handleWakeOrOnline)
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
      // Proactively refresh expired access token before calling getMe()
      const currentToken = localStorage.getItem('auth_token')
      if ((!currentToken || isTokenExpiringSoon(currentToken)) && localStorage.getItem('refresh_token')) {
        await refreshAccessToken()
      }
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
      // Keep user signed in across offline/sleep/expired-token states until explicit logout
      const cached = loadCachedAuthUser()
      const hasSession = Boolean(
        cached || localStorage.getItem('auth_token') || localStorage.getItem('refresh_token')
      )
      if (hasSession) {
        const fallbackUser: User = cached || { id: 'local_user', email: 'user@audixel.app' }
        startSessionKeepAlive()
        trySilentRefresh()
        set({ user: loadSavedProfile(fallbackUser), isInitialized: true, isLoading: false })
        return
      }
      set({ user: null, isInitialized: true, isLoading: false })
    }
  },

  updateProfile: async (profile) => {
    const currentUser = get().user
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
          profile_song: updatedUser.profile_song,
        }))
      } catch (e) {
        console.error('Failed to save profile to localStorage', e)
      }
      return { user: updatedUser }
    })

    // Sync name, username, and bio to backend via PATCH /auth/me/profile
    const isAuthenticated = Boolean(localStorage.getItem('auth_token')) || Boolean(currentUser && currentUser.id !== 'local_user')
    if (
      isAuthenticated &&
      (profile.name !== undefined || profile.username !== undefined || profile.bio !== undefined)
    ) {
      const remoteUser = await authApi.updateProfile({
        ...(profile.name !== undefined ? { name: profile.name } : {}),
        ...(profile.username !== undefined ? { username: profile.username } : {}),
        ...(profile.bio !== undefined ? { bio: profile.bio } : {}),
      })
      set((state) => {
        if (!state.user) return {}
        const merged: User = {
          ...state.user,
          ...(remoteUser.name !== undefined ? { name: remoteUser.name } : {}),
          ...(remoteUser.username !== undefined ? { username: remoteUser.username } : {}),
          ...(remoteUser.bio !== undefined ? { bio: remoteUser.bio } : {}),
        }
        try {
          localStorage.setItem('user_profile', JSON.stringify({
            name: merged.name,
            username: merged.username,
            avatar_url: merged.avatar_url,
            bio: merged.bio,
            profile_song: merged.profile_song,
          }))
        } catch {}
        return { user: merged }
      })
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
