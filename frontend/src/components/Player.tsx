import { useEffect, useState, useCallback, useRef, memo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, RotateCcw } from 'lucide-react'
import { audio, usePlayerStore, LOADING_MESSAGES, getCurrentTime } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { subscribeToPlaybackTime, playbackTimeRef } from '@/utils/usePlaybackTime'
import { PlayerQueue } from './PlayerQueue'
import { FullPlayer } from './FullPlayer'
import { WaveformScrubber } from './WaveformScrubber'
import { SongActions } from './SongActions'
import { getProxyImageUrl, cacheImageToDisk, useCachedImage } from '@/utils/image'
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

export function Player() {
  // ── Granular store selectors — each only triggers re-render when its value changes ──
  const currentTrack   = usePlayerStore(s => s.activeTrack)
  const isPlaying      = usePlayerStore(s => s.isPlaying)
  const isQueueOpen    = usePlayerStore(s => s.isQueueOpen)
  const isFullPlayerOpen = usePlayerStore(s => s.isFullPlayerOpen)
  const streamStatus   = usePlayerStore(s => s.streamStatus)
  const downloadPercent = usePlayerStore(s => s.downloadPercent)
  const downloadError  = usePlayerStore(s => s.downloadError)
  const highlights = usePlayerStore(s => s.highlights)

  // ── Actions (stable references — never cause re-renders) ──
  const setIsPlaying   = usePlayerStore(s => s.setIsPlaying)
  const onTrackEnded   = usePlayerStore(s => s.onTrackEnded)
  const openFullPlayer = usePlayerStore(s => s.openFullPlayer)

  // ── Audio event listeners — stable, never recreated ──
  useEffect(() => {
    const onEnded = () => onTrackEnded()
    const onPlay  = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onError = () => setIsPlaying(false)

    audio.addEventListener('ended',  onEnded)
    audio.addEventListener('play',   onPlay)
    audio.addEventListener('pause',  onPause)
    audio.addEventListener('error',  onError)

    return () => {
      audio.removeEventListener('ended',  onEnded)
      audio.removeEventListener('play',   onPlay)
      audio.removeEventListener('pause',  onPause)
      audio.removeEventListener('error',  onError)
    }
  }, [setIsPlaying, onTrackEnded])

  // ── Keyboard shortcuts — use refs to avoid recreating listener ──
  const volumeRef = useRef(usePlayerStore.getState().volume)
  useEffect(() => {
    return usePlayerStore.subscribe(s => { volumeRef.current = s.volume })
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

      const store = usePlayerStore.getState()
      if (event.key === ' ') {
        event.preventDefault()
        store.togglePlayPause()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        store.seek(Math.min((store.activeTrack?.duration ?? 0), getCurrentTime() + 5))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        store.seek(Math.max(0, getCurrentTime() - 5))
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        store.playNext()
      } else if (event.key.toLowerCase() === 'p') {
        event.preventDefault()
        store.playPrev()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        store.setVolume(Math.min(1, volumeRef.current + 0.05))
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        store.setVolume(Math.max(0, volumeRef.current - 0.05))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, []) // empty deps — refs used for dynamic values

  // ── Sync volume/mute to audio element ──
  const volume = usePlayerStore(s => s.volume)
  const isMuted = usePlayerStore(s => s.isMuted)
  useEffect(() => {
    audio.volume = volume
    audio.muted  = isMuted
  }, [volume, isMuted])

  const isDownloading = streamStatus === 'downloading'
  const isStreamError = streamStatus === 'error'
  const isLoading = currentTrack?.status === 'loading' || isDownloading
  const isError   = currentTrack?.status === 'error' || isStreamError
  const canPlay   = currentTrack?.status === 'ready' && !isDownloading && !isStreamError

  return (
    <>
      <AnimatePresence>{isQueueOpen && <PlayerQueue />}</AnimatePresence>
      <AnimatePresence>{isFullPlayerOpen && <FullPlayer />}</AnimatePresence>

      {/* ── Floating MiniPlayer Island — Dynamic Island Redesign ─── */}
      {currentTrack && !isFullPlayerOpen && (
        <AnimatePresence>
          <motion.div
            key="mini-player"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 240, mass: 0.8 }}
            className={`fixed bottom-0 left-0 z-50 pointer-events-none transition-[right] duration-500 ${isQueueOpen ? 'right-0 md:right-[380px]' : 'right-0'} ${!isQueueOpen ? 'translate-y-0' : 'translate-y-full md:translate-y-0'}`}
          >
            <div 
              className="w-full flex justify-center pointer-events-auto"
              onWheel={(e) => {
                if (e.deltaY < -10) openFullPlayer()
              }}
            >
              
              {/* Sticky Dynamic Bottom Bar */}
              <div
                className="relative overflow-hidden w-full flex flex-col group"
                style={{
                  height: 72,
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  boxShadow: '0 -4px 32px rgba(0,0,0,0.8)',
                  background: 'rgba(18,18,18,0.85)',
                  backdropFilter: 'blur(40px)',
                  WebkitBackdropFilter: 'blur(40px)',
                }}
              >
                {/* Dynamic Blurred Background (Darker) */}
                <div 
                  className="absolute inset-0 pointer-events-none z-0 transition-[background-image] duration-700 ease-out"
                  style={{
                    backgroundImage: `url(${getProxyImageUrl(currentTrack.thumbnail_url)})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(30px) saturate(1.2) brightness(0.25)',
                    transform: 'scale(1.2)',
                  }}
                />
                
                {/* Secondary Dark Overlay to ensure it stays very dark */}
                <div className="absolute inset-0 bg-black/60 pointer-events-none z-0" />

                {/* Main Content Row */}
                <div className="relative z-10 flex items-center px-4 gap-4 h-full w-full justify-between">
                  
                  {/* Left: Artwork & Info */}
                  <MiniPlayerTrackInfo
                    currentTrack={currentTrack}
                    isLoading={isLoading}
                    isDownloading={isDownloading}
                    isStreamError={isStreamError}
                    isError={isError}
                    streamStatus={streamStatus}
                    downloadPercent={downloadPercent}
                    openFullPlayer={openFullPlayer}
                  />

                  {/* Center: Controls */}
                  <MiniPlayerControls
                    isPlaying={isPlaying}
                    isLoading={isLoading}
                    canPlay={canPlay}
                    currentTrack={currentTrack}
                  />

                  {/* Right: Scrubber + Volume + Queue */}
                  <MiniPlayerRight
                    currentTrack={currentTrack}
                    canPlay={canPlay}
                    highlights={highlights}
                  />

                  {/* Mobile controls */}
                  <MiniPlayerMobile
                    isPlaying={isPlaying}
                    isLoading={isLoading}
                    canPlay={canPlay}
                    currentTrack={currentTrack}
                  />

                </div>

                {/* Bottom Progress Line Overlay (mobile) — RAF-driven */}
                <MobileProgressBar
                  isDownloading={isDownloading}
                  downloadPercent={downloadPercent}
                  trackDuration={currentTrack.duration}
                />
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </>
  )
}

// ─── Memoized Sub-Components ────────────────────────────────────────────────

/** Track info section — only re-renders when track/loading state changes */
const MiniPlayerTrackInfo = memo(function MiniPlayerTrackInfo({
  currentTrack, isLoading, isDownloading, isStreamError, isError,
  streamStatus, downloadPercent, openFullPlayer,
}: any) {
  const retryStream = usePlayerStore(s => s.retryStream)

  // Loading messages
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

  return (
    <div className="flex flex-1 items-center min-w-0 md:max-w-[30%]">
      <div 
        className="flex items-center flex-shrink-0 cursor-pointer btn-press max-w-[200px] xl:max-w-[280px]"
        onClick={() => openFullPlayer()}
        aria-label="Open full player"
      >
        {/* Thumbnail */}
        <div className="relative overflow-hidden rounded-md border border-white/5 flex-shrink-0" style={{ width: 56, height: 56 }}>
          <img
            src={getProxyImageUrl(currentTrack.thumbnail_url)}
            alt={currentTrack.title}
            className="w-full h-full object-cover"
            onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
          />
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <Loader2 className="h-5 w-5 text-accent animate-spin" />
            </div>
          )}
        </div>

        {/* Track Info */}
        <div className="flex-1 min-w-0 text-left pl-3 py-1 flex flex-col justify-center">
          <p className="text-[15px] font-bold text-white truncate leading-tight drop-shadow-md">
            {currentTrack.title}
          </p>
          <p className="text-[12px] font-medium text-white/50 truncate leading-tight mt-1">
            {isDownloading
              ? <span className="text-accent flex items-center gap-1.5">
                  <span className="animate-pulse">{loadingMsg}</span>
                  <span className="tabular-nums">{Math.floor(downloadPercent)}%</span>
                </span>
              : isStreamError
                ? <span className="text-danger flex items-center gap-1">Failed <RotateCcw className="h-3 w-3 cursor-pointer text-accent" onClick={(e) => { e.stopPropagation(); retryStream() }}/></span>
                : isError
                  ? <span className="text-danger">Failed</span>
                  : currentTrack.channel}
          </p>
        </div>

        {/* Actions (Like) */}
        <div className="ml-2 mr-2 hidden md:flex items-center">
          <SongActions
            track={currentTrack}
            showPlay={false}
            showQueue={false}
            showDownload={false}
            showPlaylist={false}
            iconOnly={true}
            variant="ghost"
          />
        </div>
      </div>
    </div>
  )
})

/** Center controls — only re-renders on isPlaying/canPlay/shuffle/repeat */
const MiniPlayerControls = memo(function MiniPlayerControls({
  isPlaying, isLoading, canPlay, currentTrack,
}: any) {
  const shuffle = usePlayerStore(s => s.shuffle)
  const repeat = usePlayerStore(s => s.repeat)
  const context = usePlayerStore(s => s.context)
  const userQueue = usePlayerStore(s => s.userQueue)
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)
  const playNext = usePlayerStore(s => s.playNext)
  const playPrev = usePlayerStore(s => s.playPrev)
  const toggleShuffle = usePlayerStore(s => s.toggleShuffle)
  const cycleRepeat = usePlayerStore(s => s.cycleRepeat)

  const hasQueue = !!currentTrack || userQueue.length > 0 || context.tracks.length > 0

  return (
    <div className="hidden md:flex flex-1 justify-center items-center gap-2 lg:gap-4 max-w-[40%]">
      <IconButton
        label={shuffle ? 'Shuffle off' : 'Shuffle on'}
        onClick={toggleShuffle}
        disabled={!hasQueue}
        className={`!w-10 !h-10 !rounded-full ${shuffle ? 'text-accent' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
      >
        <ShuffleIcon active={shuffle} />
      </IconButton>
      <IconButton
        label="Previous"
        onClick={playPrev}
        disabled={!hasQueue}
        className="!w-10 !h-10 !rounded-full text-white/80 hover:text-white hover:bg-white/10"
      >
        <PrevIcon />
      </IconButton>

      {/* Play/Pause (Plain Icon) */}
      <button
        type="button"
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={(e) => { e.stopPropagation(); togglePlayPause() }}
        disabled={!canPlay}
        className="btn-press flex-shrink-0 relative group/playBtn mx-1 text-white hover:scale-110 transition-transform"
        style={{
          width: 56,
          height: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: canPlay ? 1 : 0.5,
          cursor: canPlay ? 'pointer' : 'not-allowed',
        }}
      >
        {isLoading ? (
          <Loader2 className="h-8 w-8 animate-spin text-white" />
        ) : isPlaying ? (
          <PauseIcon className="h-10 w-10 fill-current drop-shadow-md" />
        ) : (
          <PlayIcon className="h-10 w-10 ml-1 fill-current drop-shadow-md" />
        )}
      </button>

      <IconButton
        label="Next"
        onClick={playNext}
        disabled={!hasQueue}
        className="!w-10 !h-10 !rounded-full text-white/80 hover:text-white hover:bg-white/10"
      >
        <NextIcon />
      </IconButton>

      <IconButton
        label={`Repeat: ${repeat}`}
        onClick={cycleRepeat}
        disabled={!hasQueue}
        className={`!w-10 !h-10 !rounded-full relative ${repeat !== 'none' ? 'text-accent' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
      >
        <RepeatIcon />
        {repeat === 'one' && <span className="absolute right-1 top-1 text-[10px] font-black text-accent drop-shadow">1</span>}
      </IconButton>
    </div>
  )
})

/** Right section — scrubber, volume, queue button */
const MiniPlayerRight = memo(function MiniPlayerRight({ currentTrack, canPlay, highlights }: any) {
  const isQueueOpen = usePlayerStore(s => s.isQueueOpen)
  const volume = usePlayerStore(s => s.volume)
  const isMuted = usePlayerStore(s => s.isMuted)
  const toggleQueue = usePlayerStore(s => s.toggleQueue)
  const toggleMute = usePlayerStore(s => s.toggleMute)
  const setVolume = usePlayerStore(s => s.setVolume)
  const seek = usePlayerStore(s => s.seek)
  const markHighlight = usePlayerStore(s => s.markHighlight)

  // RAF-driven time displays
  const currentTimeRef = useRef<HTMLSpanElement>(null)
  const durationTimeRef = useRef<HTMLSpanElement>(null)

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

  useEffect(() => {
    if (durationTimeRef.current) {
      durationTimeRef.current.textContent = formatDuration(currentTrack.duration ?? 0)
    }
  }, [currentTrack.duration])

  return (
    <div className="hidden md:flex flex-1 items-center justify-end gap-3 min-w-0 md:max-w-[30%] pr-2">
      {/* Scrubber */}
      <div className="flex flex-1 items-center min-w-0 max-w-[200px] xl:max-w-[280px]">
        <span
          ref={currentTimeRef}
          className="text-[11px] font-medium text-white/40 w-10 text-right mr-3 tabular-nums flex-shrink-0"
        >
          0:00
        </span>
        <div className="flex-1 min-w-0">
          <WaveformScrubber
            max={currentTrack.duration ?? 100}
            onChange={seek}
            disabled={!canPlay}
            useRAF={true}
            highlights={highlights}
          />
        </div>
        <span
          ref={durationTimeRef}
          className="text-[11px] font-medium text-white/40 w-10 ml-3 tabular-nums flex-shrink-0"
        >
          {formatDuration(currentTrack.duration ?? 0)}
        </span>
      </div>

      <IconButton
        label="Like this part"
        onClick={() => markHighlight(Math.floor(audio.currentTime))}
        className="!w-10 !h-10 !rounded-full text-white/70 hover:text-accent hover:bg-white/10"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
      </IconButton>
      
      <IconButton
        label={isQueueOpen ? 'Close queue' : 'Open queue'}
        onClick={toggleQueue}
        className={`!w-10 !h-10 !rounded-full ${isQueueOpen ? 'text-accent bg-white/15' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
      >
        <QueueIcon />
      </IconButton>
      
      <div className="flex items-center group/vol">
        <IconButton
          label={isMuted ? 'Unmute' : 'Mute'}
          onClick={toggleMute}
          className="!w-10 !h-10 !rounded-full text-white/80 hover:text-white hover:bg-white/10 z-10"
        >
          {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
        </IconButton>
        <div className="w-0 overflow-hidden group-hover/vol:w-20 transition-[width] duration-300 ease-out flex items-center">
          <RangeSlider
            label="Volume"
            value={isMuted ? 0 : volume}
            max={1}
            onChange={setVolume}
            className="w-full pr-2"
          />
        </div>
      </div>
    </div>
  )
})

/** Mobile play/pause + actions */
const MiniPlayerMobile = memo(function MiniPlayerMobile({
  isPlaying, isLoading, canPlay, currentTrack,
}: any) {
  const togglePlayPause = usePlayerStore(s => s.togglePlayPause)

  return (
    <div className="md:hidden flex items-center pr-2 ml-auto">
      <button
        type="button"
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={(e) => { e.stopPropagation(); togglePlayPause() }}
        disabled={!canPlay}
        className="btn-press flex-shrink-0 relative group/playBtn text-white transition-transform hover:scale-105"
        style={{
          width: 48,
          height: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: canPlay ? 1 : 0.5,
        }}
      >
        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : isPlaying ? (
          <PauseIcon className="h-8 w-8 fill-current drop-shadow-md" />
        ) : (
          <PlayIcon className="h-8 w-8 ml-1 fill-current drop-shadow-md" />
        )}
      </button>
      
      <SongActions
        track={currentTrack}
        showPlay={false}
        showQueue={false}
        showDownload={false}
        showPlaylist={false}
        iconOnly={true}
        className="!gap-0 ml-1"
        buttonClassName="h-10 w-10 text-white/80 hover:text-white bg-transparent"
      />
    </div>
  )
})

/** Mobile bottom progress bar — RAF-driven via scaleX */
const MobileProgressBar = memo(function MobileProgressBar({
  isDownloading, downloadPercent, trackDuration,
}: {
  isDownloading: boolean
  downloadPercent: number
  trackDuration: number
}) {
  const fillRef = useRef<HTMLDivElement>(null)

  // RAF-driven progress for playback
  useEffect(() => {
    if (isDownloading) return

    const unsub = subscribeToPlaybackTime((time) => {
      if (fillRef.current && trackDuration > 0) {
        const pct = Math.min(1, time / trackDuration)
        fillRef.current.style.transform = `scaleX(${pct})`
      }
    })
    return unsub
  }, [isDownloading, trackDuration])

  // Download progress
  useEffect(() => {
    if (isDownloading && fillRef.current) {
      fillRef.current.style.transform = `scaleX(${Math.min(downloadPercent, 100) / 100})`
    }
  }, [isDownloading, downloadPercent])

  return (
    <div className="absolute bottom-0 left-0 right-0 h-1 md:hidden">
      <div
        ref={fillRef}
        className="h-full bg-accent progress-fill-gpu"
        style={{
          transform: 'scaleX(0)',
          boxShadow: '0 -2px 10px rgba(255,45,85,0.8)',
        }}
      />
    </div>
  )
})
