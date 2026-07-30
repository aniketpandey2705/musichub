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
    <div className="flex-1 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-nb-xl border-4 border-nb-black bg-nb-white shadow-nb flex items-center justify-center mb-4">
            <UserPlus className="w-8 h-8 text-nb-black" />
          </div>
          <h1 className="text-3xl font-extrabold text-nb-black">Create an account</h1>
          <p className="text-nb-black font-bold mt-1">Join MusicHub today</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-nb-black border-3 border-nb-black rounded-nb text-nb-white font-bold text-sm shadow-nb">
              {error}
            </div>
          )}
          
          <div className="space-y-1">
            <label className="text-sm font-extrabold text-nb-black block">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-nb-white border-3 border-nb-black rounded-nb px-4 py-2.5 text-nb-black font-bold focus:outline-none focus:border-nb-black shadow-nb focus:shadow-nb-lg transition-all"
              placeholder="you@example.com"
              required
            />
          </div>
          
          <div className="space-y-1">
            <label className="text-sm font-extrabold text-nb-black block">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-nb-white border-3 border-nb-black rounded-nb px-4 py-2.5 text-nb-black font-bold focus:outline-none focus:border-nb-black shadow-nb focus:shadow-nb-lg transition-all"
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>
          
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-nb-white border-3 border-nb-black shadow-nb font-extrabold py-2.5 rounded-nb transition-all btn-press disabled:opacity-50 hover:shadow-nb-lg"
            >
              {loading ? 'Creating account...' : 'Sign Up'}
            </button>
          </div>
        </form>

        <p className="text-center text-nb-black font-bold mt-6 text-sm">
          Already have an account?{' '}
          <Link to="/login" className="text-nb-black underline decoration-2 hover:bg-nb-black hover:text-nb-white">
            Log in
          </Link>
        </p>
      </div>
    </div>
  )
}
