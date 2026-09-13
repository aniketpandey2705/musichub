import { useEffect, useRef, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Disc3, Loader2, Music2 } from 'lucide-react'
import { usePlayerStore } from '@/stores/playerStore'
import { useQuery } from '@tanstack/react-query'
import { getLyrics } from '@/api/player'
import { formatDuration } from '@/utils/format'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import { getProxyImageUrl } from '@/utils/image'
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
    activeTrack: track, context, userQueue, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueOpen,
    closeFullPlayer, togglePlayPause, playNext, playPrev,
    seek, setVolume, toggleMute, toggleShuffle, cycleRepeat, toggleQueue,
  } = usePlayerStore()

  const lyricsContainerRef = useRef<HTMLDivElement>(null)

  const { data: lyricsDataRes, isLoading: loadingLyrics } = useQuery({
    queryKey: ['lyrics', track?.video_id],
    queryFn: () => track ? getLyrics(track.video_id, track.title, track.channel) : Promise.resolve(null),
    enabled: !!track?.video_id,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  })
  const lyricsData = lyricsDataRes as { lyrics: string | null; synced: boolean } | null | undefined

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFullPlayer()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeFullPlayer])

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
        const container = lyricsContainerRef.current
        const containerHeight = container.clientHeight
        const elementOffset = activeEl.offsetTop
        const elementHeight = activeEl.offsetHeight
        
        container.scrollTo({
          top: elementOffset - containerHeight / 2 + elementHeight / 2,
          behavior: 'smooth'
        })
      }
    }
  }, [activeLineIndex])

  if (!track) return null

  const isLoading = track.status === 'loading'
  const canPlay   = track.status === 'ready'
  const hasQueue  = !!track || userQueue.length > 0 || context.tracks.length > 0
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
      {/* Blurred Artwork Background on Left */}
      <div
        className="absolute inset-0 opacity-70 pointer-events-none transition-all duration-1000 scale-110"
        style={{
          backgroundImage: `url(${getProxyImageUrl(track.thumbnail_url)})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center left',
          filter: 'blur(120px) saturate(2)',
        }}
      />

      {/* Black Gradient Overlay from Right to Left */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(to left, #000000 0%, #000000 35%, rgba(0,0,0,0.7) 65%, transparent 100%)',
        }}
      />

      {/* Seamless Top Controls */}
      <div className="relative flex w-full items-center justify-between px-8 pt-8 pb-2 z-20">
        <button
          type="button"
          onClick={closeFullPlayer}
          className="flex items-center gap-1.5 rounded-full bg-black/20 border border-white/10 px-4 py-2 text-xs font-bold text-white/70 hover:text-white hover:bg-white/10 transition-all btn-press shadow-subtle backdrop-blur-md"
          aria-label="Collapse player"
        >
          <ChevronDown className="h-5 w-5" />
          <span className="hidden sm:inline">Minimize</span>
        </button>
        
        <div className="flex items-center gap-2 opacity-50 select-none">
          <Disc3 className="h-4 w-4 text-accent animate-spin-slow" />
          <p className="text-xs font-extrabold uppercase tracking-widest text-white">Now Playing</p>
        </div>

        <button
          onClick={toggleQueue}
          className={`flex items-center justify-center h-10 w-10 rounded-full bg-black/20 border transition-all btn-press shadow-subtle backdrop-blur-md ${isQueueOpen ? 'text-accent border-accent/40 shadow-accent-glow bg-accent/10' : 'border-white/10 text-white/70 hover:text-white hover:bg-white/10'}`}
          aria-label={isQueueOpen ? 'Close queue' : 'Open queue'}
        >
          <QueueIcon />
        </button>
      </div>

      {/* Main Content Body */}
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-center gap-8 lg:gap-24 overflow-hidden px-4 sm:px-8 py-2 sm:py-4 max-w-7xl mx-auto w-full z-10">
        
        {/* Left Side: Open Time-Synced Lyrics (Hidden on narrow screens) */}
        <div className="hidden lg:flex flex-col flex-1 min-w-0 h-full justify-center py-4">
          {loadingLyrics ? (
            <div className="flex flex-1 items-center justify-center gap-3 text-text-tertiary">
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
              <span className="text-sm font-bold">Loading lyrics...</span>
            </div>
          ) : syncedLines.length > 0 ? (
            <div
              ref={lyricsContainerRef}
              className="flex-1 overflow-y-auto space-y-6 py-16 pr-4 max-h-[60vh] lg:max-h-[600px] scroll-smooth no-scrollbar mask-image-vertical-fade"
              style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)' }}
            >
              {syncedLines.map((line, index) => {
                const isActive = index === activeLineIndex
                return (
                  <p
                    key={index}
                    onClick={() => seek(line.time)}
                    className={`cursor-pointer transition-all duration-700 ease-out transform-gpu origin-left text-2xl sm:text-[32px] sm:leading-[1.4] font-extrabold ${
                      isActive
                        ? 'text-white translate-x-2 scale-100 blur-0 opacity-100 drop-shadow-2xl'
                        : index < activeLineIndex 
                          ? 'text-white/30 hover:text-white/70 blur-[1px] opacity-50 scale-90 -translate-y-1'
                          : 'text-white/30 hover:text-white/70 blur-[2px] opacity-40 scale-90 translate-y-1'
                    }`}
                  >
                    {line.text}
                  </p>
                )
              })}
            </div>
          ) : lyricsData?.lyrics ? (
            <div className="flex-1 overflow-y-auto py-8 pr-4 max-h-[60vh] lg:max-h-[520px]">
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
        <div className="flex flex-col items-center w-full max-w-[400px] lg:max-w-[480px] h-full justify-center pb-8 pt-2">
          
          {/* Album Artwork Container - dynamically shrinks */}
          <div className="flex-1 w-full min-h-0 flex flex-col justify-center items-center py-2 sm:py-6">
            <div 
              className="relative h-full aspect-square max-h-[450px] max-w-full rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float transition-all flex-shrink" 
            >
              <img
                src={getProxyImageUrl(track.thumbnail_url)}
                alt={track.title}
                className="h-full w-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (!target.dataset.fallbackTried && track.video_id) {
                    target.dataset.fallbackTried = 'true';
                    target.src = `https://i.ytimg.com/vi/${track.video_id}/hqdefault.jpg`;
                  } else {
                    target.style.display = 'none';
                  }
                }}
              />
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-md">
                  <Loader2 className="h-10 w-10 animate-spin text-accent" />
                </div>
              )}
            </div>
          </div>

          {/* Controls Container */}
          <div className="w-full flex-shrink-0 flex flex-col pt-4">
            {/* Track Details & Actions */}
            <div className="w-full flex items-center justify-between mb-6 px-1">
              <div className="text-left flex-1 min-w-0 pr-4">
                <h1 className="truncate text-2xl sm:text-[28px] font-bold tracking-tight text-white drop-shadow-sm">
                  {track.title}
                </h1>
                <p className="mt-1 truncate text-base sm:text-lg font-medium text-white/60 drop-shadow-sm">
                  {track.channel.replace(/([a-z])([A-Z])/g, '$1, $2')}
                </p>
              </div>
              <div className="flex items-center">
                <SongActions
                  track={track}
                  showPlay={false}
                  showQueue={false}
                  iconOnly={true}
                  className="!gap-3"
                  buttonClassName="h-9 w-9 sm:h-10 sm:w-10 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors [&>svg]:!h-[18px] [&>svg]:!w-[18px] sm:[&>svg]:!h-5 sm:[&>svg]:!w-5"
                />
              </div>
            </div>

            {/* Progress Scrubber */}
            <div className="w-full space-y-1.5 mb-6">
              <WaveformScrubber
                value={currentTime}
                max={track.duration || 100}
                onChange={seek}
                disabled={!canPlay}
              />
              <div className="flex items-center justify-between text-xs font-medium tabular-nums text-white/50">
                <span>{formatDuration(Math.floor(currentTime))}</span>
                <span>{formatDuration(track.duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="w-full flex items-center justify-between px-2 sm:px-4">
              <IconButton
                label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
                onClick={toggleShuffle}
                disabled={!hasQueue}
                className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 ${shuffle ? 'text-accent' : 'text-white/50 hover:text-white'}`}
              >
                <ShuffleIcon active={shuffle} />
              </IconButton>
              
              <div className="flex items-center gap-6 sm:gap-8">
                <IconButton
                  label="Previous track"
                  onClick={playPrev}
                  disabled={!hasQueue}
                  className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
                >
                  <PrevIcon />
                </IconButton>
  
                {/* Premium Play/Pause Button */}
                <button
                  type="button"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  onClick={togglePlayPause}
                  disabled={!canPlay}
                  className={`
                    flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full btn-press transition-all duration-300 shadow-xl
                    ${canPlay
                      ? 'bg-white text-black hover:scale-105 active:scale-95 cursor-pointer'
                      : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }
                  `}
                >
                  {isLoading ? <Loader2 className="h-6 w-6 sm:h-7 sm:w-7 animate-spin" /> : isPlaying ? <PauseIcon className="h-6 w-6 sm:h-7 sm:w-7" /> : <PlayIcon className="h-6 w-6 sm:h-7 sm:w-7 ml-1" />}
                </button>
  
                <IconButton
                  label="Next track"
                  onClick={playNext}
                  disabled={!hasQueue}
                  className="!h-12 !w-12 sm:!h-14 sm:!w-14 text-white hover:scale-110 transition-transform [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-7 sm:[&_svg]:w-7"
                >
                  <NextIcon />
                </IconButton>
              </div>

              <IconButton
                label={`Repeat mode: ${repeat}`}
                onClick={cycleRepeat}
                disabled={!hasQueue}
                className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 relative ${repeat !== 'none' ? 'text-accent' : 'text-white/50 hover:text-white'}`}
              >
                <RepeatIcon />
                {repeat === 'one' && <span className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 text-[9px] font-black text-accent bg-bg-base/80 rounded-full px-0.5 leading-none">1</span>}
              </IconButton>
            </div>

            {/* Volume Control */}
            <div className="flex w-full items-center justify-between gap-3 px-4 mt-8 opacity-70 hover:opacity-100 transition-opacity">
              <IconButton label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="text-white/70 hover:text-white !h-10 !w-10 [&_svg]:h-5 [&_svg]:w-5">
                {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
              </IconButton>
              <RangeSlider label="Volume" value={isMuted ? 0 : volume} max={1} onChange={setVolume} className="flex-1 max-w-[240px]" />
              <div className="w-10" /> {/* Balance spacer */}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
