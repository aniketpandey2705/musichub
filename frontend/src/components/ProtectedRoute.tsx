import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isInitialized, isLoading } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (isInitialized && !isLoading && !user) {
      navigate('/login', { state: { from: location }, replace: true })
    }
  }, [user, isInitialized, isLoading, navigate, location])

  if (!isInitialized || isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-bg-base">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  return user ? <>{children}</> : null
}
