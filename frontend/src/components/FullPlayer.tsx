import { useEffect, useRef, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Disc3, Loader2, Music2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { getLyrics } from '@/api/player'
import { formatDuration } from '@/utils/format'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import {
  IconButton,
  MuteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RangeSlider,
  RepeatIcon,
  ShuffleIcon,
  VolumeHighIcon,
  VolumeLowIcon,
} from './playerControls'

interface SyncedLine {
  time: number
  text: string
}

function parseLrcLyrics(lrcText: string | null, durationSec: number = 180): SyncedLine[] {
  if (!lrcText) return []

  // Check offset header e.g. [offset:500] or [offset:-200]
  let offsetSec = 0
  const offsetMatch = /\[offset\s*:\s*([+-]?\d+)\]/i.exec(lrcText)
  if (offsetMatch) {
    offsetSec = parseInt(offsetMatch[1], 10) / 1000
  }

  const lines = lrcText.split('\n')
  const parsed: SyncedLine[] = []
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[\.:](\d{1,3}))?\]/g

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const matches: RegExpExecArray[] = []
    let m: RegExpExecArray | null
    timeTagRegex.lastIndex = 0
    while ((m = timeTagRegex.exec(trimmed)) !== null) {
      matches.push(m)
    }

    if (matches.length > 0) {
      const text = trimmed.replace(timeTagRegex, '').trim()
      if (text) {
        for (const match of matches) {
          const min = parseInt(match[1], 10)
          const sec = parseInt(match[2], 10)
          const ms = match[3] ? parseFloat(`0.${match[3]}`) : 0
          const time = Math.max(0, min * 60 + sec + ms + offsetSec)
          parsed.push({ time, text })
        }
      }
    }
  }

  if (parsed.length > 0) {
    return parsed.sort((a, b) => a.time - b.time)
  }

  // Fallback for plain text lyrics: proportional timing based on track duration
  const plainLines = lines
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('[ar:') && !l.startsWith('[ti:') && !l.startsWith('[al:') && !l.startsWith('[by:'))

  if (plainLines.length === 0) return []

  const total = plainLines.length
  const dur = durationSec > 0 ? durationSec : 180
  return plainLines.map((text, idx) => ({
    time: (idx / total) * dur,
    text,
  }))
}

export function FullPlayer() {
  const {
    queue, currentIndex, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueOpen,
    closeFullPlayer, togglePlayPause, playNext, playPrev,
    seek, setVolume, toggleMute, toggleShuffle, cycleRepeat, toggleQueue,
  } = usePlayerStore()

  const [lyricsData, setLyricsData] = useState<{ lyrics: string | null; synced: boolean } | null>(null)
  const [loadingLyrics, setLoadingLyrics] = useState(false)
  const lyricsContainerRef = useRef<HTMLDivElement>(null)

  const track = currentIndex >= 0 ? queue[currentIndex] : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFullPlayer()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeFullPlayer])

  // Fetch lyrics on mount
  useEffect(() => {
    let isCancelled = false
    setLyricsData(null)
    if (track) {
      setLoadingLyrics(true)
      getLyrics(track.video_id, track.title, track.channel)
        .then((res) => {
          if (!isCancelled) setLyricsData(res as any)
        })
        .catch(() => {
          if (!isCancelled) setLyricsData(null)
        })
        .finally(() => {
          if (!isCancelled) setLoadingLyrics(false)
        })
    } else {
      setLoadingLyrics(false)
    }
    return () => {
      isCancelled = true
    }
  }, [track?.video_id])

  // Parse LRC synced lines
  const syncedLines = useMemo(() => {
    return parseLrcLyrics(lyricsData?.lyrics ?? null, track?.duration || 180)
  }, [lyricsData?.lyrics, track?.duration])

  // Determine current active lyric line index
  const activeLineIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1
    let active = 0
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime >= syncedLines[i].time) {
        active = i
      } else {
        break
      }
    }
    return active
  }, [currentTime, syncedLines])

  // Auto-scroll centered to active line
  useEffect(() => {
    if (activeLineIndex >= 0 && lyricsContainerRef.current) {
      const activeEl = lyricsContainerRef.current.children[activeLineIndex] as HTMLElement | undefined
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
  }, [activeLineIndex])

  if (!track) return null

  const isLoading = track.status === 'loading'
  const canPlay   = track.status === 'ready'
  const hasQueue  = queue.length > 0
  const progressPct = (track.duration && track.duration > 0) ? Math.min(100, Math.round((currentTime / track.duration) * 100)) : 0

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 280, mass: 0.8 }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg-base text-text-primary font-player select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing full player"
    >
      {/* Blurred Artwork Background on Right */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none transition-all duration-1000 scale-105"
        style={{
          backgroundImage: `url(${track.thumbnail_url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center right',
          filter: 'blur(80px) saturate(2)',
        }}
      />

      {/* Black Gradient Overlay from Left to Right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(to right, #000000 0%, #000000 35%, rgba(0,0,0,0.85) 65%, rgba(0,0,0,0.4) 100%)',
        }}
      />

      {/* Header */}
      <div className="relative flex flex-none items-center justify-between border-b border-glass-border/40 bg-black/40 backdrop-blur-md px-6 py-4 z-10">
        <button
          type="button"
          onClick={closeFullPlayer}
          className="flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-glass-border px-3.5 py-1.5 text-xs font-bold text-text-secondary hover:text-text-primary hover:bg-white/10 transition-all btn-press"
          aria-label="Collapse player"
        >
          <ChevronDown className="h-4 w-4" />
          <span className="hidden sm:inline">Minimize</span>
        </button>
        <div className="flex items-center gap-2">
          <Disc3 className="h-4 w-4 text-accent animate-spin-slow" />
          <p className="text-xs font-extrabold uppercase tracking-widest text-text-primary">Now Playing</p>
        </div>
        <div className="flex items-center gap-2">
          <IconButton
            label={isQueueOpen ? 'Close queue' : 'Open queue'}
            onClick={toggleQueue}
            className={isQueueOpen ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-secondary'}
          >
            <QueueIcon />
          </IconButton>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12 overflow-hidden px-8 py-6 max-w-7xl mx-auto w-full z-10">
        
        {/* Left Side: Open Time-Synced Lyrics (No Box, Bold Font, Smooth Scroll) */}
        <div className="flex flex-col flex-1 min-w-0 h-full justify-center py-4">
          {loadingLyrics ? (
            <div className="flex flex-1 items-center justify-center gap-3 text-text-tertiary">
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
              <span className="text-sm font-bold">Loading lyrics...</span>
            </div>
          ) : syncedLines.length > 0 ? (
            <div
              ref={lyricsContainerRef}
              className="flex-1 overflow-y-auto space-y-4 py-16 pr-4 max-h-[520px] scroll-smooth no-scrollbar"
            >
              {syncedLines.map((line, index) => {
                const isActive = index === activeLineIndex
                return (
                  <p
                    key={index}
                    onClick={() => seek(line.time)}
                    className={`cursor-pointer transition-all duration-300 ${
                      isActive
                        ? 'font-extrabold text-2xl sm:text-3xl text-accent shadow-accent-glow scale-[1.02] origin-left'
                        : 'font-bold text-base sm:text-lg text-text-secondary opacity-50 hover:opacity-90'
                    }`}
                  >
                    {line.text}
                  </p>
                )
              })}
            </div>
          ) : lyricsData?.lyrics ? (
            <div className="flex-1 overflow-y-auto py-8 pr-4 max-h-[520px]">
              <pre className="whitespace-pre-wrap font-bold text-base leading-relaxed text-text-primary opacity-90">
                {lyricsData.lyrics}
              </pre>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-text-tertiary text-center px-4">
              <Music2 className="h-10 w-10 text-text-tertiary mb-2" />
              <p className="text-base font-bold text-text-secondary">No synced lyrics available</p>
              <p className="text-xs font-semibold">Lyrics will appear automatically when available.</p>
            </div>
          )}
        </div>

        {/* Right Side: Album Artwork & Transport Controls */}
        <div className="flex flex-col items-center w-full max-w-[420px] gap-6 flex-shrink-0">
          
          {/* Album Artwork */}
          <div className="relative w-full aspect-square rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float">
            <img
              src={track.thumbnail_url}
              alt={track.title}
              className="h-full w-full object-cover"
              onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
            />
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-md">
                <Loader2 className="h-10 w-10 animate-spin text-accent" />
              </div>
            )}
          </div>

          {/* Track Details */}
          <div className="w-full text-center">
            <h1 className="line-clamp-2 text-xl sm:text-2xl font-extrabold leading-tight text-text-primary">
              {track.title}
            </h1>
            <p className="mt-1.5 truncate text-xs font-semibold text-text-secondary">
              {track.channel}
            </p>
            <div className="mt-3 flex justify-center">
              <SongActions
                track={track}
                showPlay={false}
                showQueue={false}
                iconOnly={true}
                className="!gap-2.5"
                buttonClassName="h-9 w-9 bg-white/[0.06] border border-glass-border text-text-primary hover:bg-accent hover:text-accent-ink"
              />
            </div>
          </div>

          {/* Progress Scrubber */}
          <div className="w-full space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-accent">{formatDuration(Math.floor(currentTime))}</span>
              <span className="rounded-full bg-accent/15 border border-accent/30 px-2.5 py-0.5 text-[11px] font-extrabold text-accent">
                {progressPct}%
              </span>
              <span className="text-text-tertiary">{formatDuration(track.duration)}</span>
            </div>
            <WaveformScrubber
              value={currentTime}
              max={track.duration || 100}
              onChange={seek}
              disabled={!canPlay}
            />
          </div>

          {/* Transport Controls */}
          <div className="flex items-center gap-5">
            <IconButton
              label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
              onClick={toggleShuffle}
              disabled={!hasQueue}
              className={shuffle ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-tertiary hover:text-text-primary'}
            >
              <ShuffleIcon active={shuffle} />
            </IconButton>
            <IconButton
              label="Previous track"
              onClick={playPrev}
              disabled={!hasQueue}
              className="text-text-secondary hover:text-text-primary [&_svg]:h-5 [&_svg]:w-5"
            >
              <PrevIcon />
            </IconButton>

            {/* Glowing Lime Play/Pause Button */}
            <button
              type="button"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={togglePlayPause}
              disabled={!canPlay}
              className={`
                flex h-14 w-14 items-center justify-center rounded-full btn-press transition-all duration-200
                ${canPlay
                  ? 'bg-accent text-accent-ink shadow-accent-glow hover:scale-105 cursor-pointer'
                  : 'bg-white/10 text-text-tertiary cursor-not-allowed opacity-40'
                }
              `}
            >
              {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : isPlaying ? <PauseIcon className="h-6 w-6" /> : <PlayIcon className="h-6 w-6 ml-0.5" />}
            </button>

            <IconButton
              label="Next track"
              onClick={playNext}
              disabled={!hasQueue}
              className="text-text-secondary hover:text-text-primary [&_svg]:h-5 [&_svg]:w-5"
            >
              <NextIcon />
            </IconButton>
            <IconButton
              label={`Repeat mode: ${repeat}`}
              onClick={cycleRepeat}
              disabled={!hasQueue}
              className={`relative ${repeat !== 'none' ? 'text-accent bg-accent/15 border border-accent/30 shadow-accent-glow' : 'text-text-tertiary hover:text-text-primary'}`}
            >
              <RepeatIcon />
              {repeat === 'one' && <span className="absolute right-0.5 top-0 text-[9px] font-black text-accent">1</span>}
            </IconButton>
          </div>

          {/* Volume Control */}
          <div className="flex w-full max-w-[320px] items-center gap-3 bg-white/[0.04] border border-glass-border rounded-full px-4 py-1.5">
            <IconButton label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="text-text-tertiary hover:text-text-primary h-7 w-7">
              {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
            </IconButton>
            <RangeSlider label="Volume" value={isMuted ? 0 : volume} max={1} onChange={setVolume} className="flex-1" />
            <span className="text-[11px] font-bold text-text-tertiary w-8 text-right tabular-nums">
              {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
