import type { ReactNode } from 'react'
import { Tooltip } from './Tooltip'
import {
  ChevronDown,
  ChevronUp,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'

export const PlayIcon = Play
export const PauseIcon = Pause
export const PrevIcon = SkipBack
export const NextIcon = SkipForward
export const RepeatIcon = Repeat
export const VolumeHighIcon = Volume2
export const VolumeLowIcon = Volume1
export const MuteIcon = VolumeX
export const QueueIcon = ListMusic
export const ChevronUpIcon = ChevronUp
export const ChevronDownIcon = ChevronDown

export function ShuffleIcon({ active = false }: { active?: boolean }) {
  return <Shuffle className={active ? 'stroke-[2.4]' : undefined} aria-hidden="true" />
}

export function IconButton({
  label,
  title = label,
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  title?: string
  children: ReactNode
}) {
  return (
    <Tooltip content={title} position="top">
      <button
        {...props}
        aria-label={label}
        className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-md transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:active:scale-100 [&_svg]:h-4 [&_svg]:w-4 ${className}`}
      >
        {children}
      </button>
    </Tooltip>
  )
}

// accent token hex value — must match tailwind.config.ts accent.DEFAULT
const ACCENT_HEX = '#c8773a'
// unplayed track color — matches border.default token
const TRACK_HEX = '#3d342b'

export function RangeSlider({
  value,
  max,
  onChange,
  disabled = false,
  label,
  className = 'w-full',
}: {
  value: number
  max: number
  onChange: (v: number) => void
  disabled?: boolean
  label: string
  className?: string
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0

  return (
    <input
      aria-label={label}
      type="range"
      min={0}
      max={max}
      step={max > 2 ? 1 : 0.01}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`${className} h-5 cursor-pointer appearance-none rounded-full disabled:cursor-not-allowed disabled:opacity-50`}
      style={{
        background: `linear-gradient(to right, ${ACCENT_HEX} ${pct}%, ${TRACK_HEX} ${pct}%)`,
        accentColor: ACCENT_HEX,
      }}
    />
  )
}
