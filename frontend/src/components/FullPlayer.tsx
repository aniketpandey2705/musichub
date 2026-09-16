import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Disc3, Loader2, Music2, RotateCcw, Mic2 } from 'lucide-react'
import { usePlayerStore, LOADING_MESSAGES } from '@/stores/playerStore'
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
    streamStatus, downloadPercent, downloadedBytes, totalBytes, downloadError,
    closeFullPlayer, togglePlayPause, playNext, playPrev,
    seek, setVolume, toggleMute, toggleShuffle, cycleRepeat, toggleQueue, retryStream,
  } = usePlayerStore()

  const [showLyrics, setShowLyrics] = useState(true)
  const [isTransitioning, setIsTransitioning] = useState(false)

  const toggleLyrics = useCallback(() => {
    setIsTransitioning(true)
    setShowLyrics(prev => !prev)
    setTimeout(() => setIsTransitioning(false), 250)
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
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      
      if (e.key === 'Escape') closeFullPlayer()
      if (e.key.toLowerCase() === 'l') toggleLyrics()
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

  const isDownloading = streamStatus === 'downloading'
  const isStreamError = streamStatus === 'error'
  const isLoading = track.status === 'loading' || isDownloading
  const canPlay   = track.status === 'ready' && !isDownloading && !isStreamError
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
        className="absolute inset-0 opacity-70 pointer-events-none transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] scale-110"
        style={{
          backgroundImage: `url(${getProxyImageUrl(track.thumbnail_url)})`,
          backgroundSize: 'cover',
          backgroundPosition: showLyrics ? 'center left' : 'center center',
          filter: 'blur(120px) saturate(2)',
        }}
      />

      {/* Black Gradient Overlay from Right to Left */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'opacity-100' : 'opacity-0'}`}
        style={{
          background: 'linear-gradient(to left, #000000 0%, #000000 35%, rgba(0,0,0,0.7) 65%, transparent 100%)',
        }}
      />
      
      {/* General Dark Overlay for when lyrics are hidden to keep text legible */}
      <div
        className={`absolute inset-0 bg-black/40 pointer-events-none transition-opacity duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${!showLyrics ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Seamless Top Controls */}
      <div className={`relative flex w-full items-center justify-between px-8 pb-2 z-20 transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'pt-8' : 'pt-4'}`}>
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

        <div className="flex items-center gap-2">
          <button
            onClick={toggleLyrics}
            className={`hidden lg:flex items-center justify-center h-10 w-10 rounded-full bg-black/20 border transition-all btn-press shadow-subtle backdrop-blur-md ${showLyrics ? 'text-accent border-accent/40 shadow-accent-glow bg-accent/10' : 'border-white/10 text-white/70 hover:text-white hover:bg-white/10'}`}
            title={showLyrics ? 'Hide Lyrics' : 'Show Lyrics'}
          >
            <Mic2 className="h-5 w-5" />
          </button>
          <button
            onClick={toggleQueue}
            className={`flex items-center justify-center h-10 w-10 rounded-full bg-black/20 border transition-all btn-press shadow-subtle backdrop-blur-md ${isQueueOpen ? 'text-accent border-accent/40 shadow-accent-glow bg-accent/10' : 'border-white/10 text-white/70 hover:text-white hover:bg-white/10'}`}
            aria-label={isQueueOpen ? 'Close queue' : 'Open queue'}
          >
            <QueueIcon />
          </button>
        </div>
      </div>

      {/* Main Content Body */}
      <div className={`relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-center overflow-hidden px-4 sm:px-8 py-2 sm:py-4 max-w-7xl mx-auto w-full z-10 transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] gap-8 ${showLyrics ? 'lg:gap-24' : 'lg:gap-0'}`}>
        
        {/* Left Side: Open Time-Synced Lyrics (Hidden on narrow screens) */}
        <div 
          className={`hidden lg:flex flex-col h-full justify-center overflow-hidden transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            showLyrics ? 'flex-1 py-4 lg:pr-16 xl:pr-32' : 'flex-[0_0_0%] m-0 p-0'
          }`}
        >
          <div className={`flex flex-col h-full justify-center w-full min-w-[500px] transition-all origin-left ${
            showLyrics 
              ? 'duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] opacity-100 translate-x-0 blur-0 scale-100' 
              : 'duration-[250ms] ease-out opacity-0 -translate-x-16 blur-md scale-95'
          }`}>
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
        </div>

        {/* Right Side: Album Artwork & Transport Controls */}
        <div className={`flex flex-col items-center w-full h-full justify-center pt-2 transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'max-w-[400px] lg:max-w-[480px] pb-8' : 'max-w-[560px] lg:max-w-[800px] pb-4'}`}>
          
          {/* Album Artwork Container */}
          <div className={`flex-1 w-full min-h-0 flex flex-col justify-center items-center transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'py-2 sm:py-6' : 'py-1 sm:py-2'}`}>
            <div 
              className={`relative h-full aspect-square max-w-full rounded-3xl overflow-hidden border border-glass-border bg-black/40 shadow-float transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] flex-shrink ${showLyrics ? 'max-h-[450px]' : 'max-h-[75vh]'} ${isTransitioning ? 'blur-[3px] scale-[0.98]' : 'blur-0 scale-100'}`}
            >
              <img
                src={track.thumbnail_url?.includes('default.jpg') ? track.thumbnail_url : getProxyImageUrl(track.thumbnail_url)}
                alt={track.title}
                className="h-full w-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (!target.dataset.fallbackTried && track.video_id) {
                    target.dataset.fallbackTried = 'true';
                    const fallbackUrl = `https://i.ytimg.com/vi/${track.video_id}/mqdefault.jpg`;
                    target.src = fallbackUrl;
                    // Also update the track in the store so the background blur updates
                    usePlayerStore.setState(s => ({
                      activeTrack: s.activeTrack?.tempId === track.tempId ? { ...s.activeTrack, thumbnail_url: fallbackUrl } : s.activeTrack
                    }))
                  } else {
                    target.style.display = 'none';
                  }
                }}
              />
              <AnimatePresence>
                {isLoading && (
                  <motion.div 
                    initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                    animate={{ opacity: 1, backdropFilter: 'blur(12px)' }}
                    exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                    transition={{ duration: 0.5, ease: 'easeInOut' }}
                    className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 gap-3"
                  >
                    <Loader2 className="h-10 w-10 animate-spin text-accent" />
                    {isStreamError && (
                      <>
                        <p className="text-sm font-bold text-danger text-center px-4">Download failed</p>
                        <button
                          onClick={retryStream}
                          className="flex items-center gap-1.5 text-sm font-bold text-accent hover:text-white transition-colors"
                        >
                          <RotateCcw className="h-4 w-4" /> Retry
                        </button>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Controls Container */}
          <div className={`w-full flex-shrink-0 flex flex-col transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] pt-4 ${isTransitioning ? 'blur-[3px] scale-[0.98]' : 'blur-0 scale-100'}`}>
            {/* Track Details & Actions */}
            <div className={`w-full flex items-center justify-between px-1 transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'mb-6' : 'mb-4'}`}>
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

            {/* Progress Scrubber / Download Progress */}
            <div className={`w-full space-y-1.5 transition-all duration-[600ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] ${showLyrics ? 'mb-6' : 'mb-4'}`}>
              <AnimatePresence mode="wait">
                {isDownloading ? (
                  <motion.div 
                    key="download"
                    initial={{ opacity: 0, filter: 'blur(8px)', y: -10 }}
                    animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                    exit={{ opacity: 0, filter: 'blur(8px)', y: 10 }}
                    transition={{ duration: 0.4 }}
                    className="w-full space-y-1.5"
                  >
                    {/* Download progress bar replaces waveform during download */}
                    <div style={{ width: '100%', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.10)', overflow: 'hidden' }}>
                      <div
                        className="stream-progress-bar"
                        style={{
                          width: `${Math.min(downloadPercent, 100)}%`,
                          height: '100%',
                          borderRadius: 3,
                          background: 'linear-gradient(90deg, #FA243C, #FF6B81)',
                          boxShadow: '0 0 12px rgba(250,36,60,0.8), 0 0 4px rgba(250,36,60,0.4)',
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
                  <motion.div 
                    key="playback"
                    initial={{ opacity: 0, filter: 'blur(8px)', y: -10 }}
                    animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                    exit={{ opacity: 0, filter: 'blur(8px)', y: 10 }}
                    transition={{ duration: 0.4 }}
                    className="w-full space-y-1.5"
                  >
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
                  </motion.div>
                )}
              </AnimatePresence>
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

            {/* Premium Volume Control Pill */}
            <div className={`w-full flex justify-center transition-all duration-[600ms] ${showLyrics ? 'opacity-50 hover:opacity-100 mt-6' : 'opacity-100 mt-3'}`}>
              <div className="flex items-center gap-3 bg-white/10 border border-white/20 hover:bg-white/15 backdrop-blur-2xl px-5 py-2 rounded-full w-full max-w-[240px] shadow-2xl transition-all duration-300 group/vol">
                <IconButton label={isMuted ? 'Unmute' : 'Mute'} onClick={toggleMute} className="text-white/60 group-hover/vol:text-white/90 hover:!text-white !h-7 !w-7 [&_svg]:h-4 [&_svg]:w-4 transition-colors">
                  {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
                </IconButton>
                <RangeSlider label="Volume" value={isMuted ? 0 : volume} max={1} onChange={setVolume} className="flex-1" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
