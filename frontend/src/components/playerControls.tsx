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
          inline-flex h-9 w-9 items-center justify-center rounded-full
          border border-transparent
          transition-all duration-200 btn-press hover:scale-105 active:scale-95
          hover:bg-white/[0.08] hover:border-glass-border
          focus:outline-none
          disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:border-transparent disabled:hover:scale-100 disabled:active:scale-100
          [&_svg]:h-4 [&_svg]:w-4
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
    <div className={`relative flex items-center group/slider h-4 ${className}`}>
      {/* Background track & active glowing fill */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 rounded-full bg-white/20 overflow-hidden group-hover/slider:h-1.5 transition-all">
        <div
          className="h-full bg-white transition-all duration-75"
          style={{ width: `${pct}%` }}
        />
      </div>
      {/* Dynamic knob handle */}
      <div
        className="pointer-events-none absolute h-3 w-3 rounded-full bg-white shadow-md -translate-x-1/2 top-1/2 -translate-y-1/2 opacity-0 transition-all group-hover/slider:opacity-100 group-hover/slider:scale-110"
        style={{ left: `${pct}%` }}
      />
      {/* The actual invisible input on top */}
      <input
        aria-label={label}
        type="range"
        min={0}
        max={max}
        step={max > 2 ? 1 : 0.01}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full h-full cursor-pointer appearance-none opacity-0 focus:outline-none disabled:cursor-not-allowed disabled:opacity-0 z-10 m-0"
      />
    </div>
  )
}

