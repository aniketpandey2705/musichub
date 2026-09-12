import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { Home } from '@/pages/Home'
import { Search } from '@/pages/Search'
import { Library } from '@/pages/Library'
import { History } from '@/pages/History'
import { Favorites } from '@/pages/Favorites'
import { Playlists } from '@/pages/Playlists'
import { Downloads } from '@/pages/Downloads'
import { Settings } from '@/pages/Settings'
import { Login } from '@/pages/Login'
import { Signup } from '@/pages/Signup'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { useAuthStore } from '@/stores/authStore'
import { useEffect } from 'react'

export default function App() {
  const checkSession = useAuthStore(state => state.checkSession)

  useEffect(() => {
    checkSession()
  }, [checkSession])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login"  element={<Login />} />
        <Route path="/signup" element={<Signup />} />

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
                {/* Legacy redirect — old "/" was search, now "/" is Home */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  )
}
