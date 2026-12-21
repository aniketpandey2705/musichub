import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { getTopListening, getWrapped, type WrappedStats } from '@/api/history'
import { audio as mainAudio, usePlayerStore } from '@/stores/playerStore'
import { useToastStore } from '@/stores/toastStore'
import { getProxyImageUrl } from '@/utils/image'
import { playUiSound } from '@/utils/soundEffects'

type SlideId =
  | 'opener'
  | 'first-track'
  | 'time'
  | 'streak'
  | 'top-song'
  | 'top-songs-list'
  | 'top-artist'
  | 'artists-podium'
  | 'clock'
  | 'obsession'
  | 'discovery'
  | 'trivia'
  | 'moment'
  | 'verdict'

type Phase = 'question' | 'answer'

interface SlideTheme {
  accent: string
  soft: string
  bg: string
  orbA: string
  orbB: string
}

const SLIDE_THEMES: Record<SlideId, SlideTheme> = {
  opener: {
    accent: '#FF4365',
    soft: '#FFA8B8',
    bg: 'radial-gradient(120% 90% at 15% 10%, #2D0B18 0%, #09070B 58%, #050507 100%)',
    orbA: '#FF2D55',
    orbB: '#7A1C4B',
  },
  'first-track': {
    accent: '#FF9F0A',
    soft: '#FFD89B',
    bg: 'radial-gradient(120% 90% at 85% 15%, #2B1A06 0%, #0A0806 58%, #050507 100%)',
    orbA: '#FF9F0A',
    orbB: '#6E3500',
  },
  time: {
    accent: '#FFD60A',
    soft: '#FFF1A8',
    bg: 'radial-gradient(120% 90% at 78% 18%, #2B1F06 0%, #0A0806 60%, #050506 100%)',
    orbA: '#F59E0B',
    orbB: '#8F5B00',
  },
  streak: {
    accent: '#30D158',
    soft: '#A1F0B4',
    bg: 'radial-gradient(120% 90% at 18% 85%, #072613 0%, #060907 60%, #040505 100%)',
    orbA: '#30D158',
    orbB: '#0E5B32',
  },
  'top-song': {
    accent: '#FF4F79',
    soft: '#FFB5C8',
    bg: 'radial-gradient(120% 90% at 72% 24%, #2E0C1C 0%, #090609 60%, #050507 100%)',
    orbA: '#FF2D55',
    orbB: '#6E1854',
  },
  'top-songs-list': {
    accent: '#64D2FF',
    soft: '#B8ECFF',
    bg: 'radial-gradient(120% 90% at 15% 20%, #072030 0%, #06080B 60%, #040507 100%)',
    orbA: '#0A84FF',
    orbB: '#12466B',
  },
  'top-artist': {
    accent: '#BF5AF2',
    soft: '#E3B8FF',
    bg: 'radial-gradient(120% 90% at 80% 20%, #240D36 0%, #08060B 60%, #050507 100%)',
    orbA: '#BF5AF2',
    orbB: '#4E1D7A',
  },
  'artists-podium': {
    accent: '#A78BFA',
    soft: '#DDD6FE',
    bg: 'radial-gradient(120% 90% at 50% 82%, #1E1338 0%, #08060C 60%, #050507 100%)',
    orbA: '#7C3AED',
    orbB: '#3B1D73',
  },
  clock: {
    accent: '#FF8A3D',
    soft: '#FFD0B0',
    bg: 'radial-gradient(120% 90% at 20% 25%, #2B1605 0%, #0A0705 60%, #050506 100%)',
    orbA: '#FF6B00',
    orbB: '#7A2F00',
  },
  obsession: {
    accent: '#FF375F',
    soft: '#FFA0B4',
    bg: 'radial-gradient(120% 90% at 75% 75%, #2F0814 0%, #090507 60%, #050506 100%)',
    orbA: '#FF2D55',
    orbB: '#75102B',
  },
  discovery: {
    accent: '#5AC8FA',
    soft: '#B8EAFF',
    bg: 'radial-gradient(120% 90% at 25% 80%, #06212E 0%, #05080B 60%, #040506 100%)',
    orbA: '#32ADE6',
    orbB: '#0E4E6E',
  },
  trivia: {
    accent: '#34D399',
    soft: '#A7F3D0',
    bg: 'radial-gradient(120% 90% at 80% 78%, #072920 0%, #060908 60%, #040605 100%)',
    orbA: '#10B981',
    orbB: '#065F46',
  },
  moment: {
    accent: '#FFD166',
    soft: '#FFE8B5',
    bg: 'radial-gradient(120% 90% at 75% 20%, #2B1E08 0%, #090705 60%, #050506 100%)',
    orbA: '#F4A261',
    orbB: '#7A4714',
  },
  verdict: {
    accent: '#FF4365',
    soft: '#FFA3B4',
    bg: 'radial-gradient(120% 90% at 50% 10%, #280B1C 0%, #08060A 60%, #050507 100%)',
    orbA: '#FF2D55',
    orbB: '#5B1A7A',
  },
}

const QUESTIONS: Record<SlideId, string[]> = {
  opener: [
    'Your headphones filed an incident report.',
    'Ready to see the audio evidence?',
    'We kept every single receipt.',
    'Time to confront your replay button.',
  ],
  'first-track': [
    'Remember what started the whole spiral?',
    'Track zero. The opening scene.',
    'Before the obsession, there was one song.',
    'This is literally where it began.',
  ],
  time: [
    'Guess how many hours vanished into headphones.',
    'How long did you mute the real world?',
    'Time spent “just putting something on in the background.”',
    'Your ears pulled serious overtime.',
  ],
  streak: [
    'Did you ever let the silence win?',
    'How stubborn was your daily habit?',
    'Count the days you refused to stop.',
    'Your longest unbroken run of sound.',
  ],
  'top-song': [
    'One track basically signed a lease in your head.',
    'The song that could file taxes as a dependent.',
    'Everyone knows which track won. Look anyway.',
    'Your undisputed emotional support song.',
  ],
  'top-songs-list': [
    'The rest of your aux-cord accomplices.',
    'Five songs. Zero explanations accepted.',
    'Who survived the endless skip spree?',
    'Your official top-5 lineup, unfiltered.',
  ],
  'top-artist': [
    'Who carried your whole soundtrack on their back?',
    'One artist clearly hijacked your account.',
    'Wait… do you even know other musicians?',
    'Your #1 artist needs a royalty bonus.',
  ],
  'artists-podium': [
    'The top three voices in your ears.',
    'Your unofficial board of directors.',
    'Who made the podium this round?',
    'Meet the trio that ran your queue.',
  ],
  clock: [
    'When did the volume suspiciously spike?',
    'Night owl, morning person, or 2 AM menace?',
    'Let’s check your sleep schedule’s worst enemy.',
    'Your peak hour says more than you think.',
  ],
  obsession: [
    'Exhibit A: the day replay stopped being healthy.',
    'We have questions about this specific date.',
    'One song. One day. Zero self-control.',
    'Your most unhinged 24-hour loop.',
  ],
  discovery: [
    'Explorer… or loyal creature of habit?',
    'How trigger-happy was your skip button?',
    'Let’s inspect your listening DNA.',
    'Where did you actually press play?',
  ],
  trivia: [
    'Wait — we ran one extra calculation.',
    'Here’s a stat nobody asked for.',
    'Unnecessary math, incoming.',
    'Plot twist buried in your numbers.',
  ],
  moment: [
    'A clue you definitely left behind.',
    'Caught in 4K at the exact timestamp.',
    'One detail we saved in the folder.',
    'Your secret bookmark or search confession.',
  ],
  verdict: [
    'Final verdict. Don’t shoot the messenger.',
    'Your completely non-binding audio diagnosis.',
    'Stamped, signed, and slightly judging you.',
    'Alright, here’s your official wrap card.',
  ],
}

const LABELS: Record<SlideId, string[]> = {
  opener: ['On the record', 'Audio dossier', 'The curtain’s up', 'Let the roast begin'],
  'first-track': ['Opening scene', 'Track #01', 'Where it started', 'First press'],
  time: ['Overtime in stereo', 'Time well wasted', 'Headphone hours', 'Missing time'],
  streak: ['Daily pulse', 'Zero days off', 'Unbroken run', 'Consistent chaos'],
  'top-song': ['Undisputed #1', 'Rent-free forever', 'Main character', 'The crown'],
  'top-songs-list': ['Top 5 Tracklist', 'Tap any song to preview', 'The aux committee', 'Lineup'],
  'top-artist': ['Total monopoly', '#1 Artist', 'Carry job', 'Headliner'],
  'artists-podium': ['Top 3 Podium', 'Hall of fame', 'The trio', 'Medalists'],
  clock: ['Peak hour', 'Caught on the clock', 'Loudest hour', 'Circadian check'],
  obsession: ['Exhibit A', 'Case file', 'Replay overload', 'Held hostage'],
  discovery: ['Listening DNA', 'Skip report', 'Taste profile', 'Behind the plays'],
  trivia: ['Bonus stat', 'Wildcard', 'Math says…', 'Side note'],
  moment: ['Saved clue', 'Bookmarked', 'Caught in 4K', 'Evidence'],
  verdict: ['Official verdict', 'Stamped & sealed', 'Final card', 'Case closed'],
}

const OPENER_JABS = [
  'No therapist was consulted in the making of these stats.',
  'Good news: your taste survived. Barely.',
  'Warning: contains unflattering replay numbers.',
  'Every skip, loop, and 1 AM ballad — accounted for.',
]

const SKIP_JABS = {
  high: [
    'Zero patience. Three seconds in and you’re gone.',
    'Your skip finger deserves its own gym membership.',
    'Commitment issues, but make it playlists.',
  ],
  mid: [
    'Selective, impatient, and occasionally generous.',
    'You give songs a fair trial. A very short trial.',
    'Balanced chaos between loyalty and restlessness.',
  ],
  low: [
    'Rare patience. You actually let tracks breathe.',
    'Full-song enjoyer. An endangered species.',
    'Wait… do you know where the skip button is?',
  ],
}

const OBSESSION_STAMP = ['CERTIFIED LOOP', 'CASE OPEN', 'NO REGRETS', 'REPEAT OFFENDER']

const VERDICT_SIDE_NOTES = [
  'Filed under: emotionally load-bearing playlists.',
  'Recommendation: drink water and try a new album.',
  'Peer review pending. Mostly from your speakers.',
  'Still better than listening to silence.',
]

interface SongRef {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

interface PreviewTarget extends SongRef {
  key: string
  seekSeconds?: number
}

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24
  if (h === 0) return '12 AM'
  if (h === 12) return '12 PM'
  return h < 12 ? `${h} AM` : `${h - 12} PM`
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`
  return `${(minutes / 60).toFixed(1)} hrs`
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatContextName(raw: string): string {
  const cleaned = raw.replace(/[_-]+/g, ' ').trim()
  if (!cleaned) return 'Direct'
  return cleaned.replace(/\b\w/g, (c) => c.toUpperCase())
}

function getTimeComparisons(minutes: number): Array<{ value: string; label: string }> {
  const safe = Math.max(1, minutes)
  return [
    {
      value: `${Math.max(1, Math.round(safe / 42))}`,
      label: 'TV episodes you claimed you’d watch',
    },
    {
      value: `${Math.max(1, Math.round(safe / 12))}`,
      label: 'dramatic showers with main-character energy',
    },
    {
      value: `${Math.max(1, Math.round(safe / 3))}`,
      label: 'pots of instant noodles boiled',
    },
  ]
}

function getTimeJoke(minutes: number, seed: number): string {
  const options =
    minutes >= 600
      ? [
          `That’s ${(minutes / 60 / 24).toFixed(1)} full days of pure audio escapism.`,
          `Enough stereo time to cross a whole time zone twice.`,
          `Your neighbors probably know your queue by heart.`,
        ]
      : minutes >= 180
        ? [
            `Longer than a blockbuster movie plus the post-credit scene.`,
            `Enough time for ${(minutes / 180).toFixed(1)} flights you didn’t book.`,
            `Solid shift. HR is impressed.`,
          ]
        : [
            `Short, loud, and honestly kind of respectable.`,
            `Quality over quantity. That’s what we’re telling everyone.`,
            `Longer than your “quick 5-minute break.”`,
          ]
  return pick(options, seed)
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let out = text
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1)
  return `${out}…`
}

async function exportReceiptPng(stats: WrappedStats, primary: string, secondary: string): Promise<string> {
  const width = 1080
  const height = 1350
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, '#09090D')
  bg.addColorStop(0.55, '#141020')
  bg.addColorStop(1, '#08080B')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  const g1 = ctx.createRadialGradient(180, 140, 20, 180, 140, 560)
  g1.addColorStop(0, `${primary}66`)
  g1.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g1
  ctx.fillRect(0, 0, width, height)

  const g2 = ctx.createRadialGradient(width - 140, height - 180, 20, width - 140, height - 180, 520)
  g2.addColorStop(0, `${secondary}55`)
  g2.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = primary
  ctx.font = '700 28px Inter, system-ui, sans-serif'
  ctx.fillText(stats.period === 'year' ? 'AUDIXEL WRAPPED' : 'AUDIXEL MONTHLY RECAP', 76, 108)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 72px Inter, system-ui, sans-serif'
  ctx.fillText(stats.label, 76, 194)

  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.font = '600 26px Inter, system-ui, sans-serif'
  ctx.fillText(
    `${formatMinutes(stats.total_minutes)}  ·  ${stats.total_plays} plays  ·  ${stats.longest_streak_days}-day streak`,
    76,
    248,
  )

  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(76, 290, width - 152, 2)

  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.font = '700 22px Inter, system-ui, sans-serif'
  ctx.fillText('TOP SONGS', 76, 352)

  stats.top_tracks.slice(0, 5).forEach((t, i) => {
    const y = 414 + i * 74
    ctx.fillStyle = primary
    ctx.font = '800 28px Inter, system-ui, sans-serif'
    ctx.fillText(`${i + 1}`, 76, y)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '700 28px Inter, system-ui, sans-serif'
    ctx.fillText(truncateText(ctx, t.title, 700), 124, y)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = '500 21px Inter, system-ui, sans-serif'
    ctx.fillText(truncateText(ctx, `${t.channel}  ·  ${t.play_count} plays`, 700), 124, y + 30)
  })

  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.fillRect(76, 788, width - 152, 2)

  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.font = '700 22px Inter, system-ui, sans-serif'
  ctx.fillText('TOP ARTISTS', 76, 846)

  stats.top_artists.slice(0, 5).forEach((a, i) => {
    const y = 900 + i * 54
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.font = '700 24px Inter, system-ui, sans-serif'
    ctx.fillText(`${i + 1}`, 76, y)
    ctx.fillStyle = '#FFFFFF'
    ctx.font = '700 26px Inter, system-ui, sans-serif'
    ctx.fillText(truncateText(ctx, a.artist, 660), 124, y)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.font = '600 22px Inter, system-ui, sans-serif'
    ctx.fillText(`${a.share_percent}%`, width - 140, y)
  })

  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(76, 1185, width - 152, 108)
  ctx.fillStyle = primary
  ctx.font = '700 20px Inter, system-ui, sans-serif'
  ctx.fillText('VERDICT', 108, 1226)
  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 32px Inter, system-ui, sans-serif'
  ctx.fillText(truncateText(ctx, stats.listening_persona.title, 540), 108, 1266)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.fillText(`Peak: ${formatHour(stats.peak_hour)}`, width - 255, 1264)

  return canvas.toDataURL('image/png')
}

function CountUp({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 720)
      const eased = 1 - Math.pow(1 - p, 3)
      setN(value * eased)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return (
    <span className="tabular-nums">
      {decimals > 0 ? n.toFixed(decimals) : Math.round(n).toLocaleString()}
      {suffix}
    </span>
  )
}

const smoothEase = [0.22, 1, 0.36, 1] as const
const PILL_CLASS =
  'border border-white/15 bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-md transition-colors'
const CARD_CLASS = 'rounded-2xl bg-white/[0.045]'

const stagger = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.44, delay, ease: smoothEase },
})

const STEP_DURATION_MS = { question: 3000, answer: 8000 }
const WRAPPED_CACHE_TTL_MS = 6 * 60 * 60 * 1000 // 6 hours
const SAAVN_CACHE_KEY = 'audixel_wrapped_audio_cache_v3'
const ORDER_CACHE_KEY = 'audixel_wrapped_order_v1'

interface CachedUrlEntry {
  url: string | null
  expiresAt: number
}

function readSaavnCache(): Record<string, CachedUrlEntry> {
  try {
    const raw = localStorage.getItem(SAAVN_CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, CachedUrlEntry>
    const now = Date.now()
    const clean: Record<string, CachedUrlEntry> = {}
    for (const [k, v] of Object.entries(parsed)) {
      if (v && v.expiresAt > now) clean[k] = v
    }
    return clean
  } catch {
    return {}
  }
}

function writeSaavnCache(cache: Record<string, CachedUrlEntry>) {
  try {
    localStorage.setItem(SAAVN_CACHE_KEY, JSON.stringify(cache))
  } catch {}
}

function readOrderCache(periodKey: string): Record<string, PreviewTarget> | null {
  try {
    const raw = localStorage.getItem(ORDER_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, { map: Record<string, PreviewTarget>; expiresAt: number }>
    const entry = parsed[periodKey]
    if (entry && entry.expiresAt > Date.now() && entry.map) return entry.map
    return null
  } catch {
    return null
  }
}

function writeOrderCache(periodKey: string, map: Record<string, PreviewTarget>) {
  try {
    const raw = localStorage.getItem(ORDER_CACHE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    parsed[periodKey] = { map, expiresAt: Date.now() + WRAPPED_CACHE_TTL_MS }
    localStorage.setItem(ORDER_CACHE_KEY, JSON.stringify(parsed))
  } catch {}
}

function tryLoadAudio(url: string, durationHint: number, seekSeconds?: number, timeoutMs = 5500): Promise<HTMLAudioElement | null> {
  return new Promise((resolve) => {
    const el = new Audio(url)
    el.preload = 'auto'
    el.loop = true
    el.volume = 0

    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('canplay', onCanPlay)
      el.removeEventListener('error', onErr)
      if (ok) {
        resolve(el)
      } else {
        el.pause()
        el.src = ''
        resolve(null)
      }
    }

    const onMeta = () => {
      try {
        el.currentTime = getChorusTime(el.duration || durationHint, seekSeconds)
      } catch {}
    }
    const onCanPlay = () => finish(true)
    const onErr = () => finish(false)

    const timeout = window.setTimeout(() => {
      finish(el.readyState >= 1)
    }, timeoutMs)

    if (el.readyState >= 2) {
      onMeta()
      finish(true)
      return
    }

    el.addEventListener('loadedmetadata', onMeta, { once: true })
    el.addEventListener('canplay', onCanPlay, { once: true })
    el.addEventListener('error', onErr, { once: true })
    el.load()
  })
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(fallback), ms)
    promise
      .then((val) => {
        window.clearTimeout(timer)
        resolve(val)
      })
      .catch(() => {
        window.clearTimeout(timer)
        resolve(fallback)
      })
  })
}

async function resolvePlayableWrappedAudio(
  t: PreviewTarget,
  cache: Record<string, CachedUrlEntry>,
): Promise<{ el: HTMLAudioElement; url: string } | null> {
  const k = t.video_id
  const nowTs = Date.now()
  const cached = cache[k]

  // 0. Try 6-hour cached working URL first
  if (cached && cached.expiresAt > nowTs && cached.url) {
    const el = await tryLoadAudio(cached.url, t.duration, t.seekSeconds, 4500)
    if (el) return { el, url: cached.url }
  }

  // Local Electron yt-dlp stream only (WebM/Opus — native & reliable in Electron)
  if (window.electronAPI?.getStreamUrl) {
    try {
      const localUrl = await withTimeout(window.electronAPI.getStreamUrl(k), 12000, null)
      if (localUrl) {
        const el = await tryLoadAudio(localUrl, t.duration, t.seekSeconds, 8000)
        if (el) {
          cache[k] = { url: localUrl, expiresAt: Date.now() + WRAPPED_CACHE_TTL_MS }
          writeSaavnCache(cache)
          return { el, url: localUrl }
        }
      }
    } catch {}
  }

  cache[k] = { url: null, expiresAt: Date.now() + WRAPPED_CACHE_TTL_MS }
  writeSaavnCache(cache)
  return null
}

function getChorusTime(dur: number, seekSeconds?: number): number {
  const safeDur = Number.isFinite(dur) && dur > 0 ? dur : 180
  if (seekSeconds !== undefined && seekSeconds >= 0) {
    return Math.min(seekSeconds, Math.max(0, safeDur - 8))
  }
  return Math.min(Math.max(42, safeDur * 0.38), Math.max(0, safeDur - 24))
}

export function Wrapped() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const pushToast = useToastStore((s) => s.pushToast)
  const setMainIsPlaying = usePlayerStore((s) => s.setIsPlaying)

  const now = useMemo(() => new Date(), [])
  const isDecember = now.getMonth() === 11
  const thisMonthKey = useMemo(() => getMonthKey(now), [now])
  const lastMonthKey = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return getMonthKey(d)
  }, [now])
  const currentYearKey = String(now.getFullYear())

  const requestedPeriod = searchParams.get('period')
  const requestedValue = searchParams.get('value')
  const activePeriod: 'month' | 'year' =
    requestedPeriod === 'year' && isDecember ? 'year' : 'month'
  const activeValue =
    activePeriod === 'year'
      ? currentYearKey
      : requestedValue === lastMonthKey
        ? lastMonthKey
        : thisMonthKey

  const [slideIndex, setSlideIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('question')
  const [direction, setDirection] = useState(1)
  // Randomly rolled fresh on entry and period switch — no manual remix button
  const [randomSeed, setRandomSeed] = useState(() => Math.floor(Math.random() * 10_000))
  const [isAutoPlaying, setIsAutoPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [manualPreview, setManualPreview] = useState<PreviewTarget | null>(null)
  const [activePreviewTitle, setActivePreviewTitle] = useState<string | null>(null)
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false)
  const [isPreloading, setIsPreloading] = useState(true)
  const [preloadDone, setPreloadDone] = useState(0)
  const [preloadTotal, setPreloadTotal] = useState(0)
  const [preloadCurrentTitle, setPreloadCurrentTitle] = useState<string>('')
  const [preloadPlayableCount, setPreloadPlayableCount] = useState(0)
  const [hasEntered, setHasEntered] = useState(false)

  const audioMapRef = useRef<Map<string, HTMLAudioElement>>(new Map())
  const urlCacheRef = useRef<Record<string, CachedUrlEntry>>(readSaavnCache())
  const preloadedPeriodRef = useRef<string | null>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const fadeRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const wheelLockRef = useRef(0)

  const { data: stats, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['wrapped', activePeriod, activeValue],
    queryFn: () => getWrapped(activePeriod, activeValue),
    staleTime: 60_000,
    retry: 1,
  })

  const { data: top20 = [] } = useQuery({
    queryKey: ['topListening', 20],
    queryFn: () => getTopListening(20),
    staleTime: 60_000,
  })

  useEffect(() => {
    if (!mainAudio.paused) {
      mainAudio.pause()
      setMainIsPlaying(false)
    }
    return () => {
      if (fadeRef.current) clearInterval(fadeRef.current)
      audioMapRef.current.forEach((el) => {
        el.pause()
        el.src = ''
      })
      audioMapRef.current.clear()
      currentAudioRef.current = null
    }
  }, [setMainIsPlaying])

  const slides = useMemo<SlideId[]>(() => {
    if (!stats || stats.total_plays === 0) return []
    const list: SlideId[] = ['opener']
    if (stats.first_track) list.push('first-track')
    list.push('time')
    if (stats.longest_streak_days > 0 || stats.active_days > 0) list.push('streak')
    if (stats.top_tracks.length > 0) list.push('top-song')
    if (stats.top_tracks.length > 1) list.push('top-songs-list')
    if (stats.top_artists.length > 0) list.push('top-artist')
    if (stats.top_artists.length >= 3) list.push('artists-podium')
    list.push('clock')
    if (stats.obsession && stats.obsession.count >= 2) list.push('obsession')
    list.push('discovery')
    list.push('trivia')
    if (stats.favorite_highlight || stats.top_search) list.push('moment')
    list.push('verdict')
    return list
  }, [stats])

  const currentSlideId: SlideId = slides[slideIndex] || 'opener'
  const theme = SLIDE_THEMES[currentSlideId]

  // Build deduplicated soundtrack map combining Wrapped top tracks + Top 20 pool
  // Persists order for 6 hours per period so songs stay consistent & instant on reopen
  const periodCacheKey = `${activePeriod}:${activeValue}`
  const slideTargetMap = useMemo<Record<string, PreviewTarget>>(() => {
    const map: Record<string, PreviewTarget> = {}
    if (!stats) return map

    const cachedOrder = readOrderCache(periodCacheKey)
    if (cachedOrder && slides.length > 0 && slides.every((s) => Boolean(cachedOrder[s]))) {
      return cachedOrder
    }

    const mergedPool: SongRef[] = []
    const seenInPool = new Set<string>()
    for (const t of stats.top_tracks) {
      if (t.video_id && !seenInPool.has(t.video_id)) {
        seenInPool.add(t.video_id)
        mergedPool.push(t)
      }
    }
    for (const t of top20 as any[]) {
      if (t?.video_id && !seenInPool.has(t.video_id)) {
        seenInPool.add(t.video_id)
        mergedPool.push({
          video_id: t.video_id,
          title: t.title,
          channel: t.channel,
          thumbnail_url: t.thumbnail_url,
          duration: t.duration || 0,
        })
      }
    }
    if (mergedPool.length === 0) return map

    const usedIds = new Set<string>()
    const assign = (slideId: SlideId, song: SongRef, seekSeconds?: number) => {
      usedIds.add(song.video_id)
      map[slideId] = { ...song, key: `${slideId}-${song.video_id}`, seekSeconds }
    }

    if (stats.first_track?.video_id) {
      assign('first-track', {
        video_id: stats.first_track.video_id,
        title: stats.first_track.title,
        channel: stats.first_track.channel,
        thumbnail_url: stats.first_track.thumbnail_url,
        duration: 0,
      })
    }
    if (stats.top_tracks[0]) assign('top-song', stats.top_tracks[0])
    if (stats.favorite_highlight) {
      const hl = stats.favorite_highlight
      assign(
        'moment',
        {
          video_id: hl.track_id,
          title: hl.title,
          channel: hl.channel,
          thumbnail_url: hl.thumbnail_url,
          duration: hl.duration,
        },
        hl.timestamp,
      )
    }
    if (stats.obsession && stats.obsession.count >= 2 && !usedIds.has(stats.obsession.video_id)) {
      assign('obsession', {
        video_id: stats.obsession.video_id,
        title: stats.obsession.title,
        channel: stats.obsession.channel,
        thumbnail_url: stats.obsession.thumbnail_url,
        duration: 0,
      })
    }
    if (stats.top_artists[0]) {
      const artistLower = stats.top_artists[0].artist.toLowerCase()
      const match =
        mergedPool.find((t) => t.channel.toLowerCase() === artistLower && !usedIds.has(t.video_id)) ||
        mergedPool.find((t) => t.channel.toLowerCase() === artistLower)
      if (match) assign('top-artist', match)
    }

    for (const sId of slides) {
      if (map[sId]) continue
      const unused = mergedPool.find((t) => !usedIds.has(t.video_id))
      assign(sId, unused || mergedPool[slides.indexOf(sId) % mergedPool.length])
    }

    if (slides.length > 0) writeOrderCache(periodCacheKey, map)
    return map
  }, [stats, top20, slides, periodCacheKey])

  const activeTarget = manualPreview ?? slideTargetMap[currentSlideId] ?? null

  // Preload ALL slide songs (JioSaavn -> local yt-dlp -> proxy) & pre-seek each to its chorus BEFORE entering slides
  useEffect(() => {
    const orderedTargets = slides.map((s) => slideTargetMap[s]).filter(Boolean) as PreviewTarget[]
    if (orderedTargets.length === 0) return
    if (preloadedPeriodRef.current === periodCacheKey) return

    // Deduplicate while preserving slide order
    const uniqueTargets: PreviewTarget[] = []
    const seen = new Set<string>()
    for (const t of orderedTargets) {
      if (!seen.has(t.video_id)) {
        seen.add(t.video_id)
        uniqueTargets.push(t)
      }
    }

    let cancelled = false
    let completed = 0
    let playable = 0
    setIsPreloading(true)
    setPreloadDone(0)
    setPreloadTotal(uniqueTargets.length)
    setPreloadPlayableCount(0)
    setPreloadCurrentTitle(uniqueTargets[0]?.title || '')

    const preloadOne = async (t: PreviewTarget) => {
      const k = t.video_id
      if (!cancelled) setPreloadCurrentTitle(t.title)

      try {
        if (audioMapRef.current.has(k)) {
          playable += 1
        } else {
          const res = await resolvePlayableWrappedAudio(t, urlCacheRef.current)
          if (cancelled) {
            res?.el.pause()
            return
          }
          if (res) {
            audioMapRef.current.set(k, res.el)
            playable += 1
          }
        }
      } catch {
        // Never let a single failed song stall the batch worker
      }

      completed += 1
      if (!cancelled) {
        setPreloadDone(completed)
        setPreloadPlayableCount(playable)
      }
    }

    // Run in batches of 3 for fast parallel loading without saturating network
    const runAll = async () => {
      const queue = [...uniqueTargets]
      const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
        while (queue.length > 0 && !cancelled) {
          const next = queue.shift()
          if (next) await preloadOne(next)
        }
      })
      await Promise.all(workers)
      if (!cancelled) {
        preloadedPeriodRef.current = periodCacheKey
        setIsPreloading(false)
      }
    }

    runAll()
    return () => {
      cancelled = true
    }
  }, [periodCacheKey, slides.length, stats])

  useEffect(() => {
    setManualPreview(null)
  }, [slideIndex, activePeriod, activeValue])

  useEffect(() => {
    setSlideIndex(0)
    setPhase('question')
    setDirection(1)
    setRandomSeed(Math.floor(Math.random() * 10_000))
    setHasEntered(false)
  }, [activePeriod, activeValue])

  // Smooth crossfade to current slide's preloaded chorus (JioSaavn only)
  useEffect(() => {
    if (!hasEntered || !activeTarget) return
    let cancelled = false

    const fadeTo = (el: HTMLAudioElement, targetVol: number) => {
      if (fadeRef.current) clearInterval(fadeRef.current)
      fadeRef.current = setInterval(() => {
        if (currentAudioRef.current !== el || el.paused) {
          if (fadeRef.current) clearInterval(fadeRef.current)
          return
        }
        const cur = el.volume
        const next = cur + (targetVol - cur) * 0.28
        if (Math.abs(targetVol - next) < 0.02) {
          el.volume = targetVol
          if (fadeRef.current) clearInterval(fadeRef.current)
        } else {
          el.volume = Math.max(0, Math.min(1, next))
        }
      }, 36)
    }

    let cleanupActiveListeners: (() => void) | null = null

    const startElement = (el: HTMLAudioElement) => {
      if (cancelled) return
      if (cleanupActiveListeners) {
        cleanupActiveListeners()
        cleanupActiveListeners = null
      }
      if (currentAudioRef.current && currentAudioRef.current !== el) {
        currentAudioRef.current.pause()
      }
      currentAudioRef.current = el
      setActivePreviewTitle(`${activeTarget.title} — ${activeTarget.channel}`)

      const chorusAt = getChorusTime(el.duration || activeTarget.duration, activeTarget.seekSeconds)

      const onEnded = () => {
        if (cancelled || currentAudioRef.current !== el) return
        try {
          el.currentTime = chorusAt
          el.play().catch(() => {})
        } catch {}
      }

      const onError = () => {
        if (cancelled || currentAudioRef.current !== el) return
        console.warn('[Wrapped Audio] Playback error:', el.error?.code, el.error?.message, activeTarget.title)
        audioMapRef.current.delete(activeTarget.video_id)
        delete urlCacheRef.current[activeTarget.video_id]
        writeSaavnCache(urlCacheRef.current)
        setIsPreviewPlaying(false)
      }

      const onPause = () => {
        if (!cancelled && currentAudioRef.current === el) {
          setIsPreviewPlaying(false)
        }
      }

      const onPlaying = () => {
        if (!cancelled && currentAudioRef.current === el) {
          setIsPreviewPlaying(true)
        }
      }

      el.addEventListener('ended', onEnded)
      el.addEventListener('error', onError)
      el.addEventListener('pause', onPause)
      el.addEventListener('playing', onPlaying)
      cleanupActiveListeners = () => {
        el.removeEventListener('ended', onEnded)
        el.removeEventListener('error', onError)
        el.removeEventListener('pause', onPause)
        el.removeEventListener('playing', onPlaying)
      }

      const begin = () => {
        if (cancelled) return
        const targetAt = getChorusTime(el.duration || activeTarget.duration, activeTarget.seekSeconds)
        try {
          if (Math.abs(el.currentTime - targetAt) > 6) {
            el.currentTime = targetAt
          }
        } catch {}
        el.muted = isMuted
        el.volume = 0.05
        el.play()
          .then(() => {
            if (!cancelled) {
              setIsPreviewPlaying(true)
              fadeTo(el, isMuted ? 0 : 0.75)
            }
          })
          .catch((err) => {
            if (!cancelled) {
              console.warn('[Wrapped Audio] play() blocked/failed:', err?.name, err?.message)
              setIsPreviewPlaying(false)
            }
          })
      }

      if (el.readyState >= 1) begin()
      else {
        el.addEventListener('loadedmetadata', begin, { once: true })
        el.load()
      }
    }

    const loadAndPlay = async () => {
      const k = activeTarget.video_id
      let el = audioMapRef.current.get(k) || null

      if (!el) {
        const res = await resolvePlayableWrappedAudio(activeTarget, urlCacheRef.current)
        if (cancelled || !res) {
          if (!cancelled) {
            setIsPreviewPlaying(false)
            setActivePreviewTitle(null)
          }
          return
        }
        el = res.el
        audioMapRef.current.set(k, el)
      }

      startElement(el)
    }

    loadAndPlay()
    return () => {
      cancelled = true
      if (fadeRef.current) clearInterval(fadeRef.current)
      if (cleanupActiveListeners) cleanupActiveListeners()
    }
  }, [hasEntered, activeTarget?.key])

  useEffect(() => {
    const el = currentAudioRef.current
    if (!el) return
    el.muted = isMuted
    if (!isMuted && !el.paused) el.volume = 0.72
  }, [isMuted])

  const goNext = useCallback(() => {
    if (phase === 'question') {
      setDirection(1)
      setPhase('answer')
      playUiSound('chime')
      return
    }
    if (slideIndex < slides.length - 1) {
      setDirection(1)
      setSlideIndex((i) => i + 1)
      setPhase('question')
      playUiSound('tap')
    }
  }, [phase, slideIndex, slides.length])

  const goPrev = useCallback(() => {
    if (phase === 'answer') {
      setDirection(-1)
      setPhase('question')
      playUiSound('step')
      return
    }
    if (slideIndex > 0) {
      setDirection(-1)
      setSlideIndex((i) => i - 1)
      setPhase('answer')
      playUiSound('tap')
    }
  }, [phase, slideIndex])

  useEffect(() => {
    if (!isAutoPlaying || slides.length === 0) return
    if (slideIndex >= slides.length - 1 && phase === 'answer') {
      setIsAutoPlaying(false)
      return
    }
    const timer = window.setTimeout(() => goNext(), STEP_DURATION_MS[phase])
    return () => window.clearTimeout(timer)
  }, [isAutoPlaying, slides.length, slideIndex, phase, goNext])

  const handleClose = useCallback(() => {
    playUiSound('close')
    navigate('/')
  }, [navigate])

  const switchMode = useCallback(
    (period: 'month' | 'year', value: string) => {
      if (period === 'year' && !isDecember) {
        pushToast('info', 'Yearly Wrapped unlocks in December :)')
        return
      }
      playUiSound('tap')
      setSearchParams({ period, value })
    },
    [isDecember, pushToast, setSearchParams],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        goPrev()
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((v) => !v)
      } else if (e.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, goPrev, handleClose])

  const handleWheel = (e: React.WheelEvent) => {
    const nowTs = Date.now()
    if (nowTs - wheelLockRef.current < 520) return
    if (Math.abs(e.deltaY) < 28) return
    wheelLockRef.current = nowTs
    if (e.deltaY > 0) goNext()
    else goPrev()
  }

  const handleExportReceipt = useCallback(async () => {
    if (!stats || isExporting) return
    setIsExporting(true)
    playUiSound('chime')
    try {
      const dataUrl = await exportReceiptPng(stats, theme.accent, theme.orbA)
      const fileName = `audixel-${stats.period}-${stats.value}.png`
      if (window.electronAPI?.saveImageFile) {
        const res = await window.electronAPI.saveImageFile(dataUrl, fileName)
        if (res?.success) pushToast('success', 'Saved your recap receipt :)')
      } else {
        const a = document.createElement('a')
        a.href = dataUrl
        a.download = fileName
        a.click()
        pushToast('success', 'Downloaded your recap receipt :)')
      }
    } catch {
      pushToast('error', 'Could not export receipt image.')
    } finally {
      setIsExporting(false)
    }
  }, [stats, isExporting, theme.accent, theme.orbA, pushToast])

  // Computed bonus metrics derived purely from real backend stats
  const derived = useMemo(() => {
    if (!stats) return null
    const hourly = stats.hourly_activity || []
    const totalHourly = Math.max(1, hourly.reduce((a, b) => a + b, 0))
    const sumRange = (hours: number[]) => hours.reduce((acc, h) => acc + (hourly[h] || 0), 0)
    const morningPct = Math.round((sumRange([5, 6, 7, 8, 9, 10, 11]) / totalHourly) * 100)
    const dayPct = Math.round((sumRange([12, 13, 14, 15, 16, 17]) / totalHourly) * 100)
    const eveningPct = Math.round((sumRange([18, 19, 20, 21]) / totalHourly) * 100)
    const nightPct = Math.max(0, 100 - morningPct - dayPct - eveningPct)

    const loyaltyPct = Math.round((stats.qualified_plays / Math.max(1, stats.total_plays)) * 100)
    const repeatFactor = stats.total_plays / Math.max(1, stats.unique_tracks)
    const avgMinPerActiveDay = stats.total_minutes / Math.max(1, stats.active_days)
    const avgPlaysPerDay = stats.total_plays / Math.max(1, stats.active_days)
    const songMargin =
      stats.top_tracks.length >= 2
        ? Math.max(0, stats.top_tracks[0].play_count - stats.top_tracks[1].play_count)
        : 0

    const contexts = Object.entries(stats.context_breakdown || {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
    const contextTotal = Math.max(1, contexts.reduce((acc, [, c]) => acc + c, 0))

    // Pool of surprising bonus trivia cards — one picked randomly per session!
    const triviaPool = [
      {
        badge: 'Replay Factor',
        headline: `${repeatFactor.toFixed(1)}×`,
        title: 'Average replays per unique song.',
        quip:
          repeatFactor >= 4
            ? 'You didn’t build a library, you built a comfort cave.'
            : repeatFactor >= 2
              ? 'Healthy loyalty with a mild loop habit.'
              : 'Shockingly adventurous. Almost suspiciously normal.',
      },
      {
        badge: 'Daily Dose',
        headline: formatMinutes(avgMinPerActiveDay),
        title: 'Per active listening day.',
        quip: `About ${Math.round(avgPlaysPerDay)} songs every day you showed up.`,
      },
      {
        badge: 'Loyalty Score',
        headline: `${loyaltyPct}%`,
        title: 'Of plays actually stuck around.',
        quip:
          loyaltyPct >= 75
            ? 'Respect. You finish what you start.'
            : loyaltyPct >= 45
              ? 'Sometimes a vibe, sometimes an instant exit.'
              : 'Your skip button works harder than Wi-Fi.',
      },
      {
        badge: 'After Hours',
        headline: `${nightPct}%`,
        title: 'Of your listening happened between 10 PM & 4 AM.',
        quip:
          nightPct >= 35
            ? 'Suspiciously cinematic late-night behavior.'
            : 'Surprisingly daytime-coded. Carry on.',
      },
    ]

    return {
      morningPct,
      dayPct,
      eveningPct,
      nightPct,
      loyaltyPct,
      repeatFactor,
      avgMinPerActiveDay,
      avgPlaysPerDay,
      songMargin,
      contexts,
      contextTotal,
      trivia: pick(triviaPool, randomSeed + Math.round(stats.total_plays)),
    }
  }, [stats, randomSeed])

  const maxHourly = useMemo(() => Math.max(1, ...(stats?.hourly_activity || [])), [stats?.hourly_activity])
  const hasData = Boolean(stats && stats.total_plays > 0)
  const topTrack = stats?.top_tracks?.[0]
  const skipMood = stats
    ? stats.skip_rate >= 35
      ? 'high'
      : stats.skip_rate >= 18
        ? 'mid'
        : 'low'
    : 'mid'

  return (
    <div
      onWheel={handleWheel}
      onPointerDown={() => {
        const el = currentAudioRef.current
        if (el && el.paused && !isMuted) {
          el.play().then(() => setIsPreviewPlaying(true)).catch(() => {})
        }
      }}
      className="fixed inset-0 z-[120] flex flex-col overflow-hidden text-white select-none transition-[background] duration-700"
      style={{ background: theme.bg }}
    >
      {/* Smooth GPU-only ambient orbs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <motion.div
          animate={{ x: [0, 80, -30, 0], y: [0, 50, 90, 0], scale: [1, 1.18, 0.94, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-[18vh] -left-[10vw] w-[55vw] h-[55vw] rounded-full opacity-35"
          style={{ background: `radial-gradient(circle, ${theme.orbA} 0%, transparent 66%)` }}
        />
        <motion.div
          animate={{ x: [0, -90, 40, 0], y: [0, -60, 30, 0], scale: [1.05, 0.9, 1.15, 1.05] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-[20vh] -right-[10vw] w-[60vw] h-[60vw] rounded-full opacity-30"
          style={{ background: `radial-gradient(circle, ${theme.orbB} 0%, transparent 68%)` }}
        />
      </div>

      {/* Top Chrome */}
      <header className="relative z-20 px-6 sm:px-10 pt-6 pb-2 space-y-4">
        {hasData && (
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}>
            {slides.map((id, i) => {
              const fill = i < slideIndex ? 1 : i === slideIndex ? (phase === 'answer' ? 1 : 0.4) : 0
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={`Go to slide ${i + 1}`}
                  onClick={() => {
                    setDirection(i >= slideIndex ? 1 : -1)
                    setSlideIndex(i)
                    setPhase('question')
                    playUiSound('tap')
                  }}
                  className="h-1 rounded-full bg-white/15 overflow-hidden cursor-pointer"
                >
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${Math.round(fill * 100)}%`, backgroundColor: theme.accent }}
                  />
                </button>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={`flex items-center gap-1 p-1 rounded-full ${PILL_CLASS}`}>
            <button
              type="button"
              onClick={() => switchMode('month', thisMonthKey)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                activePeriod === 'month' && activeValue === thisMonthKey
                  ? 'bg-white text-[#0A0A0F]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => switchMode('month', lastMonthKey)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                activePeriod === 'month' && activeValue === lastMonthKey
                  ? 'bg-white text-[#0A0A0F]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Last Month
            </button>
            <button
              type="button"
              onClick={() => switchMode('year', currentYearKey)}
              title={isDecember ? `${currentYearKey} Wrapped` : 'Yearly Wrapped unlocks in December'}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 transition-all ${
                activePeriod === 'year'
                  ? 'bg-white text-[#0A0A0F]'
                  : isDecember
                    ? 'text-white/75 hover:text-white'
                    : 'text-white/35'
              }`}
            >
              {!isDecember && <Lock className="h-3 w-3" />}
              {currentYearKey} Wrapped
            </button>
          </div>

          <div className="flex items-center gap-2">
            {hasData && (
              <>
                <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-[0.18em] text-white/45 mr-1 tabular-nums">
                  {String(slideIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('tap')
                    setIsAutoPlaying((v) => !v)
                  }}
                  title={isAutoPlaying ? 'Pause auto-play' : 'Auto-play story'}
                  className={`h-9 w-9 rounded-full flex items-center justify-center ${PILL_CLASS}`}
                >
                  {isAutoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsMuted((v) => !v)}
              aria-label={isMuted ? 'Unmute previews' : 'Mute previews'}
              className={`h-9 w-9 rounded-full flex items-center justify-center ${PILL_CLASS}`}
            >
              {isMuted ? <VolumeX className="h-4 w-4 text-white/60" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className={`h-9 w-9 rounded-full flex items-center justify-center ${PILL_CLASS}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-14 lg:px-20 overflow-hidden">
        {isLoading ? (
          <div className="text-center space-y-3">
            <div className="h-10 w-10 mx-auto rounded-full border-2 border-white/20 border-t-white animate-spin" />
            <p className="text-sm font-medium text-white/65">Pulling your receipts…</p>
          </div>
        ) : isError ? (
          <div className="text-center space-y-4 max-w-md">
            <h1 className="text-4xl font-black tracking-tight">Well, that hit a wrong note.</h1>
            <p className="text-white/60 text-sm">Couldn’t load your stats right now.</p>
            {(() => {
              const err = error as any
              const detail =
                err?.response?.data?.detail ||
                (err?.response?.status ? `HTTP ${err.response.status}` : null) ||
                err?.message ||
                ''
              return detail ? (
                <p className="text-xs text-white/40 font-mono break-all">{String(detail)}</p>
              ) : null
            })()}
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-[#0A0A0F]"
            >
              Try again
            </button>
          </div>
        ) : !hasData || !stats || !derived ? (
          <div className="text-center space-y-4 max-w-lg">
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-white/45">
              {stats?.label || activeValue}
            </p>
            <h1 className="text-5xl sm:text-6xl font-black tracking-tight leading-[1.03]">
              Suspiciously quiet in here.
            </h1>
            <p className="text-white/65 text-base">
              Play a few tracks so we actually have something funny to roast you about.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-[#0A0A0F]"
            >
              Back to music
            </button>
          </div>
        ) : !hasEntered ? (
          <div className="w-full max-w-lg text-center space-y-6">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-white/45">
              {stats.label}
            </p>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.05]">
              {isPreloading ? 'Loading your soundtrack…' : 'Your recap is ready.'}
            </h1>
            {isPreloading ? (
              <div className="space-y-4">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{
                      width: `${preloadTotal > 0 ? Math.round((preloadDone / preloadTotal) * 100) : 8}%`,
                      backgroundColor: theme.accent,
                    }}
                  />
                </div>
                <p className="text-xs text-white/55 tabular-nums">
                  {preloadDone} / {preloadTotal || slides.length} chorus previews buffered
                  {preloadCurrentTitle ? ` · ${preloadCurrentTitle}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('chime')
                    setHasEntered(true)
                  }}
                  className="text-xs font-semibold text-white/45 hover:text-white transition-colors"
                >
                  Skip & open now
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-white/60">
                  {preloadPlayableCount > 0
                    ? `${preloadPlayableCount} chorus previews cached for 6 hours.`
                    : 'Audio previews aren’t playable in this runtime — visuals are all set.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('chime')
                    setHasEntered(true)
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-extrabold text-[#0A0A0F] shadow-xl transition-transform hover:scale-[1.03]"
                  style={{ backgroundColor: theme.accent }}
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Recap
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full max-w-6xl">
            <AnimatePresence mode="wait" initial={false}>
              {phase === 'question' ? (
                <motion.div
                  key={`${currentSlideId}-q`}
                  initial={{ opacity: 0, y: direction >= 0 ? 32 : -32, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: direction >= 0 ? -24 : 24, scale: 0.985 }}
                  transition={{ duration: 0.36, ease: smoothEase }}
                  onClick={goNext}
                  className="cursor-pointer space-y-6 max-w-4xl"
                >
                  <p className="text-xs font-medium uppercase tracking-[0.22em] text-white/45">
                    {pick(LABELS[currentSlideId], randomSeed + slideIndex)}
                  </p>
                  <h1 className="text-5xl sm:text-7xl lg:text-[82px] font-black tracking-[-0.04em] leading-[0.98]">
                    {pick(QUESTIONS[currentSlideId], randomSeed + slideIndex * 3)}
                  </h1>
                  <div className="pt-2 flex items-center gap-4">
                    <span
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold text-[#09090D] shadow-lg transition-transform hover:scale-[1.03]"
                      style={{ backgroundColor: theme.accent }}
                    >
                      Reveal
                      <ChevronRight className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-medium text-white/40">
                      Click, scroll, or press Space
                    </span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`${currentSlideId}-a`}
                  initial={{ opacity: 0, x: direction >= 0 ? 44 : -44 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction >= 0 ? -36 : 36 }}
                  transition={{ duration: 0.38, ease: smoothEase }}
                  className="w-full"
                >
                  {/* 1. OPENER — Editorial Magazine Cover */}
                  {currentSlideId === 'opener' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <div className="lg:col-span-8 space-y-5">
                        <motion.p
                          {...stagger(0)}
                          className="text-xs font-medium uppercase tracking-[0.24em] text-white/50"
                        >
                          {stats.period === 'year' ? 'Annual Recap' : 'Monthly Recap'} · {stats.label}
                        </motion.p>
                        <motion.h1
                          {...stagger(0.06)}
                          className="text-[64px] sm:text-[98px] lg:text-[118px] font-black tracking-[-0.055em] leading-[0.88]"
                        >
                          {stats.label}
                        </motion.h1>
                        <motion.p
                          {...stagger(0.14)}
                          className="text-xl sm:text-2xl text-white/75 max-w-2xl leading-snug"
                        >
                          {pick(OPENER_JABS, randomSeed)}
                        </motion.p>
                        <motion.div
                          {...stagger(0.2)}
                          className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-4 border-t border-white/10 max-w-lg"
                        >
                          <div>
                            <p className="text-2xl sm:text-3xl font-black tabular-nums leading-none">
                              {stats.total_plays.toLocaleString()}
                            </p>
                            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45 mt-1.5">
                              Plays
                            </p>
                          </div>
                          <div>
                            <p className="text-2xl sm:text-3xl font-black tabular-nums leading-none">
                              {stats.unique_tracks.toLocaleString()}
                            </p>
                            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45 mt-1.5">
                              Unique songs
                            </p>
                          </div>
                          <div>
                            <p className="text-2xl sm:text-3xl font-black tabular-nums leading-none">
                              {stats.unique_artists.toLocaleString()}
                            </p>
                            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45 mt-1.5">
                              Artists
                            </p>
                          </div>
                        </motion.div>
                      </div>
                      {topTrack?.thumbnail_url && (
                        <motion.div
                          initial={{ scale: 0.9, rotate: -6, opacity: 0 }}
                          animate={{ scale: 1, rotate: -2, opacity: 1 }}
                          transition={{ duration: 0.5, ease: smoothEase }}
                          className="hidden lg:flex lg:col-span-4 justify-end"
                        >
                          <div className="relative p-3 rounded-[30px] border border-white/15 bg-white/[0.06] shadow-[0_36px_90px_rgba(0,0,0,0.65)]">
                            <img
                              src={getProxyImageUrl(topTrack.thumbnail_url)}
                              alt={topTrack.title}
                              className="w-72 h-72 rounded-[22px] object-cover"
                            />
                            <p className="pt-3 px-1 text-xs font-bold uppercase tracking-[0.2em] text-white/50 truncate max-w-[18rem]">
                              Starring: {topTrack.channel}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {/* 2. FIRST TRACK — Polaroid / Ticket Stub */}
                  {currentSlideId === 'first-track' && stats.first_track && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <motion.div
                        initial={{ opacity: 0, rotate: -5, y: 20 }}
                        animate={{ opacity: 1, rotate: -2.5, y: 0 }}
                        transition={{ duration: 0.48, ease: smoothEase }}
                        className="lg:col-span-5 flex justify-center lg:justify-start"
                      >
                        <div className="w-72 sm:w-80 rounded-[26px] bg-white p-3.5 pb-6 text-[#0A0A0F] shadow-[0_32px_80px_rgba(0,0,0,0.6)]">
                          <img
                            src={getProxyImageUrl(stats.first_track.thumbnail_url)}
                            alt={stats.first_track.title}
                            className="w-full aspect-square rounded-[18px] object-cover bg-black/10"
                          />
                          <div className="pt-4 px-1 flex items-center justify-between gap-2">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-black/45">
                              Track #001
                            </p>
                            <p className="text-[11px] font-bold text-black/55">
                              {formatShortDate(stats.first_track.played_at)}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                      <div className="lg:col-span-7 space-y-4">
                        <motion.p
                          {...stagger(0.04)}
                          className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                        >
                          Where this whole thing started
                        </motion.p>
                        <motion.h2
                          {...stagger(0.1)}
                          className="text-4xl sm:text-6xl font-black tracking-[-0.04em] leading-[1.02] line-clamp-2"
                        >
                          {stats.first_track.title}
                        </motion.h2>
                        <motion.p {...stagger(0.16)} className="text-2xl font-semibold text-white/75">
                          {stats.first_track.channel}
                        </motion.p>
                        <motion.p {...stagger(0.22)} className="text-base text-white/55 max-w-lg pt-1">
                          One innocent press of Play — and suddenly we’re compiling a whole dossier about you.
                        </motion.p>
                      </div>
                    </div>
                  )}

                  {/* 3. TIME — Bento Receipt with Absurd Comparisons */}
                  {currentSlideId === 'time' && (
                    <div className="space-y-8">
                      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                        <div>
                          <motion.p
                            {...stagger(0)}
                            className="text-xs font-medium uppercase tracking-[0.22em] text-white/50 mb-3"
                          >
                            Total Listening Time
                          </motion.p>
                          <motion.div
                            {...stagger(0.06)}
                            className="text-[82px] sm:text-[132px] font-black tracking-[-0.055em] leading-[0.86]"
                          >
                            <CountUp
                              value={stats.total_minutes >= 60 ? stats.total_minutes / 60 : stats.total_minutes}
                              decimals={stats.total_minutes >= 60 ? 1 : 0}
                            />
                            <span
                              className="text-3xl sm:text-5xl font-extrabold ml-3"
                              style={{ color: theme.accent }}
                            >
                              {stats.total_minutes >= 60 ? 'hrs' : 'min'}
                            </span>
                          </motion.div>
                        </div>
                        <motion.p {...stagger(0.14)} className="text-lg text-white/70 max-w-sm">
                          {getTimeJoke(stats.total_minutes, randomSeed)}
                        </motion.p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-2">
                        {getTimeComparisons(stats.total_minutes).map((c, idx) => (
                          <motion.div
                            key={c.label}
                            {...stagger(0.14 + idx * 0.06)}
                            className="border-t border-white/15 pt-4 space-y-1.5"
                          >
                            <p className="text-4xl sm:text-5xl font-black tabular-nums tracking-tight text-white">
                              {c.value}
                            </p>
                            <p className="text-sm text-white/55 leading-snug max-w-[16rem]">{c.label}</p>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 4. STREAK — Pulse & Consistency Strip */}
                  {currentSlideId === 'streak' && (
                    <div className="space-y-8">
                      <motion.p
                        {...stagger(0)}
                        className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                      >
                        Unbroken Streak
                      </motion.p>
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                        <div className="lg:col-span-7">
                          <motion.h2
                            {...stagger(0.06)}
                            className="text-[84px] sm:text-[138px] font-black tracking-[-0.055em] leading-[0.86]"
                          >
                            <CountUp value={stats.longest_streak_days} />
                            <span
                              className="text-3xl sm:text-5xl font-extrabold ml-3"
                              style={{ color: theme.accent }}
                            >
                              {stats.longest_streak_days === 1 ? 'day' : 'days'}
                            </span>
                          </motion.h2>
                          <motion.p {...stagger(0.14)} className="text-xl text-white/75 mt-4">
                            Showed up <span className="font-bold text-white">{stats.active_days} days</span> total — averaging{' '}
                            <span className="font-bold text-white">{formatMinutes(derived.avgMinPerActiveDay)}</span> a day.
                          </motion.p>
                        </div>

                        <motion.div {...stagger(0.18)} className="lg:col-span-5 grid grid-cols-2 gap-8 border-t lg:border-t-0 lg:border-l border-white/15 pt-6 lg:pt-0 lg:pl-8">
                          <div>
                            <p className="text-4xl font-black tabular-nums leading-none">{stats.qualified_plays}</p>
                            <p className="text-xs uppercase tracking-[0.14em] text-white/45 mt-2">Full listens</p>
                          </div>
                          <div>
                            <p className="text-4xl font-black tabular-nums leading-none" style={{ color: theme.soft }}>
                              {derived.loyaltyPct}%
                            </p>
                            <p className="text-xs uppercase tracking-[0.14em] text-white/45 mt-2">Finish rate</p>
                            <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden mt-3">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${derived.loyaltyPct}%`, backgroundColor: theme.accent }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      </div>

                      <motion.div {...stagger(0.22)} className="flex flex-wrap gap-2">
                        {Array.from({ length: Math.min(28, Math.max(7, stats.active_days)) }).map((_, i) => (
                          <span
                            key={i}
                            className="h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full"
                            style={{
                              backgroundColor:
                                i < stats.longest_streak_days
                                  ? theme.accent
                                  : i < stats.active_days
                                    ? 'rgba(255,255,255,0.45)'
                                    : 'rgba(255,255,255,0.12)',
                            }}
                          />
                        ))}
                      </motion.div>
                    </div>
                  )}

                  {/* 5. TOP SONG — Vinyl Spotlight */}
                  {currentSlideId === 'top-song' && topTrack && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <motion.div
                        initial={{ scale: 0.92, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: smoothEase }}
                        className="lg:col-span-5 flex items-center justify-center lg:justify-start"
                      >
                        <div className="relative">
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                            className="hidden sm:flex absolute -right-12 top-1/2 -translate-y-1/2 h-60 w-60 rounded-full border border-white/15 bg-gradient-to-br from-[#1B1B22] via-[#09090D] to-[#23232D] items-center justify-center shadow-2xl"
                          >
                            <div
                              className="h-20 w-20 rounded-full border-4 border-black/50"
                              style={{ backgroundColor: theme.accent }}
                            />
                          </motion.div>
                          <img
                            src={getProxyImageUrl(topTrack.thumbnail_url)}
                            alt={topTrack.title}
                            className="relative z-10 w-64 h-64 sm:w-80 sm:h-80 rounded-[32px] object-cover shadow-[0_32px_80px_rgba(0,0,0,0.68)]"
                          />
                        </div>
                      </motion.div>
                      <div className="lg:col-span-7 space-y-4">
                        <motion.p
                          {...stagger(0.04)}
                          className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                        >
                          #1 Song of {stats.label}
                        </motion.p>
                        <motion.h2
                          {...stagger(0.1)}
                          className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-[-0.04em] leading-[0.98] line-clamp-2"
                        >
                          {topTrack.title}
                        </motion.h2>
                        <motion.p {...stagger(0.15)} className="text-2xl font-semibold text-white/75">
                          {topTrack.channel}
                        </motion.p>
                        <motion.div
                          {...stagger(0.2)}
                          className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-4 border-t border-white/10 max-w-md"
                        >
                          <div>
                            <p className="text-2xl font-black tabular-nums leading-none">{topTrack.play_count}</p>
                            <p className="text-[11px] uppercase tracking-[0.14em] text-white/45 mt-1">Plays</p>
                          </div>
                          <div>
                            <p className="text-2xl font-black tabular-nums leading-none">
                              {formatMinutes(topTrack.listened_minutes)}
                            </p>
                            <p className="text-[11px] uppercase tracking-[0.14em] text-white/45 mt-1">Listened</p>
                          </div>
                          <div>
                            <p className="text-2xl font-black tabular-nums leading-none" style={{ color: theme.soft }}>
                              {topTrack.share_percent}%
                            </p>
                            <p className="text-[11px] uppercase tracking-[0.14em] text-white/45 mt-1">Share</p>
                          </div>
                        </motion.div>
                        {derived.songMargin > 0 && (
                          <motion.p {...stagger(0.24)} className="text-sm text-white/55 pt-1">
                            {derived.songMargin <= 2 ? (
                              <>
                                Barely edged out #2 by{' '}
                                <span className="font-bold text-white">
                                  {derived.songMargin} {derived.songMargin === 1 ? 'play' : 'plays'}
                                </span>
                                . Photo finish.
                              </>
                            ) : (
                              <>
                                Beat #2 by{' '}
                                <span className="font-bold text-white">{derived.songMargin} plays</span>. Not even close.
                              </>
                            )}
                          </motion.p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 6. TOP 5 SONGS — Interactive Ladder with Share Bars */}
                  {currentSlideId === 'top-songs-list' && (
                    <div className="w-full max-w-5xl">
                      <motion.p
                        {...stagger(0)}
                        className="text-xs font-bold uppercase tracking-[0.28em] text-white/55 mb-5"
                      >
                        Top 5 Songs · Click any row to preview
                      </motion.p>
                      <div className="divide-y divide-white/10">
                        {stats.top_tracks.slice(0, 5).map((song, idx) => {
                          const isActive = activeTarget?.video_id === song.video_id
                          const topMinutes = Math.max(1, stats.top_tracks[0].listened_minutes)
                          const barPct = Math.min(100, Math.max(8, Math.round((song.listened_minutes / topMinutes) * 100)))
                          return (
                            <motion.button
                              key={song.video_id}
                              type="button"
                              {...stagger(0.04 + idx * 0.04)}
                              onClick={() => {
                                playUiSound('tap')
                                setManualPreview({
                                  video_id: song.video_id,
                                  title: song.title,
                                  channel: song.channel,
                                  thumbnail_url: song.thumbnail_url,
                                  duration: song.duration,
                                  key: `manual-${song.video_id}-${Date.now()}`,
                                })
                              }}
                              className={`relative w-full py-3.5 px-2 text-left flex items-center gap-4 sm:gap-5 rounded-xl transition-colors ${
                                isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                              }`}
                            >
                              <span
                                className="w-8 text-2xl sm:text-3xl font-black tabular-nums leading-none"
                                style={{ color: idx === 0 || isActive ? theme.accent : 'rgba(255,255,255,0.3)' }}
                              >
                                {idx + 1}
                              </span>
                              <img
                                src={getProxyImageUrl(song.thumbnail_url)}
                                alt={song.title}
                                className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl object-cover flex-shrink-0 shadow-lg"
                              />
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex items-baseline justify-between gap-4">
                                  <p className="text-base sm:text-xl font-extrabold tracking-tight truncate">
                                    {song.title}
                                  </p>
                                  <span className="text-xs sm:text-sm font-bold tabular-nums text-white/75 flex-shrink-0">
                                    {formatMinutes(song.listened_minutes)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <p className="text-xs sm:text-sm text-white/50 truncate">
                                    {song.channel} · {song.play_count} {song.play_count === 1 ? 'play' : 'plays'}
                                  </p>
                                </div>
                                <div className="h-[3px] w-full rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all duration-500"
                                    style={{
                                      width: `${barPct}%`,
                                      backgroundColor: idx === 0 || isActive ? theme.accent : 'rgba(255,255,255,0.45)',
                                    }}
                                  />
                                </div>
                              </div>
                            </motion.button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* 7. TOP ARTIST — Crown & Monopoly Bar */}
                  {currentSlideId === 'top-artist' && stats.top_artists[0] && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <div className="lg:col-span-7 space-y-5 order-2 lg:order-1">
                        <motion.p
                          {...stagger(0.04)}
                          className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                        >
                          #1 Artist
                        </motion.p>
                        <motion.h2
                          {...stagger(0.1)}
                          className="text-5xl sm:text-7xl lg:text-8xl font-black tracking-[-0.045em] leading-[0.94]"
                        >
                          {stats.top_artists[0].artist}
                        </motion.h2>
                        <motion.p {...stagger(0.15)} className="text-xl text-white/75">
                          <span className="font-black text-white">{stats.top_artists[0].share_percent}%</span> of your
                          total listening ({stats.top_artists[0].play_count} plays).
                        </motion.p>
                        <motion.div {...stagger(0.2)} className="space-y-2 max-w-md pt-1">
                          <div className="h-3 rounded-full bg-white/12 overflow-hidden flex">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(8, stats.top_artists[0].share_percent)}%`,
                                backgroundColor: theme.accent,
                              }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                            <span>{stats.top_artists[0].artist}</span>
                            <span>Everyone else ({Math.max(0, 100 - stats.top_artists[0].share_percent)}%)</span>
                          </div>
                        </motion.div>
                      </div>
                      <motion.div
                        initial={{ scale: 0.92, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: smoothEase }}
                        className="lg:col-span-5 flex lg:justify-end order-1 lg:order-2"
                      >
                        <div className="w-60 h-60 sm:w-80 sm:h-80 rounded-full overflow-hidden border border-white/20 shadow-[0_32px_80px_rgba(0,0,0,0.65)] bg-white/10">
                          {stats.top_artists[0].thumbnail_url && (
                            <img
                              src={getProxyImageUrl(stats.top_artists[0].thumbnail_url)}
                              alt={stats.top_artists[0].artist}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                      </motion.div>
                    </div>
                  )}

                  {/* 8. ARTISTS PODIUM — 3-Column Editorial Podium */}
                  {currentSlideId === 'artists-podium' && stats.top_artists.length >= 3 && (
                    <div className="space-y-8">
                      <motion.p
                        {...stagger(0)}
                        className="text-xs font-medium uppercase tracking-[0.22em] text-white/50 text-center"
                      >
                        Your Top 3 Podium
                      </motion.p>
                      <div className="grid grid-cols-3 gap-4 sm:gap-6 items-end max-w-4xl mx-auto">
                        {[
                          { idx: 1, rank: '2', h: 'h-40 sm:h-52', size: 'h-20 w-20 sm:h-28 sm:w-28' },
                          { idx: 0, rank: '1', h: 'h-56 sm:h-72', size: 'h-28 w-28 sm:h-36 sm:w-36' },
                          { idx: 2, rank: '3', h: 'h-32 sm:h-44', size: 'h-16 w-16 sm:h-24 sm:w-24' },
                        ].map((slot) => {
                          const artist = stats.top_artists[slot.idx]
                          if (!artist) return null
                          const isWinner = slot.idx === 0
                          return (
                            <motion.div
                              key={artist.artist}
                              initial={{ opacity: 0, y: 28 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: isWinner ? 0.12 : 0.04 + slot.idx * 0.06, duration: 0.45, ease: smoothEase }}
                              className="flex flex-col items-center text-center gap-3"
                            >
                              <div
                                className={`${slot.size} rounded-full overflow-hidden border-2 bg-white/10 shadow-2xl`}
                                style={{ borderColor: isWinner ? theme.accent : 'rgba(255,255,255,0.2)' }}
                              >
                                {artist.thumbnail_url && (
                                  <img
                                    src={getProxyImageUrl(artist.thumbnail_url)}
                                    alt={artist.artist}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <p className="text-sm sm:text-lg font-extrabold leading-tight line-clamp-2 max-w-[10rem] sm:max-w-[12rem]">
                                {artist.artist}
                              </p>
                              <div
                                className={`w-full ${slot.h} rounded-t-3xl border border-b-0 border-white/15 flex flex-col items-center justify-start pt-5 gap-1`}
                                style={{
                                  background: isWinner
                                    ? `linear-gradient(180deg, ${theme.accent}44 0%, rgba(255,255,255,0.04) 100%)`
                                    : 'rgba(255,255,255,0.06)',
                                }}
                              >
                                <span
                                  className="text-3xl sm:text-5xl font-black tabular-nums leading-none"
                                  style={{ color: isWinner ? theme.soft : 'rgba(255,255,255,0.55)' }}
                                >
                                  #{slot.rank}
                                </span>
                                <span className="text-xs sm:text-sm font-bold text-white/65 tabular-nums">
                                  {artist.share_percent}%
                                </span>
                              </div>
                            </motion.div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* 9. CLOCK — 24-Hour Bars + Time-of-Day Breakdown */}
                  {currentSlideId === 'clock' && (
                    <div className="w-full max-w-5xl space-y-6">
                      <div>
                        <motion.p
                          {...stagger(0)}
                          className="text-xs font-medium uppercase tracking-[0.22em] text-white/50 mb-2"
                        >
                          Peak Hour · Loudest day: {stats.peak_weekday}
                        </motion.p>
                        <motion.div {...stagger(0.06)} className="flex flex-wrap items-baseline gap-4">
                          <h2 className="text-6xl sm:text-8xl font-black tracking-[-0.05em] leading-none">
                            {formatHour(stats.peak_hour)}
                          </h2>
                          <span className="text-2xl sm:text-3xl font-bold" style={{ color: theme.soft }}>
                            {stats.clock_persona.title}
                          </span>
                        </motion.div>
                      </div>

                      <div className="h-40 sm:h-48 flex items-end gap-1.5 sm:gap-2">
                        {stats.hourly_activity.map((count, h) => {
                          const heightPct = Math.max(6, (count / maxHourly) * 100)
                          const isPeak = h === stats.peak_hour
                          return (
                            <motion.div
                              key={h}
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ delay: 0.06 + h * 0.01, duration: 0.34, ease: smoothEase }}
                              style={{
                                transformOrigin: 'bottom',
                                height: `${heightPct}%`,
                                backgroundColor: isPeak
                                  ? theme.accent
                                  : count > 0
                                    ? 'rgba(255,255,255,0.62)'
                                    : 'rgba(255,255,255,0.1)',
                              }}
                              title={`${formatHour(h)}: ${count} plays`}
                              className="flex-1 rounded-full"
                            />
                          )
                        })}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                        {[
                          { label: 'Morning', pct: derived.morningPct },
                          { label: 'Afternoon', pct: derived.dayPct },
                          { label: 'Evening', pct: derived.eveningPct },
                          { label: 'Late night', pct: derived.nightPct },
                        ].map((slot) => (
                          <div key={slot.label} className={`${CARD_CLASS} px-4 py-3 flex items-center justify-between`}>
                            <span className="text-xs text-white/60">{slot.label}</span>
                            <span className="text-sm font-black tabular-nums">{slot.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 10. OBSESSION — Case File / Evidence Stamp */}
                  {currentSlideId === 'obsession' && stats.obsession && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <div className="lg:col-span-7 space-y-4">
                        <motion.span
                          {...stagger(0)}
                          className="inline-block rounded-lg border-2 px-3 py-1 text-[11px] font-black uppercase tracking-[0.26em] -rotate-2"
                          style={{ borderColor: theme.accent, color: theme.accent }}
                        >
                          {pick(OBSESSION_STAMP, randomSeed)}
                        </motion.span>
                        <motion.h2
                          {...stagger(0.06)}
                          className="text-[64px] sm:text-[106px] font-black tracking-[-0.05em] leading-[0.88]"
                        >
                          {stats.obsession.count}× in one day.
                        </motion.h2>
                        <motion.p {...stagger(0.12)} className="text-2xl font-bold text-white/90 pt-1">
                          {stats.obsession.title}
                        </motion.p>
                        <motion.p {...stagger(0.18)} className="text-base text-white/60">
                          {stats.obsession.channel} · {formatShortDate(stats.obsession.day)}
                        </motion.p>
                      </div>
                      <motion.div
                        initial={{ scale: 0.92, rotate: 4, opacity: 0 }}
                        animate={{ scale: 1, rotate: 2, opacity: 1 }}
                        transition={{ duration: 0.45, ease: smoothEase }}
                        className="lg:col-span-5 flex lg:justify-end"
                      >
                        <img
                          src={getProxyImageUrl(stats.obsession.thumbnail_url)}
                          alt={stats.obsession.title}
                          className="w-60 h-60 sm:w-76 sm:h-76 rounded-[32px] object-cover shadow-[0_32px_80px_rgba(0,0,0,0.65)]"
                        />
                      </motion.div>
                    </div>
                  )}

                  {/* 11. DISCOVERY — DNA Scorecard + Where You Pressed Play */}
                  {currentSlideId === 'discovery' && (
                    <div className="w-full max-w-5xl space-y-7">
                      <motion.p
                        {...stagger(0)}
                        className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                      >
                        Listening DNA
                      </motion.p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <motion.div {...stagger(0.06)} className={`${CARD_CLASS} p-6 space-y-1`}>
                          <p className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums">
                            {stats.discovery_ratio}%
                          </p>
                          <p className="text-sm font-bold text-white/80">Discovery ratio</p>
                          <p className="text-xs text-white/50">
                            {stats.unique_tracks} unique songs across {stats.total_plays} plays
                          </p>
                        </motion.div>
                        <motion.div {...stagger(0.1)} className={`${CARD_CLASS} p-6 space-y-1`}>
                          <p className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums" style={{ color: theme.soft }}>
                            {stats.skip_rate}%
                          </p>
                          <p className="text-sm font-bold text-white/80">Skip rate ({stats.total_skips})</p>
                          <p className="text-xs text-white/50">{pick(SKIP_JABS[skipMood], randomSeed)}</p>
                        </motion.div>
                        <motion.div {...stagger(0.14)} className={`${CARD_CLASS} p-6 space-y-1`}>
                          <p className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums">
                            {derived.repeatFactor.toFixed(1)}×
                          </p>
                          <p className="text-sm font-bold text-white/80">Replay factor</p>
                          <p className="text-xs text-white/50">Average loops per song</p>
                        </motion.div>
                      </div>

                      {derived.contexts.length > 0 && (
                        <motion.div {...stagger(0.2)} className={`${CARD_CLASS} p-5 space-y-3`}>
                          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/50">
                            Where you hit play
                          </p>
                          <div className="space-y-2.5">
                            {derived.contexts.map(([ctx, count]) => {
                              const pct = Math.max(6, Math.round((count / derived.contextTotal) * 100))
                              return (
                                <div key={ctx} className="flex items-center gap-4">
                                  <span className="w-28 text-xs font-bold text-white/80 truncate">
                                    {formatContextName(ctx)}
                                  </span>
                                  <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{ width: `${pct}%`, backgroundColor: theme.accent }}
                                    />
                                  </div>
                                  <span className="w-10 text-right text-xs font-bold tabular-nums text-white/65">
                                    {pct}%
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {/* 12. TRIVIA — Wildcard Computed Stat */}
                  {currentSlideId === 'trivia' && (
                    <div className="max-w-4xl space-y-5">
                      <motion.p
                        {...stagger(0)}
                        className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                      >
                        Bonus Stat · {derived.trivia.badge}
                      </motion.p>
                      <motion.h2
                        {...stagger(0.06)}
                        className="text-[88px] sm:text-[148px] font-black tracking-[-0.06em] leading-[0.86] tabular-nums"
                        style={{ color: theme.soft }}
                      >
                        {derived.trivia.headline}
                      </motion.h2>
                      <motion.p {...stagger(0.12)} className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                        {derived.trivia.title}
                      </motion.p>
                      <motion.p {...stagger(0.18)} className="text-lg text-white/65 max-w-2xl">
                        {derived.trivia.quip}
                      </motion.p>
                    </div>
                  )}

                  {/* 13. MOMENT — Saved Highlight(s) & Search Confession */}
                  {currentSlideId === 'moment' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      {stats.favorite_highlight && (
                        <motion.div
                          {...stagger(0.05)}
                          className={`${CARD_CLASS} p-6 sm:p-7 space-y-5 ${
                            stats.top_search ? 'lg:col-span-7' : 'lg:col-span-12'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/50">
                              Saved Highlight
                            </p>
                            {stats.total_highlights > 1 && (
                              <span className="text-xs font-bold text-white/50">
                                {stats.total_highlights} total saved
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-5">
                            <img
                              src={getProxyImageUrl(stats.favorite_highlight.thumbnail_url)}
                              alt={stats.favorite_highlight.title}
                              className="h-24 w-24 rounded-2xl object-cover flex-shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <h3 className="text-2xl sm:text-3xl font-black tracking-tight line-clamp-2">
                                {stats.favorite_highlight.title}
                              </h3>
                              <p className="text-sm text-white/60">
                                {stats.favorite_highlight.channel} · Bookmarked at{' '}
                                <span className="font-bold" style={{ color: theme.soft }}>
                                  {stats.favorite_highlight.timestamp_label}
                                </span>
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {stats.top_search && (
                        <motion.div
                          {...stagger(0.12)}
                          className={`${CARD_CLASS} p-6 sm:p-7 flex flex-col justify-between gap-4 ${
                            stats.favorite_highlight ? 'lg:col-span-5' : 'lg:col-span-12'
                          }`}
                        >
                          <p className="text-xs font-bold uppercase tracking-[0.24em] text-white/55">
                            Most Searched Query
                          </p>
                          <p className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                            “{stats.top_search.query}”
                          </p>
                          <p className="text-sm text-white/60">
                            Typed <span className="font-bold text-white">{stats.top_search.count} times</span> like it owed you answers.
                          </p>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {/* 14. VERDICT — Final Poster & Export */}
                  {currentSlideId === 'verdict' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <div className="lg:col-span-6 space-y-4">
                        <motion.p
                          {...stagger(0)}
                          className="text-xs font-medium uppercase tracking-[0.22em] text-white/50"
                        >
                          Official Verdict · {stats.label}
                        </motion.p>
                        <motion.h2
                          {...stagger(0.06)}
                          className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-[-0.04em] leading-[0.98]"
                        >
                          {stats.listening_persona.title}
                        </motion.h2>
                        <motion.p {...stagger(0.12)} className="text-lg text-white/75 max-w-md">
                          {stats.listening_persona.tagline}
                        </motion.p>
                        <motion.p {...stagger(0.16)} className="text-xs font-medium text-white/45">
                          {pick(VERDICT_SIDE_NOTES, randomSeed)}
                        </motion.p>
                        <motion.div {...stagger(0.2)} className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={handleExportReceipt}
                            disabled={isExporting}
                            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#0A0A0F] hover:scale-[1.03] transition-transform disabled:opacity-60"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {isExporting ? 'Saving…' : 'Save Receipt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDirection(-1)
                              setSlideIndex(0)
                              setPhase('question')
                              setRandomSeed(Math.floor(Math.random() * 10_000))
                              playUiSound('tap')
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold ${PILL_CLASS}`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Replay
                          </button>
                        </motion.div>
                      </div>

                      <motion.div
                        {...stagger(0.14)}
                        className="lg:col-span-6 space-y-6 border-l border-white/15 pl-6 sm:pl-10"
                      >
                        <div className="grid grid-cols-3 gap-3 pb-1">
                          <div>
                            <p className="text-2xl font-black tabular-nums">{formatMinutes(stats.total_minutes)}</p>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">Listened</p>
                          </div>
                          <div>
                            <p className="text-2xl font-black tabular-nums">{stats.total_plays}</p>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">Plays</p>
                          </div>
                          <div>
                            <p className="text-2xl font-black tabular-nums">{stats.longest_streak_days}d</p>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">Streak</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45 mb-2.5">
                            Top Songs
                          </p>
                          <div className="space-y-1.5">
                            {stats.top_tracks.slice(0, 5).map((t, i) => (
                              <p key={t.video_id} className="text-sm sm:text-base font-bold truncate">
                                <span className="text-white/35 mr-3 tabular-nums">{i + 1}</span>
                                {t.title}
                              </p>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/45 mb-2.5">
                            Top Artists
                          </p>
                          <div className="space-y-1.5">
                            {stats.top_artists.slice(0, 5).map((a, i) => (
                              <p key={a.artist} className="text-sm sm:text-base font-bold truncate">
                                <span className="text-white/35 mr-3 tabular-nums">{i + 1}</span>
                                {a.artist}
                              </p>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Bottom Bar */}
      <footer className="relative z-20 px-6 sm:px-10 pb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          {activePreviewTitle && (
            <button
              type="button"
              onClick={() => setIsMuted((v) => !v)}
              className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full max-w-[340px] ${PILL_CLASS}`}
            >
              <div className="flex items-end gap-[2px] h-3 flex-shrink-0">
                <span
                  className={`w-[2px] rounded-t-sm ${isPreviewPlaying && !isMuted ? 'animate-equalizer' : ''}`}
                  style={{ backgroundColor: theme.accent, height: isPreviewPlaying && !isMuted ? '12px' : '4px' }}
                />
                <span
                  className={`w-[2px] rounded-t-sm ${isPreviewPlaying && !isMuted ? 'animate-equalizer-2' : ''}`}
                  style={{ backgroundColor: theme.accent, height: isPreviewPlaying && !isMuted ? '12px' : '4px' }}
                />
                <span
                  className={`w-[2px] rounded-t-sm ${isPreviewPlaying && !isMuted ? 'animate-equalizer-3' : ''}`}
                  style={{ backgroundColor: theme.accent, height: isPreviewPlaying && !isMuted ? '12px' : '4px' }}
                />
              </div>
              <span className="text-xs font-semibold truncate text-white/90">{activePreviewTitle}</span>
            </button>
          )}
        </div>

        {hasData && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrev}
              disabled={slideIndex === 0 && phase === 'question'}
              aria-label="Previous"
              className={`h-10 w-10 rounded-full flex items-center justify-center disabled:opacity-30 ${PILL_CLASS}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={slideIndex === slides.length - 1 && phase === 'answer'}
              aria-label="Next"
              className={`h-10 w-10 rounded-full flex items-center justify-center disabled:opacity-30 ${PILL_CLASS}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </footer>
    </div>
  )
}
