import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Download,
  Wifi,
  CheckCircle2,
  XCircle,
  LogOut,
  Server,
  User as UserIcon,
  Save,
  Smartphone,
} from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { usePwaStore } from '../stores/pwaStore'
import { useToastStore } from '../stores/toastStore'
import { getLocalStreamUrl, setLocalStreamUrl } from '../utils/streamResolver'
import { getApiOrigin, setApiOrigin } from '../api/client'

export function SettingsPage() {
  const navigate = useNavigate()
  const { user, updateProfile, logout } = useAuthStore()
  const { deferredPrompt, isInstalled, installApp } = usePwaStore()
  const { pushToast } = useToastStore()

  const [name, setName] = useState(user?.name || '')
  const [username, setUsername] = useState(user?.username || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [streamUrl, setStreamUrl] = useState(getLocalStreamUrl())
  const [apiUrl, setApiUrl] = useState(getApiOrigin())
  const [testingStream, setTestingStream] = useState(false)
  const [streamHealth, setStreamHealth] = useState<'idle' | 'ok' | 'fail'>('idle')

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await updateProfile({ name: name.trim(), username: username.trim(), bio: bio.trim() })
      pushToast('success', 'Profile updated')
    } catch {
      pushToast('error', 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSaveStreamUrl = () => {
    setLocalStreamUrl(streamUrl)
    setStreamHealth('idle')
    pushToast('success', 'Stream server URL saved')
  }

  const handleTestStream = async () => {
    const clean = streamUrl.trim().replace(/\/+$/, '')
    if (!clean) {
      pushToast('error', 'Enter a Stream Server URL first')
      return
    }
    setLocalStreamUrl(clean)
    setTestingStream(true)
    setStreamHealth('idle')
    try {
      const res = await fetch(`${clean}/health`, {
        headers: { 'ngrok-skip-browser-warning': 'true' },
      })
      if (res.ok) {
        setStreamHealth('ok')
        pushToast('success', 'Stream server reachable!')
      } else {
        setStreamHealth('fail')
        pushToast('error', `Stream server returned HTTP ${res.status}`)
      }
    } catch {
      setStreamHealth('fail')
      pushToast('error', 'Could not reach stream server (check ngrok / Wi-Fi)')
    } finally {
      setTestingStream(false)
    }
  }

  const handleSaveApiUrl = () => {
    setApiOrigin(apiUrl)
    pushToast('success', 'Backend API URL saved')
  }

  const handleInstallPwa = async () => {
    const accepted = await installApp()
    if (accepted) {
      pushToast('success', 'Audixel installed to your device!')
    } else {
      pushToast('info', 'Use browser menu -> "Install app" or "Add to Home Screen"')
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <div className="px-4 pt-5 pb-10 max-w-2xl mx-auto space-y-6">
      <div>
        <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Settings</h1>
        <p className="text-xs text-white/50">Install app, stream server bridge & profile</p>
      </div>

      {/* Install as App (PWA) */}
      <section className="p-4 rounded-2xl bg-[#0F0F0F] border border-white/10 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-accent/20 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-accent" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-white">Install Audixel as App</h2>
            <p className="text-xs text-white/50">
              {isInstalled
                ? 'Running in installed standalone app mode'
                : 'Add Audixel to your Home Screen for full-screen playback'}
            </p>
          </div>
        </div>

        {!isInstalled && (
          <button
            onClick={handleInstallPwa}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-accent text-white text-sm font-bold active:scale-[0.98] transition-transform"
          >
            <Download className="w-4 h-4" />
            {deferredPrompt ? 'Install App Now' : 'How to Install (Chrome / Safari)'}
          </button>
        )}
      </section>

      {/* Stream Server (yt-dlp Bridge) */}
      <section className="p-4 rounded-2xl bg-[#0F0F0F] border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold text-white">Stream Server (yt-dlp)</h2>
          </div>
          {streamHealth === 'ok' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Connected
            </span>
          )}
          {streamHealth === 'fail' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-400">
              <XCircle className="w-3.5 h-3.5" /> Unreachable
            </span>
          )}
        </div>

        <p className="text-xs text-white/50 leading-relaxed">
          Paste the public ngrok URL (from <code className="text-white/80">python mobile/ytdlp_server.py --tunnel</code>) or your laptop LAN URL.
        </p>

        <input
          type="url"
          value={streamUrl}
          onChange={(e) => setStreamUrl(e.target.value)}
          placeholder="https://xxxx.ngrok-free.dev"
          className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
        />

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleSaveStreamUrl}
            className="flex-1 py-2 rounded-full bg-white/10 text-xs font-bold text-white hover:bg-white/15"
          >
            Save URL
          </button>
          <button
            onClick={handleTestStream}
            disabled={testingStream}
            className="flex-1 py-2 rounded-full bg-accent text-xs font-bold text-white disabled:opacity-50"
          >
            {testingStream ? 'Testing...' : 'Test Connection'}
          </button>
        </div>
      </section>

      {/* Profile */}
      {user && (
        <form
          onSubmit={handleSaveProfile}
          className="p-4 rounded-2xl bg-[#0F0F0F] border border-white/10 space-y-3"
        >
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold text-white">Profile</h2>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-semibold text-white/50">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-sm text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-white/50">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-sm text-white focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-white/50">Bio</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-sm text-white focus:outline-none focus:border-accent resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-white text-black text-xs font-bold active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {/* Backend API Origin */}
      <section className="p-4 rounded-2xl bg-[#0F0F0F] border border-white/10 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-white/60" />
          <h2 className="text-sm font-bold text-white">Backend API</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white focus:outline-none focus:border-accent"
          />
          <button
            onClick={handleSaveApiUrl}
            className="px-4 py-2 rounded-full bg-white/10 text-xs font-bold text-white"
          >
            Save
          </button>
        </div>
      </section>

      {/* Logout */}
      {user && (
        <button
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-sm font-bold active:scale-[0.98] transition-transform"
        >
          <LogOut className="w-4 h-4" /> Log Out
        </button>
      )}
    </div>
  )
}
