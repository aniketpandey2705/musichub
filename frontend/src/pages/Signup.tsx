import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/authStore'

export function Signup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const login = useAuthStore(state => state.login)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    
    try {
      const user = await authApi.signup(email, password)
      login(user)
      navigate('/')
    } catch (err: any) {
      setError(err.message || 'Failed to sign up')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-bg-base min-h-screen">
      <div className="w-full max-w-sm rounded-3xl border border-glass-border bg-white/[0.04] backdrop-blur-2xl p-8 shadow-float">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-accent text-accent-ink shadow-accent-glow flex items-center justify-center mb-4">
            <UserPlus className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-text-primary">Create an account</h1>
          <p className="text-xs text-text-tertiary mt-1">Join MusicHub today</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-danger/15 border border-danger/30 rounded-xl text-danger font-semibold text-xs text-center">
              {error}
            </div>
          )}
          
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-secondary block">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-white/[0.06] border border-glass-border rounded-xl px-4 py-2.5 text-sm text-text-primary focus:outline-none focus:border-accent transition-all"
              placeholder="you@example.com"
              required
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-text-secondary block">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-white/[0.06] border border-glass-border rounded-xl px-4 py-2.5 text-sm text-text-primary focus:outline-none focus:border-accent transition-all"
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>
          
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-accent-ink font-extrabold py-3 rounded-full shadow-accent-glow transition-all btn-press disabled:opacity-50 hover:scale-[1.02]"
            >
              {loading ? 'Creating account...' : 'Sign Up'}
            </button>
          </div>
        </form>

        <p className="text-center text-text-tertiary mt-6 text-xs">
          Already have an account?{' '}
          <Link to="/login" className="text-accent hover:underline font-semibold">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}

