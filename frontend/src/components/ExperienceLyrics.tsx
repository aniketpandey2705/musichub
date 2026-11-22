import React, { useMemo, useState, useEffect, useRef, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Minus, Plus, Timer } from 'lucide-react'
import { subscribeToPlaybackTime, playbackTimeRef } from '@/utils/usePlaybackTime'

export interface SyncedLine {
  time: number
  text: string
}

interface WordTiming {
  text: string
  startTime: number
  endTime: number
}

interface ScatterZone {
  top: string
  left?: string
  right?: string
  align: 'left' | 'center' | 'right'
  maxWidth: string
}

interface ProcessedLine {
  lineIndex: number
  time: number
  text: string
  duration: number
  words: WordTiming[]
  zone: ScatterZone
}

// Dynamic spatial anchor zones scattered across the fullscreen canvas
// Safe boundaries (vertical 20% - 62%) so text never clashes with top bar or bottom transport
// Every line stays strictly horizontal (0deg rotation)
const SCATTER_ZONES: ScatterZone[] = [
  // 0: Upper-Left
  { top: '22%', left: '8%', align: 'left', maxWidth: '75%' },
  // 1: Center-Right
  { top: '42%', right: '8%', align: 'right', maxWidth: '75%' },
  // 2: Upper-Right
  { top: '25%', right: '10%', align: 'right', maxWidth: '75%' },
  // 3: Lower-Left
  { top: '56%', left: '10%', align: 'left', maxWidth: '75%' },
  // 4: Center-Left
  { top: '38%', left: '8%', align: 'left', maxWidth: '75%' },
  // 5: Lower-Right
  { top: '58%', right: '10%', align: 'right', maxWidth: '75%' },
  // 6: Upper-Center
  { top: '28%', left: '12%', align: 'center', maxWidth: '76%' },
  // 7: Mid-Center
  { top: '48%', left: '12%', align: 'center', maxWidth: '76%' },
]

export interface EdgeLightStreakProps {
  active?: boolean
  primaryColor?: string
  secondaryColor?: string
}

/**
 * Luminous Edge Light Streak
 * A high-velocity rotating laser beam sweeping around the perimeter of the screen
 * - Expanded long gradient comet tail
 * - ZERO static lines or borders — only the moving light streak itself is visible
 * - Themed with the song's extracted color palette
 */
export const EdgeLightStreak = memo(function EdgeLightStreak({
  active = true,
  primaryColor = '#FF2D55',
  secondaryColor = '#FF6B81',
}: EdgeLightStreakProps) {
  if (!active) return null

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30 select-none">
      {/* Soothing Outer Neon Glow Layer */}
      <div 
        className="w-full h-full relative"
        style={{
          filter: `drop-shadow(0 0 8px ${primaryColor}99) drop-shadow(0 0 20px ${primaryColor}55)`,
        }}
      >
        {/* Masked Border Container (Only the 3px perimeter is rendered; zero static lines) */}
        <div className="w-full h-full relative overflow-hidden edge-beam-container">
          {/* Smooth, soothing rotating beam with seamless tapered gradient */}
          <div
            className="absolute inset-[-150%] streak-beam-spin pointer-events-none"
            style={{
              background: `conic-gradient(from 0deg at 50% 50%, 
                transparent 0deg, 
                transparent 180deg, 
                ${primaryColor}00 180deg,
                ${primaryColor}12 210deg, 
                ${primaryColor}35 245deg, 
                ${secondaryColor}70 285deg, 
                ${secondaryColor} 320deg, 
                ${primaryColor} 344deg, 
                #FFFFFF 352deg,
                ${primaryColor} 357deg,
                transparent 360deg
              )`,
            }}
          />
        </div>
      </div>
    </div>
  )
})

export interface LyricsSyncTweakProps {
  offset: number
  onChange: (newOffset: number) => void
  className?: string
}

/**
 * Lyrics Sync Calibration Pill
 * Allows user to nudge subtitle ahead (earlier, e.g. -0.2s) or delay (later, e.g. +0.2s)
 * Clicking the center badge resets sync to 0.0s.
 */
export const LyricsSyncTweak = memo(function LyricsSyncTweak({
  offset,
  onChange,
  className = '',
}: LyricsSyncTweakProps) {
  const step = 0.2

  const handleAhead = (e: React.MouseEvent) => {
    e.stopPropagation()
    // Ahead: subtract step (makes lyrics show earlier)
    const next = Math.max(-10, Math.round((offset - step) * 10) / 10)
    onChange(next)
  }

  const handleDelay = (e: React.MouseEvent) => {
    e.stopPropagation()
    // Delay: add step (makes lyrics show later)
    const next = Math.min(10, Math.round((offset + step) * 10) / 10)
    onChange(next)
  }

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange(0)
  }

  const isOffsetActive = offset !== 0
  const formattedOffset = offset === 0 ? '0.0s' : `${offset > 0 ? '+' : ''}${offset.toFixed(1)}s`

  return (
    <div 
      className={`inline-flex items-center bg-white/[0.06] border border-white/10 rounded-full px-1 py-0.5 backdrop-blur-md select-none transition-all ${className}`}
      title="Subtitle Timing Sync: Click [-] for Ahead (earlier), [+] for Delay (later), or click time to reset"
    >
      {/* Move Ahead (Earlier) */}
      <button
        type="button"
        onClick={handleAhead}
        className="flex items-center justify-center h-7 w-7 rounded-full text-white/60 hover:text-white hover:bg-white/10 active:scale-90 transition-all"
        title="Subtitle Ahead (-0.2s earlier)"
        aria-label="Subtitle ahead by 0.2s"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      {/* Sync Status / Reset Button */}
      <button
        type="button"
        onClick={handleReset}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold tabular-nums transition-all ${
          isOffsetActive
            ? 'text-accent hover:bg-white/10'
            : 'text-white/70 hover:text-white hover:bg-white/10'
        }`}
        title={isOffsetActive ? "Click to reset subtitle sync (0.0s)" : "Subtitle Sync (0.0s)"}
      >
        <Timer className={`h-3 w-3 ${isOffsetActive ? 'text-accent' : 'text-white/50'}`} />
        <span>{formattedOffset}</span>
      </button>

      {/* Delay (Later) */}
      <button
        type="button"
        onClick={handleDelay}
        className="flex items-center justify-center h-7 w-7 rounded-full text-white/60 hover:text-white hover:bg-white/10 active:scale-90 transition-all"
        title="Subtitle Delay (+0.2s later)"
        aria-label="Subtitle delay by 0.2s"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  )
})

interface ExperienceLyricsProps {
  syncedLines: SyncedLine[]
  seek: (time: number) => void
  isImmersive?: boolean
  songColor?: string
  songSecondaryColor?: string
  lyricsOffset?: number
}

/**
 * Experience Mode Lyrics Panel
 * Renders spatial scattered lines across the screen with:
 * - Dynamic spatial zones scattered across the fullscreen canvas
 * - Dreamy fade-in blur reveal animation for each word
 * - Previous line lingering as a soft blurred memory trail
 * - Upcoming line soft anticipation
 * - 100% strictly horizontal text (0deg rotation guarantee)
 * - Themed with the song's extracted album art colors
 */
export const ExperienceLyrics = memo(function ExperienceLyrics({
  syncedLines,
  seek,
  songColor = '#FF2D55',
  songSecondaryColor = '#FF6B81',
  lyricsOffset = 0,
}: ExperienceLyricsProps) {
  // Pre-process lines with weighted word-to-word timing & spatial zones
  const processedLines = useMemo<ProcessedLine[]>(() => {
    return syncedLines.map((line, idx) => {
      // Calculate estimated duration until next line or default
      const nextTime = idx < syncedLines.length - 1 ? syncedLines[idx + 1].time : line.time + 4.5
      const rawDuration = nextTime - line.time
      const duration = Math.max(1.2, Math.min(8.5, rawDuration))
      
      const wordsRaw = line.text.trim().split(/\s+/).filter(Boolean)
      if (wordsRaw.length === 0) {
        return {
          lineIndex: idx,
          time: line.time,
          text: line.text,
          duration,
          words: [],
          zone: SCATTER_ZONES[idx % SCATTER_ZONES.length],
        }
      }

      // Weight words by syllable/length for natural vocal cadence
      const weights = wordsRaw.map(w => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length))
      const totalWeight = weights.reduce((acc, curr) => acc + curr, 0)

      // Dedicated vocal singing window (88% of line duration)
      const vocalDuration = duration * 0.88
      let accumulatedWeight = 0

      const words: WordTiming[] = wordsRaw.map((word, wIdx) => {
        const startRatio = accumulatedWeight / totalWeight
        accumulatedWeight += weights[wIdx]
        const endRatio = accumulatedWeight / totalWeight

        return {
          text: word,
          startTime: line.time + startRatio * vocalDuration,
          endTime: line.time + endRatio * vocalDuration,
        }
      })

      return {
        lineIndex: idx,
        time: line.time,
        text: line.text,
        duration,
        words,
        zone: SCATTER_ZONES[idx % SCATTER_ZONES.length],
      }
    })
  }, [syncedLines])

  const [activeLineIdx, setActiveLineIdx] = useState(0)
  const [activeWordIdx, setActiveWordIdx] = useState(-1)
  const linesRef = useRef(processedLines)
  linesRef.current = processedLines

  const offsetRef = useRef(lyricsOffset)
  offsetRef.current = lyricsOffset

  // Real-time RAF subscriber for word-to-word timing
  useEffect(() => {
    if (processedLines.length === 0) return

    const handleTimeTick = (currentTime: number) => {
      const lines = linesRef.current
      if (!lines || lines.length === 0) return

      const effectiveTime = currentTime - offsetRef.current

      // Find current active sentence line
      let currentLineIdx = 0
      for (let i = 0; i < lines.length; i++) {
        if (effectiveTime >= lines[i].time) {
          currentLineIdx = i
        } else {
          break
        }
      }

      setActiveLineIdx(prev => (prev !== currentLineIdx ? currentLineIdx : prev))

      // Find current active word within this sentence
      const curLine = lines[currentLineIdx]
      if (curLine && curLine.words.length > 0) {
        let curWordIdx = -1
        for (let j = 0; j < curLine.words.length; j++) {
          const w = curLine.words[j]
          if (effectiveTime >= w.startTime) {
            curWordIdx = j
          } else {
            break
          }
        }
        setActiveWordIdx(prev => (prev !== curWordIdx ? curWordIdx : prev))
      } else {
        setActiveWordIdx(-1)
      }
    }

    const unsubscribe = subscribeToPlaybackTime(handleTimeTick)
    return () => {
      unsubscribe()
    }
  }, [processedLines])

  // Immediate re-evaluation when lyricsOffset changes (useful when paused or stepping)
  useEffect(() => {
    if (processedLines.length === 0) return
    const lines = linesRef.current
    if (!lines || lines.length === 0) return

    const effectiveTime = playbackTimeRef.current - lyricsOffset

    let currentLineIdx = 0
    for (let i = 0; i < lines.length; i++) {
      if (effectiveTime >= lines[i].time) {
        currentLineIdx = i
      } else {
        break
      }
    }
    setActiveLineIdx(prev => (prev !== currentLineIdx ? currentLineIdx : prev))

    const curLine = lines[currentLineIdx]
    if (curLine && curLine.words.length > 0) {
      let curWordIdx = -1
      for (let j = 0; j < curLine.words.length; j++) {
        if (effectiveTime >= curLine.words[j].startTime) {
          curWordIdx = j
        } else {
          break
        }
      }
      setActiveWordIdx(prev => (prev !== curWordIdx ? curWordIdx : prev))
    } else {
      setActiveWordIdx(-1)
    }
  }, [lyricsOffset, processedLines])

  const currentLine = processedLines[activeLineIdx]
  const prevLine = activeLineIdx > 0 ? processedLines[activeLineIdx - 1] : null
  const nextLine = activeLineIdx < processedLines.length - 1 ? processedLines[activeLineIdx + 1] : null

  if (!currentLine) return null

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden select-none pointer-events-auto">
      {/* ── Previous Line (Memory Trail Lingering at its scattered zone) ── */}
      {prevLine && (
        <motion.div
          key={`prev-line-${prevLine.lineIndex}`}
          initial={{ opacity: 0.35, filter: 'blur(0px)' }}
          animate={{ opacity: 0.18, filter: 'blur(3px)' }}
          exit={{ opacity: 0, filter: 'blur(16px)' }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          onClick={() => seek(prevLine.time)}
          style={{
            position: 'absolute',
            top: prevLine.zone.top,
            left: prevLine.zone.left ?? 'auto',
            right: prevLine.zone.right ?? 'auto',
            width: prevLine.zone.maxWidth,
            maxWidth: prevLine.zone.maxWidth,
            textAlign: prevLine.zone.align,
            transform: 'none', // Strictly horizontal - 0deg
          }}
          className="z-10 cursor-pointer hover:opacity-50 transition-opacity pointer-events-auto"
        >
          <p className="text-xl sm:text-2xl md:text-3xl font-bold text-white/50 leading-relaxed drop-shadow-sm">
            {prevLine.text}
          </p>
        </motion.div>
      )}

      {/* ── Active Main Line (Scattered across screen with Word-by-Word Fade-In Blur Reveal) ── */}
      <AnimatePresence initial={false}>
        <motion.div
          key={`active-line-${currentLine.lineIndex}`}
          initial={{ opacity: 0, filter: 'blur(18px)', y: 20 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          exit={{ opacity: 0, filter: 'blur(18px)', y: -20 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: 'absolute',
            top: currentLine.zone.top,
            left: currentLine.zone.left ?? 'auto',
            right: currentLine.zone.right ?? 'auto',
            width: currentLine.zone.maxWidth,
            maxWidth: currentLine.zone.maxWidth,
            textAlign: currentLine.zone.align,
            transform: 'none', // Strictly horizontal - 0deg
          }}
          className="z-20 pointer-events-auto"
        >
          <div 
            onClick={() => seek(currentLine.time)}
            className="cursor-pointer inline-flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-2 sm:gap-y-3"
            style={{
              justifyContent: currentLine.zone.align === 'center' ? 'center' : currentLine.zone.align === 'right' ? 'flex-end' : 'flex-start',
            }}
          >
            {currentLine.words.map((word, wIdx) => {
              const isPast = wIdx < activeWordIdx
              const isCurrent = wIdx === activeWordIdx
              const isFuture = wIdx > activeWordIdx

              return (
                <span
                  key={`${word.text}-${wIdx}`}
                  className="inline-block relative"
                  style={{
                    transform: 'none', // Strictly horizontal - 0deg
                    transformOrigin: currentLine.zone.align === 'right' ? 'right center' : currentLine.zone.align === 'center' ? 'center center' : 'left center',
                  }}
                >
                  {/* Clean & Crisp Word with Fade-In Blur Reveal & Soft Tasteful Glow */}
                  <span
                    className={`inline-block font-extrabold tracking-tight leading-[1.25] text-3xl sm:text-5xl md:text-6xl lg:text-7xl ${
                      isCurrent
                        ? 'text-white font-black scale-[1.04] opacity-100'
                        : isPast
                          ? 'text-white/85 scale-100 opacity-85'
                          : 'text-white/20 scale-[0.97] opacity-25'
                    }`}
                    style={{
                      // Fade in from blur to sharp
                      filter: isCurrent ? 'blur(0px)' : isPast ? 'blur(0px)' : 'blur(8px)',
                      transform: isCurrent ? 'scale(1.04)' : isPast ? 'scale(1)' : 'scale(0.97)',
                      textShadow: isCurrent 
                        ? `0 0 16px ${songColor}80, 0 0 28px rgba(255,255,255,0.4)`
                        : undefined,
                      transition: 'filter 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.3s ease-out',
                    }}
                  >
                    {word.text}
                  </span>
                </span>
              )
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* ── Upcoming Line (Anticipation Trace softly appearing at upcoming zone) ── */}
      {nextLine && (
        <motion.div
          key={`next-line-${nextLine.lineIndex}`}
          initial={{ opacity: 0, filter: 'blur(12px)' }}
          animate={{ opacity: 0.20, filter: 'blur(4px)' }}
          exit={{ opacity: 0, filter: 'blur(16px)' }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          onClick={() => seek(nextLine.time)}
          style={{
            position: 'absolute',
            top: nextLine.zone.top,
            left: nextLine.zone.left ?? 'auto',
            right: nextLine.zone.right ?? 'auto',
            width: nextLine.zone.maxWidth,
            maxWidth: nextLine.zone.maxWidth,
            textAlign: nextLine.zone.align,
            transform: 'none', // Strictly horizontal - 0deg
          }}
          className="z-10 cursor-pointer hover:opacity-50 transition-opacity pointer-events-auto"
        >
          <p className="text-xl sm:text-2xl md:text-3xl font-bold text-white/40 leading-relaxed drop-shadow-sm">
            {nextLine.text}
          </p>
        </motion.div>
      )}
    </div>
  )
})
