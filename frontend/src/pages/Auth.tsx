import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/authStore'
import audixelLogo from '@/assets/audixel-geometric-logo.svg'
import authBgMinimal from '@/assets/auth-bg-minimal.jpg'

export function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const isLogin = location.pathname === '/login'

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  
  const login = useAuthStore(state => state.login)

  // Reset form when switching modes
  useEffect(() => {
    setName('')
    setUsername('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setAcceptedTerms(false)
    setError('')
  }, [isLogin])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!isLogin) {
      if (password !== confirmPassword) {
        setError('Passwords do not match')
        return
      }
      if (!acceptedTerms) {
        setError('Please agree to the Terms & Conditions and Privacy Policy')
        return
      }
    }

    setLoading(true)
    
    try {
      if (isLogin) {
        const user = await authApi.login(email, password)
        login(user)
        navigate('/')
      } else {
        const cleanName = name.trim() || undefined
        const cleanUsername = username.trim().replace(/^@+/, '') || undefined
        const user = await authApi.signup(email, password, cleanName, cleanUsername)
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
    <div className="relative flex items-center justify-center min-h-screen px-4 py-10 overflow-y-auto">
      {/* Abstract Background Image */}
      <div 
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${authBgMinimal})` }}
      />
      {/* Very dark overlay to keep it minimal and legible */}
      <div className="fixed inset-0 z-0 bg-black/60 backdrop-blur-xl" />

      {/* Foreground Form Card */}
      <div className="relative z-10 w-full max-w-[440px] bg-[#121212]/95 backdrop-blur-md p-8 sm:p-11 rounded-2xl flex flex-col items-center border border-white/5 shadow-2xl">
        {/* Branding */}
        <div className="flex items-center gap-2.5 mb-6">
          <img src={audixelLogo} alt="Audixel" className="w-9 h-9 rounded-xl shadow-sm" />
          <h1 className="text-2xl font-bold text-white tracking-tight">Audixel</h1>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold text-white mb-7 w-full text-center tracking-tight">
          {isLogin ? 'Log in to Audixel' : 'Sign up to start listening'}
        </h2>

        <form onSubmit={handleSubmit} className="w-full space-y-4">
          {error && (
            <div className="text-danger text-sm font-medium bg-danger/10 p-3 rounded-md text-center">
              {error}
            </div>
          )}

          {!isLogin && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-white">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full bg-[#121212] border border-[#727272] hover:border-white px-3.5 py-3 text-white text-sm placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
                  placeholder="Your name"
                  maxLength={80}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-white">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full bg-[#121212] border border-[#727272] hover:border-white px-3.5 py-3 text-white text-sm placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
                  placeholder="@username"
                  maxLength={40}
                />
              </div>
            </div>
          )}
          
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-white">Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-[#121212] border border-[#727272] hover:border-white px-4 py-3 text-white text-base placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
              placeholder={isLogin ? 'Email address' : 'name@domain.com'}
              required
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-white">
              {isLogin ? 'Password' : 'Create a password'}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-[#121212] border border-[#727272] hover:border-white px-4 py-3 text-white text-base placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
              placeholder="Password"
              required
              minLength={!isLogin ? 6 : undefined}
            />
          </div>

          {!isLogin && (
            <>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-white">Confirm your password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full bg-[#121212] border border-[#727272] hover:border-white px-4 py-3 text-white text-base placeholder:text-[#727272] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all rounded-md"
                  placeholder="Re-enter password"
                  required
                  minLength={6}
                />
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={e => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#727272] bg-[#121212] accent-[#FF2D55] cursor-pointer shrink-0"
                />
                <span className="text-xs text-[#a7a7a7] leading-relaxed">
                  I agree to the{' '}
                  <Link to="/legal?tab=terms" className="text-white hover:text-accent underline">
                    Terms &amp; Conditions
                  </Link>{' '}
                  and{' '}
                  <Link to="/legal?tab=privacy" className="text-white hover:text-accent underline">
                    Privacy Policy
                  </Link>.
                </span>
              </label>
            </>
          )}
          
          <div className="pt-3 w-full">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-white hover:scale-[1.02] active:scale-95 font-bold text-base py-3 rounded-[8px] transition-all duration-300 disabled:opacity-50 disabled:hover:scale-100 shadow-md"
            >
              {loading ? (isLogin ? 'Logging in...' : 'Creating account...') : (isLogin ? 'Log In' : 'Sign Up')}
            </button>
          </div>
        </form>

        <div className="w-full h-px bg-white/10 my-7" />

        <p className="text-center text-[#a7a7a7] font-medium text-sm">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <Link 
            to={isLogin ? "/signup" : "/login"} 
            className="text-white hover:text-accent underline hover:no-underline transition-colors ml-1"
          >
            {isLogin ? "Sign up for Audixel" : "Log in here"}
          </Link>
        </p>

        <div className="mt-5 flex items-center justify-center gap-3 text-xs text-white/40">
          <Link to="/legal?tab=terms" className="hover:text-white transition-colors">
            Terms &amp; Conditions
          </Link>
          <span>•</span>
          <Link to="/legal?tab=privacy" className="hover:text-white transition-colors">
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  )
}
