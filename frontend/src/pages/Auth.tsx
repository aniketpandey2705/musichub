import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/authStore'
import { Disc } from 'lucide-react'

export function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const isLogin = location.pathname === '/login'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  
  const login = useAuthStore(state => state.login)

  // Reset form when switching modes
  useEffect(() => {
    setEmail('')
    setPassword('')
    setError('')
  }, [isLogin])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    
    try {
      if (isLogin) {
        const user = await authApi.login(email, password)
        login(user)
        navigate('/')
      } else {
        const user = await authApi.signup(email, password)
        login(user)
        navigate('/')
      }
    } catch (err: any) {
      setError(err.message || `Failed to ${isLogin ? 'login' : 'sign up'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex items-center justify-center min-h-screen px-4 overflow-hidden">
      {/* Abstract Background Image */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: 'url(/images/auth-bg-minimal.jpg)' }}
      />
      {/* Very dark overlay to keep it minimal and legible */}
      <div className="absolute inset-0 z-0 bg-black/60 backdrop-blur-xl" />

      {/* Foreground Form Card */}
      <div className="relative z-10 w-full max-w-[420px] bg-[#121212]/95 backdrop-blur-md p-10 sm:p-14 rounded-2xl flex flex-col items-center border border-white/5 shadow-2xl">
        {/* Branding */}
        <div className="flex items-center gap-2.5 mb-8">
          <img src="/images/audixel-geometric-logo.svg" alt="Audixel" className="w-9 h-9 rounded-xl shadow-sm" />
          <h1 className="text-2xl font-bold text-white tracking-tight">Audixel</h1>
        </div>

        <h2 className="text-3xl font-bold text-white mb-10 w-full text-center tracking-tight">
          {isLogin ? 'Log in to Audixel' : 'Sign up to start listening'}
        </h2>

        <form onSubmit={handleSubmit} className="w-full space-y-5">
          {error && (
            <div className="text-danger text-sm font-medium bg-danger/10 p-3 rounded-md text-center">
              {error}
            </div>
          )}
          
          <div className="space-y-2">
            <label className="text-sm font-semibold text-white">Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-[#121212] border border-[#727272] hover:border-white px-4 py-3.5 text-white text-base placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
              placeholder={isLogin ? 'Email address' : 'name@domain.com'}
              required
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-semibold text-white">
              {isLogin ? 'Password' : 'Create a password'}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-[#121212] border border-[#727272] hover:border-white px-4 py-3.5 text-white text-base placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
              placeholder="Password"
              required
              minLength={!isLogin ? 6 : undefined}
            />
          </div>
          
          <div className="pt-4 w-full">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-white hover:scale-[1.02] active:scale-95 font-bold text-base py-3 rounded-[8px] transition-all duration-300 disabled:opacity-50 disabled:hover:scale-100 shadow-md"
            >
              {loading ? (isLogin ? 'Logging in...' : 'Creating account...') : (isLogin ? 'Log In' : 'Sign Up')}
            </button>
          </div>
        </form>

        <div className="w-full h-px bg-white/10 my-8" />

        <p className="text-center text-[#a7a7a7] font-medium text-sm">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <Link 
            to={isLogin ? "/signup" : "/login"} 
            className="text-white hover:text-accent underline hover:no-underline transition-colors ml-1"
          >
            {isLogin ? "Sign up for Audixel" : "Log in here"}
          </Link>
        </p>
      </div>
    </div>
  )
}
