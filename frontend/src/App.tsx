import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { Home } from '@/pages/Home'
import { Search } from '@/pages/Search'
import { Library } from '@/pages/Library'
import { History } from '@/pages/History'
import { Favorites } from '@/pages/Favorites'
import { Playlists } from '@/pages/Playlists'
import { Downloads } from '@/pages/Downloads'
import { Settings } from '@/pages/Settings'
import { Auth } from '@/pages/Auth'
import { Legal } from '@/pages/Legal'
import { TopArtists } from '@/pages/TopArtists'
import { MadeForYou } from '@/pages/MadeForYou'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { useEffect } from 'react'

export default function App() {
  const checkSession = useAuthStore(state => state.checkSession)
  const theme = useThemeStore(state => state.theme)

  useEffect(() => {
    checkSession()
  }, [checkSession])

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [theme])

  return (
    <HashRouter>
      <Routes>
        <Route path="/login"   element={<Auth />} />
        <Route path="/signup"  element={<Auth />} />
        <Route path="/legal"   element={<Legal />} />
        <Route path="/terms"   element={<Legal />} />
        <Route path="/privacy" element={<Legal />} />

        <Route path="/*" element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/"          element={<Home />} />
                <Route path="/search"    element={<Search />} />
                <Route path="/library"   element={<Library />} />
                <Route path="/favorites" element={<Favorites />} />
                <Route path="/playlists" element={<Playlists />} />
                <Route path="/downloads" element={<Downloads />} />
                <Route path="/history"   element={<History />} />
                <Route path="/settings"  element={<Settings />} />
                <Route path="/top-artists" element={<TopArtists />} />
                <Route path="/made-for-you" element={<MadeForYou />} />
                {/* Legacy redirect - old "/" was search, now "/" is Home */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </HashRouter>
  )
}
