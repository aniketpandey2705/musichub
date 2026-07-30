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
  return <Shuffle className={active ? 'stroke-[2.5]' : 'stroke-[2]'} aria-hidden="true" />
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
        className={`
          inline-flex min-h-9 min-w-9 items-center justify-center rounded-nb
          border-3 border-transparent
          transition-all duration-150 btn-press
          hover:border-nb-black hover:shadow-nb
          active:translate-x-[2px] active:translate-y-[2px] active:shadow-nb-pressed
          focus:outline-none focus-visible:ring-2 focus-visible:ring-accent
          disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-transparent disabled:hover:shadow-none disabled:active:translate-x-0 disabled:active:translate-y-0
          [&_svg]:h-[20px] [&_svg]:w-[20px]
          ${className}
        `}
      >
        {children}
      </button>
    </Tooltip>
  )
}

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
      className={`${className} h-5 cursor-pointer appearance-none rounded-nb disabled:cursor-not-allowed disabled:opacity-50`}
      style={{
        background: `linear-gradient(to right, var(--accent-primary, #111111) ${pct}%, #FAFAFA ${pct}%)`,
        accentColor: 'var(--accent-primary, #111111)',
      }}
    />
  )
}
