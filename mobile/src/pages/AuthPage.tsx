import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Disc3 } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { useToastStore } from '../stores/toastStore'

export function AuthPage() {
  const navigate = useNavigate()
  const { login, signup } = useAuthStore()
  const { pushToast } = useToastStore()

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(email.trim(), password)
      } else {
        await signup({
          name: name.trim(),
          username: name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || email.split('@')[0],
          email: email.trim(),
          password,
        })
      }
      pushToast('success', 'Welcome to Audixel')
      navigate('/')
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.message ||
        'Authentication failed. Please try again.'
      setError(String(msg))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh w-full bg-black flex items-center justify-center px-5 py-10 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[420px] rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #FF2D55, transparent 70%)' }}
      />

      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-[#0D0D0D]/90 border border-white/10 p-6 space-y-6 backdrop-blur-xl shadow-2xl">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-accent/15 border border-accent/30">
            <Disc3 className="w-6 h-6 text-accent" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            {mode === 'login' ? 'Log in to Audixel' : 'Create Audixel Account'}
          </h1>
          <p className="text-xs text-white/50">
            Mobile Web & PWA · Pure dark audio experience
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="text-xs font-semibold text-white/70">Display Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-white/70">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-white/70">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-accent text-white text-sm font-bold active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Log In'
              : 'Sign Up'}
          </button>
        </form>

        <div className="pt-2 border-t border-white/10 text-center text-xs text-white/55">
          {mode === 'login' ? (
            <>
              Don't have an account?{' '}
              <button
                onClick={() => {
                  setMode('signup')
                  setError(null)
                }}
                className="text-white font-semibold underline"
              >
                Sign up for Audixel
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className="text-white font-semibold underline"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
