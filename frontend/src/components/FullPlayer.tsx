import { useEffect, useRef, useState, useMemo, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Disc3, Loader2, Music2, RotateCcw, Mic2, Maximize2, Minimize2, Sparkles } from 'lucide-react'
import { usePlayerStore, LOADING_MESSAGES, audio } from '@/stores/playerStore'
import { useQuery } from '@tanstack/react-query'
import { getLyrics } from '@/api/player'
import { formatDuration } from '@/utils/format'
import { subscribeToPlaybackTime, useLyricsSync } from '@/utils/usePlaybackTime'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import { getProxyImageUrl } from '@/utils/image'
import { useSongColor } from '@/utils/useSongColor'
import { ExperienceLyrics, EdgeLightStreak, LyricsSyncTweak } from './ExperienceLyrics'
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
  // ── Granular store selectors ──
  const track = usePlayerStore(s => s.activeTrack)
  const isPlaying = usePlayerStore(s => s.isPlaying)
  const isQueueOpen = usePlayerStore(s => s.isQueueOpen)
  const streamStatus = usePlayerStore(s => s.streamStatus)
  const downloadPercent = usePlayerStore(s => s.downloadPercent)
  const downloadedBytes = usePlayerStore(s => s.downloadedBytes)
  const totalBytes = usePlayerStore(s => s.totalBytes)
  const closeFullPlayer = usePlayerStore(s => s.closeFullPlayer)
  const toggleQueue = usePlayerStore(s => s.toggleQueue)
  const seek = usePlayerStore(s => s.seek)
  const highlights = usePlayerStore(s => s.highlights)

  const [showLyrics, setShowLyrics] = useState(false)
  const [lyricsMode, setLyricsMode] = useState<'experience' | 'classic'>('experience')
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Per-song persistent lyrics sync offset (in seconds)
  // Positive: delay subtitle (appear later)
  // Negative: nudge subtitle ahead (appear earlier)
  const [lyricsOffset, setLyricsOffset] = useState<number>(() => {
    if (!track?.video_id) return 0
    const saved = localStorage.getItem(`lyrics_offset_${track.video_id}`)
    return saved ? parseFloat(saved) || 0 : 0
  })

  useEffect(() => {
    if (!track?.video_id) return
    const saved = localStorage.getItem(`lyrics_offset_${track.video_id}`)
    setLyricsOffset(saved ? parseFloat(saved) || 0 : 0)
  }, [track?.video_id])

  const handleLyricsOffsetChange = useCallback((newOffset: number) => {
    setLyricsOffset(newOffset)
    if (track?.video_id) {
      if (newOffset === 0) {
        localStorage.removeItem(`lyrics_offset_${track.video_id}`)
      } else {
        localStorage.setItem(`lyrics_offset_${track.video_id}`, String(newOffset))
      }
    }
  }, [track?.video_id])

  const toggleLyrics = useCallback(() => {
    setIsTransitioning(true)
    setShowLyrics(prev => !prev)
    setTimeout(() => setIsTransitioning(false), 400) // Slower motion blur duration
  }, [])

  const [isImmersive, setIsImmersive] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const controlsTimeout = useRef<NodeJS.Timeout | null>(null)

  const handleMouseMove = useCallback(() => {
    if (!isImmersive) return
    setShowControls(true)
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current)
    controlsTimeout.current = setTimeout(() => setShowControls(false), 3000)
  }, [isImmersive])

  useEffect(() => {
    return () => {
      if (controlsTimeout.current) clearTimeout(controlsTimeout.current)
    }
  }, [])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
        setIsImmersive(true)
        setShowLyrics(true)
        setShowControls(true)
        if (controlsTimeout.current) clearTimeout(controlsTimeout.current)
        controlsTimeout.current = setTimeout(() => setShowControls(false), 3000)
      } else {
        await document.exitFullscreen()
        setIsImmersive(false)
        setShowControls(true)
      }
    } catch (err) {
      console.error(err)
    }
  }, [])

  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsImmersive(false)
        setShowControls(true)
      } else {
        setIsImmersive(true)
        setShowLyrics(true)
      }
    }
    document.addEventListener('fullscreenchange', handleFsChange)
    return () => document.removeEventListener('fullscreenchange', handleFsChange)
  }, [])

  // Rotating loading messages
  const [loadingMsg, setLoadingMsg] = useState(() =>
    LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)]
  )
  useEffect(() => {
    if (streamStatus !== 'downloading') return
    setLoadingMsg(LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)])
    const iv = setInterval(() => {
      setLoadingMsg(LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)])
    }, 3000)
    return () => clearInterval(iv)
  }, [streamStatus])

  const formatBytes = useCallback((bytes: number) => {
    if (bytes === 0) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / 1048576).toFixed(1)} MB`
  }, [])

  // ── Keyboard shortcuts ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen()
        } else {
          closeFullPlayer()
        }
      }
      if (e.key.toLowerCase() === 'l') toggleLyrics()
      if (e.key.toLowerCase() === 'e') toggleFullscreen()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeFullPlayer, toggleLyrics, toggleFullscreen])

  // ── Lyrics data ──
  const { data: lyricsDataRes, isLoading: loadingLyrics } = useQuery({
    queryKey: ['lyrics', track?.video_id],
    queryFn: () => track ? getLyrics(track.video_id, track.title, track.channel) : Promise.resolve(null),
    enabled: !!track?.video_id,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  })
  const lyricsData = lyricsDataRes as { lyrics: string | null; synced: boolean } | null | undefined

  // Parse LRC synced lines
  const syncedLines = useMemo(() => {
    return parseLrcLyrics(lyricsData?.lyrics ?? null, track?.duration || 180)
  }, [lyricsData?.lyrics, track?.duration])

  // Dynamic vibrant color extracted from song album art
  const songPalette = useSongColor(track?.thumbnail_url, track?.title)

  if (!track) return null

  const isDownloading = streamStatus === 'downloading'
  const isStreamError = streamStatus === 'error'
  const isLoading = track.status === 'loading' || isDownloading
  const canPlay   = track.status === 'ready' && !isDownloading && !isStreamError

  return (
    <motion.div
      initial={{ opacity: 0, y: '100%' }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 240, mass: 0.8 }}
      onWheel={(e) => {
        if (!isImmersive && e.deltaY > 10) closeFullPlayer()
      }}
      onMouseMove={handleMouseMove}
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden bg-black/60 backdrop-blur-2xl text-text-primary font-player select-none transition-[padding] duration-500 ${isQueueOpen ? 'md:pr-[380px]' : ''} ${isImmersive && !showControls ? 'cursor-none' : 'cursor-auto'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing full player"
    >
      {/* Edge Light Streak ONLY in Full Screen Immersive Experience Mode — styled with song colors */}
      <EdgeLightStreak 
        active={isImmersive && showLyrics && lyricsMode === 'experience'} 
        primaryColor={songPalette.primary}
        secondaryColor={songPalette.secondary}
      />

      {/* Blurred Artwork Background — reduced blur for performance */}
      <motion.div
        animate={isImmersive ? { backgroundPosition: ['0% 0%', '100% 100%', '0% 100%', '100% 0%', '0% 0%'] } : {}}
        transition={isImmersive ? { duration: 120, ease: "linear", repeat: Infinity } : {}}
        className="absolute inset-0 opacity-70 pointer-events-none transition-[background-position] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{
          backgroundImage: `url(${getProxyImageUrl(track.thumbnail_url)})`,
          backgroundSize: isImmersive ? '150% 150%' : 'cover',
          backgroundPosition: showLyrics ? '0% 50%' : '50% 50%',
          filter: 'blur(80px) saturate(2)',
          transform: 'scale(1.2) translateZ(0)',
        }}
      />

      {/* Black Gradient Overlay from Right to Left */}
      <div
        className={`absolute inset-0 pointer-events-none transition-[opacity,background-position] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'opacity-100' : 'opacity-0'}`}
        style={{
          background: 'linear-gradient(to left, var(--bg-base) 0%, var(--bg-base) 40%, color-mix(in srgb, var(--bg-base) 70%, transparent) 70%, transparent 100%)',
          backgroundSize: '125% 100%',
          backgroundPosition: isQueueOpen ? '0% 50%' : '100% 50%',
        }}
      />
      
      {/* General Dark Overlay for when lyrics are hidden */}
      <div
        className={`absolute inset-0 bg-black/40 pointer-events-none transition-opacity duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${!showLyrics ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Seamless Top Controls */}
      {!isImmersive && (
        <div className={`relative flex w-full items-center justify-between px-8 pb-2 z-20 transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'pt-8' : 'pt-4'}`}>
          <button
            type="button"
            onClick={closeFullPlayer}
            className="flex items-center gap-1.5 rounded-full bg-black/30 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-all btn-press shadow-subtle backdrop-blur-md"
            aria-label="Collapse player"
          >
            <ChevronDown className="h-4 w-4" />
            <span className="hidden sm:inline">Minimize</span>
          </button>
          
          <div className="flex items-center gap-2.5 opacity-50 select-none">
            {/* Animated Equalizer */}
            <div className="flex items-end gap-[2px] h-3">
              <div className="eq-bar bg-accent animate-equalizer !w-[2px] rounded-t-sm" style={{ height: '12px' }} />
              <div className="eq-bar bg-accent animate-equalizer-2 !w-[2px] rounded-t-sm" style={{ height: '12px' }} />
              <div className="eq-bar bg-accent animate-equalizer-3 !w-[2px] rounded-t-sm" style={{ height: '12px' }} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white mt-0.5">Now Playing</p>
          </div>

          {/* Master Unified Glass Island for Windowed Player Controls */}
          <div className="flex items-center gap-1.5 p-1 rounded-full bg-black/40 border border-white/15 backdrop-blur-2xl shadow-xl transition-all duration-300">
            {showLyrics && (
              <>
                <LyricsSyncTweak
                  offset={lyricsOffset}
                  onChange={handleLyricsOffsetChange}
                />
                <div className="w-px h-4 bg-white/15 mx-0.5" />
              </>
            )}

            {/* Lyrics Toggle Button */}
            <button
              type="button"
              onClick={toggleLyrics}
              className={`hidden lg:flex items-center justify-center h-8 w-8 rounded-full transition-all ${
                showLyrics 
                  ? 'bg-accent/20 text-accent hover:bg-accent/30' 
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              title={showLyrics ? 'Hide Lyrics (L)' : 'Show Lyrics (L)'}
              aria-label="Toggle Lyrics"
            >
              <Mic2 className="h-4 w-4" />
            </button>

            {/* Full Screen Mode Button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex items-center justify-center h-8 w-8 rounded-full text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
              title="Full Screen Experience Mode (E)"
              aria-label="Full Screen Experience Mode"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {/* Queue Button */}
            <button
              type="button"
              onClick={toggleQueue}
              className={`flex items-center justify-center h-8 w-8 rounded-full transition-all ${
                isQueueOpen 
                  ? 'bg-accent/20 text-accent hover:bg-accent/30' 
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              aria-label={isQueueOpen ? 'Close queue' : 'Open queue'}
              title={isQueueOpen ? 'Close queue' : 'Open queue'}
            >
              <QueueIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Right Controls in Immersive Mode: Master Unified Glass Island */}
      {isImmersive && (
        <div 
          className={`absolute top-6 sm:top-8 right-6 sm:right-8 z-50 flex items-center transition-all duration-500 ${
            !showControls ? 'opacity-0 -translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0 pointer-events-auto'
          }`}
        >
          <div className="flex items-center gap-2 p-1.5 rounded-full bg-black/50 border border-white/15 backdrop-blur-2xl shadow-2xl">
            {showLyrics && (
              <>
                {/* Subtitle Timing Calibration */}
                <LyricsSyncTweak
                  offset={lyricsOffset}
                  onChange={handleLyricsOffsetChange}
                />

                {/* Mode Switcher Segmented Pill */}
                <div className="flex items-center bg-white/[0.06] border border-white/10 rounded-full p-0.5">
                  <button
                    type="button"
                    onClick={() => setLyricsMode('experience')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                      lyricsMode === 'experience'
                        ? 'bg-accent text-white shadow-sm shadow-accent/30'
                        : 'text-white/60 hover:text-white'
                    }`}
                    title="Experience Mode"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Experience</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLyricsMode('classic')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                      lyricsMode === 'classic'
                        ? 'bg-white/20 text-white shadow-sm'
                        : 'text-white/60 hover:text-white'
                    }`}
                    title="Classic Mode"
                  >
                    <span>Classic</span>
                  </button>
                </div>

                {/* Subtle Hairline Divider */}
                <div className="w-px h-4 bg-white/15 mx-0.5" />
              </>
            )}

            {/* Lyrics Toggle Button */}
            <button
              onClick={toggleLyrics}
              className={`flex items-center justify-center h-8 w-8 rounded-full transition-all ${
                showLyrics 
                  ? 'bg-accent/20 text-accent hover:bg-accent/30' 
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
              title="Toggle Lyrics (L)"
              aria-label="Toggle Lyrics"
            >
              <Mic2 className="h-4 w-4" />
            </button>

            {/* Exit Fullscreen Button */}
            <button
              onClick={toggleFullscreen}
              className="flex items-center justify-center h-8 w-8 rounded-full text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
              title="Exit Immersive Mode (E)"
              aria-label="Exit Immersive Mode"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <div className={`relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-center overflow-hidden px-4 sm:px-8 py-2 sm:py-4 max-w-7xl mx-auto w-full z-10 transition-[gap] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] gap-8 ${showLyrics && !isImmersive ? 'lg:gap-24' : 'lg:gap-0'}`}>
        
        {/* Left Side: Lyrics Panel / Full Screen Canvas */}
        <div 
          className={`transition-[flex,padding,margin,width,opacity] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            showLyrics 
              ? (isImmersive ? 'absolute inset-0 z-10 pointer-events-auto flex flex-col justify-center overflow-hidden' : 'hidden lg:flex relative h-full flex-1 py-4 lg:pl-4 lg:pr-16 xl:pl-8 xl:pr-28 flex-col justify-center overflow-hidden') 
              : (isImmersive ? 'absolute inset-0 opacity-0 pointer-events-none' : 'hidden lg:flex relative h-full flex-[0_0_0%] m-0 p-0 flex-col justify-center overflow-hidden')
          }`}
        >
          <div className={`flex flex-col h-full justify-center w-full transition-[opacity,transform,filter] ${
            isImmersive ? 'w-full h-full relative' : 'min-w-[500px] max-w-5xl origin-left -mt-16'
          } ${
            showLyrics 
              ? 'duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] opacity-100 translate-x-0 scale-100 blur-0' 
              : `duration-[400ms] ease-out opacity-0 ${isImmersive ? 'scale-95 blur-[8px]' : '-translate-x-16 scale-95 blur-[8px]'}`
          }`}>
          {loadingLyrics ? (
            <div className="flex flex-1 items-center justify-center gap-3 text-text-tertiary">
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
              <span className="text-sm font-bold">Loading lyrics...</span>
            </div>
          ) : syncedLines.length > 0 ? (
            isImmersive && lyricsMode === 'experience' ? (
              <ExperienceLyrics
                syncedLines={syncedLines}
                seek={seek}
                isImmersive={isImmersive}
                songColor={songPalette.primary}
                songSecondaryColor={songPalette.secondary}
                lyricsOffset={lyricsOffset}
              />
            ) : (
              <SyncedLyricsPanel
                syncedLines={syncedLines}
                seek={seek}
                isImmersive={isImmersive}
                lyricsOffset={lyricsOffset}
              />
            )
          ) : lyricsData?.lyrics ? (
            <div 
              className="flex-1 overflow-y-auto py-8 pr-4 max-h-[60vh] lg:max-h-[520px]"
              onWheel={(e) => e.stopPropagation()}
            >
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
        </div>

        {/* Right Side: Album Artwork & Transport Controls */}
        <div className={`flex flex-col items-center justify-center transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] w-full h-full pt-2 ${
          isImmersive 
            ? 'max-w-4xl lg:max-w-5xl pb-24 relative z-10' 
            : `relative ${showLyrics ? 'max-w-[400px] lg:max-w-[480px] pb-8' : 'max-w-[560px] lg:max-w-[800px] pb-4'}`
        }`}>
          
          {/* Album Artwork Container */}
          <div className={`transition-all duration-[800ms] flex-1 w-full min-h-0 flex flex-col justify-center items-center ${showLyrics && isImmersive ? 'opacity-0 translate-y-16 scale-95 blur-xl pointer-events-none' : 'opacity-100 translate-y-0 scale-100 blur-0'}`}>
            <FullPlayerArtwork
              track={track}
              isStreamError={isStreamError}
              showLyrics={showLyrics}
              isTransitioning={isTransitioning}
              isImmersive={isImmersive}
            />
          </div>

          {/* Controls Container */}
          <div className={`flex-shrink-0 transition-all duration-[800ms] ${isTransitioning ? 'blur-[3px]' : 'blur-0'} ${(isImmersive && !showControls) ? 'opacity-0 translate-y-8 pointer-events-none' : 'opacity-100 translate-y-0 pointer-events-auto'} ${isImmersive ? 'flex flex-row items-center justify-between pt-4 px-12 fixed bottom-12 left-0 right-0 z-50 w-full' : 'flex flex-col pt-8 relative w-full'}`}>
            {isImmersive ? (
              <div className="flex w-full items-center justify-between">
                {/* Immersive Mode: Details on Left */}
                <div className="flex flex-col text-left">
                  <h1 className="truncate text-[32px] leading-tight font-bold tracking-tight text-white drop-shadow-md max-w-[400px]">
                    {track.title}
                  </h1>
                  <p className="mt-1 truncate text-xl font-medium text-white/60 drop-shadow-sm">
                    {track.channel.replace(/([a-z])([A-Z])/g, '$1, $2')}
                  </p>
                </div>
                
                {/* Immersive Mode: Controls on Right */}
                <div className="flex items-center justify-end">
                  <div className="scale-[0.9] origin-right">
                    <FullPlayerTransport
                      isPlaying={isPlaying}
                      isLoading={isLoading}
                      canPlay={canPlay}
                      track={track}
                      showLyrics={showLyrics}
                      isImmersive={isImmersive}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Track Details & Actions */}
                <div className={`w-full flex items-center justify-between px-2 sm:px-4 transition-[margin] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics && !isImmersive ? 'mb-6' : 'mb-8'}`}>
                  <div className="flex-1 min-w-0 pr-4 transition-all duration-700 text-left">
                    <h1 className="truncate text-2xl sm:text-[32px] font-bold tracking-tight text-white drop-shadow-sm">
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

                {/* Progress Scrubber / Download Progress */}
                <div className={`w-full space-y-1.5 transition-[margin] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'mb-6' : 'mb-4'}`}>
                  <AnimatePresence mode="wait">
                    {isDownloading ? (
                      <motion.div 
                        key="download"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        transition={{ duration: 0.4 }}
                        className="w-full space-y-1.5"
                      >
                        {/* Download progress bar */}
                        <div style={{ width: '100%', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.10)', overflow: 'hidden' }}>
                          <div
                            className="stream-progress-bar"
                            style={{
                              width: `${Math.min(downloadPercent, 100)}%`,
                              height: '100%',
                              borderRadius: 3,
                              background: 'linear-gradient(90deg, #FF2D55, #FF6B81)',
                              boxShadow: '0 0 12px rgba(255,45,85,0.8), 0 0 4px rgba(255,45,85,0.4)',
                              transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs font-medium tabular-nums text-white/50">
                          <span className="text-accent" style={{ animation: 'pulse 2s ease-in-out infinite' }}>{loadingMsg}</span>
                          <span className="text-right flex items-center gap-1.5">
                            <span className="text-white font-bold">{Math.floor(downloadPercent)}%</span>
                            {totalBytes > 0 && <span className="opacity-50">({formatBytes(totalBytes - downloadedBytes)} left)</span>}
                          </span>
                        </div>
                      </motion.div>
                    ) : (
                      <FullPlayerScrubber
                        trackDuration={track.duration}
                        canPlay={canPlay}
                        seek={seek}
                        highlights={highlights}
                      />
                    )}
                  </AnimatePresence>
                </div>

                {/* Transport Controls */}
                <FullPlayerTransport
                  isPlaying={isPlaying}
                  isLoading={isLoading}
                  canPlay={canPlay}
                  track={track}
                  showLyrics={showLyrics}
                  isImmersive={isImmersive}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Memoized Sub-Components ────────────────────────────────────────────────

/** Synced lyrics panel — manages its own time subscription via RAF */
const SyncedLyricsPanel = memo(function SyncedLyricsPanel({
  syncedLines,
  seek,
  isImmersive,
  lyricsOffset = 0,
}: {
  syncedLines: SyncedLine[]
  seek: (t: number) => void
  isImmersive?: boolean
  lyricsOffset?: number
}) {
  const lyricsContainerRef = useRef<HTMLDivElement>(null)
  const [activeLineIndex, setActiveLineIndex] = useState(-1)

  // RAF-driven lyrics sync — never causes parent re-render
  useLyricsSync(syncedLines, setActiveLineIndex, lyricsOffset)

  // Auto-scroll to active line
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

  return (
    <div
      ref={lyricsContainerRef}
      className={`overflow-y-auto space-y-6 py-16 scroll-smooth no-scrollbar mask-image-vertical-fade ${isImmersive ? 'flex flex-col items-center text-center w-full max-w-4xl mx-auto h-full px-4' : 'flex-1 pr-4 max-h-[60vh] lg:max-h-[600px]'}`}
      style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)' }}
      onWheel={(e) => e.stopPropagation()}
    >
      {syncedLines.map((line, index) => {
        const isActive = index === activeLineIndex
        return (
          <p
            key={index}
            onClick={() => seek(line.time)}
            className={`cursor-pointer transition-[color,opacity,transform,filter] duration-700 ease-out transform-gpu ${isImmersive ? 'origin-center' : 'origin-left'} text-2xl sm:text-[32px] sm:leading-[1.4] font-extrabold ${
              isActive
                ? `text-white ${isImmersive ? 'scale-110' : 'translate-x-2 scale-100'} opacity-100 drop-shadow-2xl blur-0`
                : index < activeLineIndex 
                  ? `text-white/30 hover:text-white/70 opacity-50 ${isImmersive ? 'scale-100' : 'scale-90 -translate-y-1'} blur-[2px]`
                  : `text-white/30 hover:text-white/70 opacity-40 ${isImmersive ? 'scale-100' : 'scale-90 translate-y-1'} blur-[3px]`
            }`}
          >
            {line.text}
          </p>
        )
      })}
    </div>
  )
})

/** Album artwork — only re-renders on track/loading change */
const FullPlayerArtwork = memo(function FullPlayerArtwork({
  track, isStreamError, showLyrics, isTransitioning, isImmersive
}: any) {
  const retryStream = usePlayerStore(s => s.retryStream)

  return (
    <div className={`flex-1 w-full min-h-0 flex flex-col justify-center items-center transition-[padding] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'py-2 sm:py-6' : 'py-1 sm:py-2'}`}>
      <div 
        className={`relative h-full aspect-square max-w-full rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] flex-shrink ${showLyrics ? 'max-h-[450px]' : (isImmersive ? 'max-h-[65vh] lg:max-h-[65vh]' : 'max-h-[75vh]')} ${isTransitioning ? 'blur-[4px]' : 'blur-0'}`}
      >
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt={track.title}
          className="h-full w-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (!target.dataset.fallbackTried && track.video_id) {
              target.dataset.fallbackTried = 'true';
              const fallbackUrl = `https://i.ytimg.com/vi/${track.video_id}/mqdefault.jpg`;
              target.src = fallbackUrl;
              usePlayerStore.setState(s => ({
                activeTrack: (s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, thumbnail_url: fallbackUrl } : s.activeTrack) as any
              }))
            } else {
              target.style.display = 'none';
            }
          }}
        />
        <AnimatePresence>
          {isStreamError && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
              className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm gap-3"
            >
              <p className="text-sm font-bold text-danger text-center px-4">Download failed</p>
              <button
                onClick={retryStream}
                className="flex items-center gap-1.5 text-sm font-bold text-accent hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" /> Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
})

/** Playback scrubber — RAF-driven, no React re-renders for progress */
const FullPlayerScrubber = memo(function FullPlayerScrubber({
  trackDuration, canPlay, seek, highlights,
}: {
  trackDuration: number
  canPlay: boolean
  seek: (t: number) => void
  highlights?: { timestamp: number; count: number; is_liked_by_me?: boolean }[]
}) {
  const currentTimeRef = useRef<HTMLSpanElement>(null)
  const durationTimeRef = useRef<HTMLSpanElement>(null)
  const markHighlight = usePlayerStore(s => s.markHighlight)
  const removeHighlight = usePlayerStore(s => s.removeHighlight)

  // RAF-driven time display
  useEffect(() => {
    const unsub = subscribeToPlaybackTime((time) => {
      if (currentTimeRef.current) {
        const floored = Math.floor(time)
        const prev = currentTimeRef.current.dataset.sec
        if (prev !== String(floored)) {
          currentTimeRef.current.dataset.sec = String(floored)
          currentTimeRef.current.textContent = formatDuration(floored)
        }
      }
    })
    return unsub
  }, [])

  return (
    <motion.div 
      key="playback"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.4 }}
      className="w-full space-y-1.5"
    >
      <WaveformScrubber
        max={trackDuration || 100}
        onChange={seek}
        disabled={!canPlay}
        useRAF={true}
        highlights={highlights}
        onMarkHighlight={markHighlight}
        onRemoveHighlight={removeHighlight}
      />
      <div className="flex items-center justify-between text-xs font-medium tabular-nums text-white/50 relative mt-2">
        <span ref={currentTimeRef}>0:00</span>
        <span ref={durationTimeRef}>{formatDuration(trackDuration)}</span>
      </div>
    </motion.div>
  )
})

/** Transport controls — only re-renders on isPlaying/shuffle/repeat */
const FullPlayerTransport = memo(function FullPlayerTransport({
  isPlaying, isLoading, canPlay, track, showLyrics, isImmersive,
}: any) {
  const shuffle = usePlayerStore(s => s.shuffle)
  const repeat = usePlayerStore(s => s.repeat)
  const volume = usePlayerStore(s => s.volume)
  const isMuted = usePlayerStore(s => s.isMuted)
  const context = usePlayerStore(s => s.context)
  const userQueue = usePlayerStore(s => s.userQueue)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)
  const playNext = usePlayerStore(s => s.playNext)
  const playPrev = usePlayerStore(s => s.playPrev)
  const toggleShuffle = usePlayerStore(s => s.toggleShuffle)
  const cycleRepeat = usePlayerStore(s => s.cycleRepeat)
  const setVolume = usePlayerStore(s => s.setVolume)
  const toggleMute = usePlayerStore(s => s.toggleMute)

  const hasQueue = !!track || userQueue.length > 0 || context.tracks.length > 0

  return (
    <>
      <div className={`w-full flex items-center ${isImmersive ? 'justify-end' : 'justify-between px-2 sm:px-4'}`}>
        {!isImmersive && (
          <IconButton
            label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
            onClick={toggleShuffle}
            disabled={!hasQueue}
            className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 ${shuffle ? 'text-accent' : 'text-white/50 hover:text-white'}`}
          >
            <ShuffleIcon active={shuffle} />
          </IconButton>
        )}
        
        <div className={`flex items-center ${isImmersive ? 'gap-10 sm:gap-14' : 'gap-6 sm:gap-8'}`}>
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
              flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full btn-press transition-[transform,opacity,background-color] duration-300 shadow-xl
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

        {!isImmersive && (
          <IconButton
            label={`Repeat mode: ${repeat}`}
            onClick={cycleRepeat}
            disabled={!hasQueue}
            className={`!h-10 !w-10 sm:!h-12 sm:!w-12 [&_svg]:h-[18px] [&_svg]:w-[18px] sm:[&_svg]:h-5 sm:[&_svg]:w-5 relative ${repeat !== 'none' ? 'text-accent' : 'text-white/50 hover:text-white'}`}
          >
            <RepeatIcon />
            {repeat === 'one' && <span className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 text-[9px] font-black text-accent bg-bg-base/80 rounded-full px-0.5 leading-none">1</span>}
          </IconButton>
        )}
      </div>

      {/* Premium Volume Control Pill */}
      {!isImmersive && (
      <div className={`w-full flex justify-center transition-[opacity,margin] duration-1000 ${showLyrics ? 'opacity-50 hover:opacity-100 mt-6' : 'opacity-100 mt-3'}`}>
        <div className="flex items-center gap-3 bg-white/10 border border-white/20 hover:bg-white/15 backdrop-blur-2xl px-5 py-2 rounded-full w-full max-w-[240px] shadow-2xl transition-colors duration-300 group/vol">
          <IconButton label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="text-white/60 group-hover/vol:text-white/90 hover:!text-white !h-7 !w-7 [&_svg]:h-4 [&_svg]:w-4 transition-colors">
            {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
          </IconButton>
          <RangeSlider label="Volume" value={isMuted ? 0 : volume} max={1} onChange={setVolume} className="flex-1" />
        </div>
      </div>
      )}
    </>
  )
})
