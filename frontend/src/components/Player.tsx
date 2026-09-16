import { useEffect, useState, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, RotateCcw } from 'lucide-react'
import { audio, usePlayerStore, LOADING_MESSAGES } from '@/stores/playerStore'
import { formatDuration } from '@/utils/format'
import { PlayerQueue } from './PlayerQueue'
import { FullPlayer } from './FullPlayer'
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

export function Player() {
  const {
    activeTrack: currentTrack, context, userQueue, isPlaying, currentTime, volume, isMuted,
    shuffle, repeat, isQueueOpen, isFullPlayerOpen,
    streamStatus, downloadPercent, downloadedBytes, totalBytes, downloadError,
    setCurrentTime, setIsPlaying, onTrackEnded,
    togglePlayPause, playNext, playPrev, seek, setVolume,
    toggleMute, toggleShuffle, cycleRepeat, toggleQueue, openFullPlayer, retryStream,
  } = usePlayerStore()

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

  useEffect(() => {
    const onTime  = () => setCurrentTime(audio.currentTime)
    const onEnded = () => onTrackEnded()
    const onPlay  = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onError = () => setIsPlaying(false)

    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended',      onEnded)
    audio.addEventListener('play',       onPlay)
    audio.addEventListener('pause',      onPause)
    audio.addEventListener('error',      onError)

    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended',      onEnded)
      audio.removeEventListener('play',       onPlay)
      audio.removeEventListener('pause',      onPause)
      audio.removeEventListener('error',      onError)
    }
  }, [setCurrentTime, onTrackEnded, setIsPlaying])

  useEffect(() => {
    audio.volume = volume
    audio.muted  = isMuted
  }, [volume, isMuted])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === ' ') {
        event.preventDefault()
        togglePlayPause()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        seek(Math.min((currentTrack?.duration ?? 0), audio.currentTime + 5))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        seek(Math.max(0, audio.currentTime - 5))
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        playNext()
      } else if (event.key.toLowerCase() === 'p') {
        event.preventDefault()
        playPrev()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setVolume(Math.min(1, volume + 0.05))
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setVolume(Math.max(0, volume - 0.05))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentTrack?.duration, playNext, playPrev, seek, togglePlayPause, volume, setVolume])

  const isDownloading = streamStatus === 'downloading'
  const isStreamError = streamStatus === 'error'
  const isLoading = currentTrack?.status === 'loading' || isDownloading
  const isError   = currentTrack?.status === 'error' || isStreamError
  const canPlay   = currentTrack?.status === 'ready' && !isDownloading && !isStreamError
  const hasQueue  = !!currentTrack || userQueue.length > 0 || context.tracks.length > 0
  const progress  = currentTrack && currentTrack.duration > 0
    ? currentTime / currentTrack.duration
    : 0

  return (
    <>
      <AnimatePresence>{isQueueOpen && <PlayerQueue />}</AnimatePresence>
      <AnimatePresence>{isFullPlayerOpen && <FullPlayer />}</AnimatePresence>

      {/* ── Floating MiniPlayer Island — matches mobile MiniPlayer exactly ─── */}
      {currentTrack && !isFullPlayerOpen && (
        <AnimatePresence>
          <motion.div
            key={currentTrack.video_id}
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0,  opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed bottom-3 z-50 left-[72px] right-2 md:left-[228px] md:right-2"
          >
            {/* On wider screens, expand to centered island with full controls */}
            <div
              className="overflow-hidden"
              style={{
                height: 60,
                borderRadius: 14,
                background: 'rgba(18,18,26,0.96)',
                border: '1px solid rgba(255,255,255,0.14)',
                boxShadow: '0 6px 12px rgba(0,0,0,0.60)',
                backdropFilter: 'blur(20px)',
              }}
            >
              {/* Main content row */}
              <div className="flex items-center h-[57.5px] px-3 gap-3">

                {/* Thumbnail */}
                <button
                  className="flex-shrink-0 btn-press"
                  onClick={() => openFullPlayer()}
                  aria-label="Open full player"
                  style={{ borderRadius: 10, overflow: 'hidden', width: 44, height: 44 }}
                >
                  <img
                    src={getProxyImageUrl(currentTrack.thumbnail_url)}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
                  />
                  {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.6)' }}>
                      <Loader2 className="h-4 w-4 text-accent animate-spin" />
                    </div>
                  )}
                </button>

                {/* Track info — click to open full player */}
                <button
                  className="flex-1 min-w-0 text-left btn-press"
                  onClick={() => openFullPlayer()}
                  aria-label="Open full player"
                >
                  <p className="text-sm font-bold text-white truncate leading-tight" style={{ letterSpacing: '-0.2px' }}>
                    {currentTrack.title}
                  </p>
                  <p className="text-xs font-medium truncate mt-0.5" style={{ color: 'rgba(255,255,255,0.60)', lineHeight: '16px' }}>
                    {isDownloading
                      ? <span className="text-accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ animation: 'pulse 2s ease-in-out infinite' }}>{loadingMsg}</span>
                          <span className="tabular-nums font-bold" style={{ opacity: 0.9 }}>{Math.floor(downloadPercent)}%</span>
                          {totalBytes > 0 && (
                            <span style={{ opacity: 0.5, fontSize: 10 }}>· {formatBytes(downloadedBytes)} / {formatBytes(totalBytes)}</span>
                          )}
                        </span>
                      : isStreamError
                        ? <span className="text-danger font-semibold" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            Download failed
                            <button
                              onClick={(e) => { e.stopPropagation(); retryStream() }}
                              className="inline-flex items-center gap-1 text-accent hover:text-white transition-colors"
                              style={{ fontSize: 11 }}
                            >
                              <RotateCcw className="h-3 w-3" /> Retry
                            </button>
                          </span>
                        : isError
                          ? <span className="text-danger font-semibold">Load failed</span>
                          : currentTrack.channel}
                  </p>
                </button>

                {/* Desktop-only: waveform scrubber + time */}
                <div className="hidden md:flex items-center gap-2 flex-1 min-w-0 max-w-xs">
                  <span className="flex-shrink-0 text-[11px] tabular-nums font-medium" style={{ color: 'rgba(255,255,255,0.45)', width: 32, textAlign: 'right' }}>
                    {formatDuration(Math.floor(currentTime))}
                  </span>
                  <WaveformScrubber
                    value={currentTime}
                    max={currentTrack.duration ?? 100}
                    onChange={seek}
                    disabled={!canPlay}
                  />
                  <span className="flex-shrink-0 text-[11px] tabular-nums font-medium" style={{ color: 'rgba(255,255,255,0.45)', width: 32 }}>
                    {formatDuration(currentTrack.duration ?? 0)}
                  </span>
                </div>

                {/* Desktop-only: shuffle + prev */}
                <div className="hidden lg:flex items-center gap-1">
                  <IconButton
                    label={shuffle ? 'Shuffle off' : 'Shuffle on'}
                    onClick={toggleShuffle}
                    disabled={!hasQueue}
                    className={`!w-9 !h-9 !rounded-xl ${shuffle ? 'text-accent' : 'text-text-tertiary hover:text-text-primary'}`}
                  >
                    <ShuffleIcon active={shuffle} />
                  </IconButton>
                  <IconButton
                    label="Previous"
                    onClick={playPrev}
                    disabled={!hasQueue}
                    className="!w-9 !h-9 !rounded-xl text-text-secondary hover:text-text-primary"
                  >
                    <PrevIcon />
                  </IconButton>
                </div>

                {/* Play/Pause — lime circle (matches mobile playBtn 36×36) */}
                <button
                  type="button"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  onClick={(e) => { e.stopPropagation(); togglePlayPause() }}
                  disabled={!canPlay}
                  className="btn-press flex-shrink-0"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: canPlay ? '#FA243C' : 'rgba(255,255,255,0.10)',
                    color: '#0A0A0F',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: canPlay ? '0 2px 8px rgba(250,36,60,0.40)' : 'none',
                    opacity: canPlay ? 1 : 0.4,
                    cursor: canPlay ? 'pointer' : 'not-allowed',
                  }}
                >
                  {isLoading
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : isPlaying
                      ? <PauseIcon className="h-4 w-4" />
                      : <PlayIcon className="h-4 w-4 ml-0.5" />
                  }
                </button>

                {/* Skip next — ghost circle (matches mobile nextBtn) */}
                <button
                  type="button"
                  aria-label="Skip to next"
                  onClick={(e) => { e.stopPropagation(); playNext() }}
                  disabled={!hasQueue}
                  className="btn-press flex-shrink-0"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.08)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: hasQueue ? 1 : 0.4,
                    cursor: hasQueue ? 'pointer' : 'not-allowed',
                  }}
                >
                  <NextIcon />
                </button>

                {/* Desktop-only: repeat + volume + queue */}
                <div className="hidden lg:flex items-center gap-1">
                  <IconButton
                    label={`Repeat: ${repeat}`}
                    onClick={cycleRepeat}
                    disabled={!hasQueue}
                    className={`!w-9 !h-9 !rounded-xl relative ${repeat !== 'none' ? 'text-accent' : 'text-text-tertiary hover:text-text-primary'}`}
                  >
                    <RepeatIcon />
                    {repeat === 'one' && <span className="absolute right-0.5 top-0 text-[9px] font-black text-accent">1</span>}
                  </IconButton>
                  <IconButton
                    label={isQueueOpen ? 'Close queue' : 'Open queue'}
                    onClick={toggleQueue}
                    className={`!w-9 !h-9 !rounded-xl ${isQueueOpen ? 'text-accent bg-accent/15' : 'text-text-tertiary hover:text-text-primary'}`}
                  >
                    <QueueIcon />
                  </IconButton>
                  <IconButton
                    label={isMuted ? 'Unmute' : 'Mute'}
                    onClick={toggleMute}
                    className="!w-9 !h-9 !rounded-xl text-text-tertiary hover:text-text-primary"
                  >
                    {isMuted || volume === 0 ? <MuteIcon /> : volume < 0.5 ? <VolumeLowIcon /> : <VolumeHighIcon />}
                  </IconButton>
                  <RangeSlider
                    label="Volume"
                    value={isMuted ? 0 : volume}
                    max={1}
                    onChange={setVolume}
                    className="w-20"
                  />
                </div>

                {/* Mobile song actions */}
                <div className="lg:hidden">
                  <SongActions
                    track={currentTrack}
                    showPlay={false}
                    showQueue={false}
                    iconOnly={true}
                    className="!gap-0"
                    buttonClassName="h-9 w-9 text-text-tertiary hover:text-text-primary"
                  />
                </div>
              </div>

              {/* Progress line at bottom — download progress when downloading, playback progress otherwise */}
              <div
                className="absolute bottom-0 left-0 right-0"
                style={{ height: isDownloading ? 3 : 2.5, background: 'rgba(255,255,255,0.08)' }}
              >
                <div
                  className="stream-progress-bar"
                  style={{
                    width: isDownloading
                      ? `${Math.min(downloadPercent, 100)}%`
                      : `${Math.min(progress * 100, 100)}%`,
                    height: '100%',
                    background: '#FA243C',
                    boxShadow: isDownloading
                      ? '0 0 10px rgba(250,36,60,0.9), 0 0 3px rgba(250,36,60,0.6)'
                      : '0 0 6px rgba(250,36,60,0.8)',
                    transition: isDownloading
                      ? 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
                      : 'width 0.3s linear',
                  }}
                />
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </>
  )
}

function Spinner({ className }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className ?? ''}`} aria-hidden="true" />
}
