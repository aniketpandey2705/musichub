import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Heart,
  Maximize2,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { getLensDisplacementMap } from '@/components/LiquidGlassButton'
import { useSongColor } from '@/utils/useSongColor'
import { getProxyImageUrl } from '@/utils/image'
import { formatDuration } from '@/utils/format'

export function MiniWidget() {
  const [expanded, setExpanded] = useState(false)
  const [state, setState] = useState<MiniWidgetTrackState | null>(null)
  const [isSeeking, setIsSeeking] = useState(false)
  const [seekTime, setSeekTime] = useState(0)
  const draggingRef = useRef(false)
  const didDragRef = useRef(false)
  const startPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const lastPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  // Make window background truly transparent for Electron frameless glass
  useEffect(() => {
    const rootEl = document.getElementById('root')
    const prevHtmlBg = document.documentElement.style.background
    const prevBodyBg = document.body.style.background
    const prevRootBg = rootEl?.style.background || ''
    document.documentElement.classList.add('mini-widget-mode')
    document.documentElement.style.setProperty('background', 'transparent', 'important')
    document.body.style.setProperty('background', 'transparent', 'important')
    rootEl?.style.setProperty('background', 'transparent', 'important')
    return () => {
      document.documentElement.classList.remove('mini-widget-mode')
      document.documentElement.style.background = prevHtmlBg
      document.body.style.background = prevBodyBg
      if (rootEl) rootEl.style.background = prevRootBg
    }
  }, [])

  useEffect(() => {
    const unsub = window.electronAPI?.onWidgetState?.((next) => {
      setState(next)
      if (!isSeeking && next) {
        setSeekTime(next.currentTime)
      }
    })
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [isSeeking])

  // Pointer-based window dragging (reliable on Windows transparent Electron windows)
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return
      if (Math.hypot(e.screenX - startPosRef.current.x, e.screenY - startPosRef.current.y) > 4) {
        didDragRef.current = true
      }
      const dx = e.screenX - lastPosRef.current.x
      const dy = e.screenY - lastPosRef.current.y
      if (dx !== 0 || dy !== 0) {
        lastPosRef.current = { x: e.screenX, y: e.screenY }
        window.electronAPI?.moveMiniWidget?.(dx, dy)
      }
    }
    const onMouseUp = () => {
      draggingRef.current = false
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  const handleDragStart = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    draggingRef.current = true
    didDragRef.current = false
    startPosRef.current = { x: e.screenX, y: e.screenY }
    lastPosRef.current = { x: e.screenX, y: e.screenY }
  }

  const stopDrag = (e: React.MouseEvent) => {
    e.stopPropagation()
  }

  const songPalette = useSongColor(state?.thumbnail_url, state?.video_id)
  const accentColor = songPalette.primary || '#FF2D55'

  const cardLensMap = useMemo(() => getLensDisplacementMap(360, 184, 26), [])

  const sendCmd = (cmd: MiniWidgetCommand) => {
    window.electronAPI?.sendWidgetCommand?.(cmd)
  }

  const toggleExpanded = (next: boolean) => {
    setExpanded(next)
    window.electronAPI?.resizeMiniWidget?.(next)
  }

  const displayTime = Math.floor(isSeeking ? seekTime : (state?.currentTime ?? 0))
  const duration = Math.floor(state?.duration || 0)
  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0

  if (!expanded) {
    // ── Collapsed Floating Native Acrylic Pill (276x66) ─────────────────────
    return (
      <div
        onMouseDown={handleDragStart}
        className="w-screen h-screen flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
      >
        <motion.div
          initial={{ opacity: 0, y: -14, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="relative overflow-hidden w-full h-full flex items-center px-2.5 gap-2"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(16,16,22,0.28) 50%, rgba(255,255,255,0.04) 100%)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -1px 0 rgba(255,255,255,0.12)',
          }}
        >
          {/* Left: Compact Circular Artwork (click to expand) */}
          <button
            type="button"
            onMouseDown={stopDrag}
            onClick={() => toggleExpanded(true)}
            className="relative z-10 w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-white/30 shadow-md hover:scale-105 transition-transform cursor-pointer"
            title="Expand player"
          >
            {state?.thumbnail_url ? (
              <img
                src={getProxyImageUrl(state.thumbnail_url)}
                alt={state.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-white/10 flex items-center justify-center">
                <Music2 className="w-4 h-4 text-white/75" />
              </div>
            )}
          </button>

          {/* Center/Right: Title + Compact Controls */}
          <div className="relative z-10 flex-1 min-w-0 flex flex-col items-center justify-center pb-1.5">
            <button
              type="button"
              onMouseDown={stopDrag}
              onClick={() => toggleExpanded(true)}
              className="w-full text-center truncate text-[11px] font-bold text-[#ffffff] tracking-tight drop-shadow-sm hover:opacity-85 transition-opacity cursor-pointer"
              title="Click to expand"
            >
              {state ? `${state.title} • ${state.channel}` : 'Nothing playing'}
            </button>

            <div className="flex items-center justify-center gap-3.5 mt-0.5" onMouseDown={stopDrag}>
              <button
                type="button"
                onClick={() => sendCmd({ type: 'prev' })}
                className="text-white/90 hover:text-[#ffffff] transition-colors p-0.5 cursor-pointer"
                aria-label="Previous"
              >
                <SkipBack className="w-3.5 h-3.5 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => sendCmd({ type: 'toggle' })}
                className="text-[#ffffff] hover:scale-110 transition-transform p-0.5 cursor-pointer"
                aria-label={state?.isPlaying ? 'Pause' : 'Play'}
              >
                {state?.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => sendCmd({ type: 'next' })}
                className="text-white/90 hover:text-[#ffffff] transition-colors p-0.5 cursor-pointer"
                aria-label="Next"
              >
                <SkipForward className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </div>

          {/* Flowing Waves at Bottom */}
          <svg
            viewBox="0 0 232 12"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-2.5 opacity-90"
          >
            <motion.path
              d="M0 12 Q 35 12, 70 6 T 135 5 T 190 8 T 232 12 Z"
              fill={accentColor}
              fillOpacity={0.55}
              animate={
                state?.isPlaying
                  ? {
                      d: [
                        'M0 12 Q 35 12, 70 6 T 135 5 T 190 8 T 232 12 Z',
                        'M0 12 Q 48 6, 92 4 T 155 8 T 202 5 T 232 12 Z',
                        'M0 12 Q 35 12, 70 6 T 135 5 T 190 8 T 232 12 Z',
                      ],
                    }
                  : undefined
              }
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.path
              d="M0 12 Q 52 8, 102 4 T 165 7 T 212 9 T 232 12 Z"
              fill="#FF6B81"
              fillOpacity={0.45}
              animate={
                state?.isPlaying
                  ? {
                      d: [
                        'M0 12 Q 52 8, 102 4 T 165 7 T 212 9 T 232 12 Z',
                        'M0 12 Q 28 7, 84 8 T 145 3 T 198 8 T 232 12 Z',
                        'M0 12 Q 52 8, 102 4 T 165 7 T 212 9 T 232 12 Z',
                      ],
                    }
                  : undefined
              }
              transition={{ duration: 3.0, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>
        </motion.div>
      </div>
    )
  }

  // ── Expanded Floating Native Acrylic Card (360x184) ──────────────────────
  return (
    <div
      onMouseDown={handleDragStart}
      onClick={() => {
        if (!didDragRef.current) toggleExpanded(false)
      }}
      className="w-screen h-screen flex items-center justify-center select-none cursor-pointer active:cursor-grabbing"
      title="Click to collapse"
    >
      <div
        className="relative overflow-hidden w-full h-full px-4 py-3.5 flex flex-col justify-between"
        style={{
          background:
            'linear-gradient(145deg, rgba(14,13,18,0.45) 0%, rgba(10,10,14,0.40) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.40), inset 0 -1px 1px rgba(255,255,255,0.12)',
        }}
      >
        {/* Optical Lens Refraction Filter */}
        {cardLensMap && (
          <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none' }}>
            <defs>
              <filter id="mini-card-lens" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
                <feImage href={cardLensMap} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="lens" />
                <feDisplacementMap in="SourceGraphic" in2="lens" scale={22} xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
          </svg>
        )}

        {/* Clear Dimmed Album Art Cover Background */}
        {state?.thumbnail_url && (
          <img
            src={getProxyImageUrl(state.thumbnail_url)}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80"
          />
        )}
        {/* Soft Dimming Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,10,14,0.42) 0%, rgba(10,10,14,0.34) 45%, rgba(8,8,12,0.68) 100%)',
          }}
        />

        {/* Top Bar: App label + Restore button */}
        <div className="relative z-20 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-white/85 drop-shadow-sm tracking-tight">
            Audixel
          </span>
          <div className="flex items-center gap-1.5" onMouseDown={stopDrag} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => window.electronAPI?.restoreMainWindow?.()}
              className="w-6 h-6 rounded-full bg-white/[0.14] hover:bg-white/[0.24] border border-white/25 flex items-center justify-center text-[#ffffff] transition-colors cursor-pointer"
              title="Open main window"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Center: Song Title & Artist */}
        <div className="relative z-20 text-center px-2">
          <p className="text-[13px] font-bold text-[#ffffff] truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            {state ? `♪ ${state.title} • ${state.channel}` : 'Nothing playing'}
          </p>
        </div>

        {/* Clean Real-Time Scrubber + Timestamps */}
        <div className="relative z-20 space-y-1" onMouseDown={stopDrag} onClick={(e) => e.stopPropagation()}>
          <div className="relative h-4 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${progressPct}%`,
                  background: `linear-gradient(90deg, ${accentColor}, #FF5C77)`,
                }}
              />
            </div>
            <div
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#ffffff] shadow-md"
              style={{
                left: `${progressPct}%`,
                backgroundColor: accentColor,
              }}
            />
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={displayTime}
              onChange={(e) => {
                setIsSeeking(true)
                setSeekTime(Number(e.target.value))
              }}
              onMouseUp={(e) => {
                const val = Number((e.target as HTMLInputElement).value)
                setIsSeeking(false)
                sendCmd({ type: 'seek', value: val })
              }}
              onTouchEnd={(e) => {
                const val = Number((e.target as HTMLInputElement).value)
                setIsSeeking(false)
                sendCmd({ type: 'seek', value: val })
              }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              aria-label="Seek"
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums text-white/80 drop-shadow-sm">
            <span>{formatDuration(displayTime)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Bottom Glass Droplet Controls */}
        <div className="relative z-20 flex items-center justify-between px-1" onMouseDown={stopDrag} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => sendCmd({ type: 'toggleLike' })}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              state?.isFavorite ? 'text-[#FF2D55]' : 'text-white/85 hover:text-[#ffffff]'
            }`}
            title={state?.isFavorite ? 'Unlike' : 'Like'}
          >
            <Heart className={`w-4 h-4 ${state?.isFavorite ? 'fill-current' : ''}`} />
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => sendCmd({ type: 'prev' })}
              className="w-9 h-9 rounded-full bg-white/[0.15] hover:bg-white/[0.25] border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)] flex items-center justify-center text-[#ffffff] transition-all cursor-pointer"
              aria-label="Previous"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => sendCmd({ type: 'toggle' })}
              className="w-10 h-10 rounded-full bg-white/[0.20] hover:bg-white/[0.30] border border-white/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55)] flex items-center justify-center text-[#ffffff] transition-all cursor-pointer"
              aria-label={state?.isPlaying ? 'Pause' : 'Play'}
            >
              {state?.isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => sendCmd({ type: 'next' })}
              className="w-9 h-9 rounded-full bg-white/[0.15] hover:bg-white/[0.25] border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)] flex items-center justify-center text-[#ffffff] transition-all cursor-pointer"
              aria-label="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>

          <div className="w-8 h-8" />
        </div>
      </div>
    </div>
  )
}
