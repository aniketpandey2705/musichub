import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Loader2, Music2, Mic2, Maximize2 } from 'lucide-react'
import { usePlayerStore, LOADING_MESSAGES } from '@/stores/playerStore'
import { useQuery } from '@tanstack/react-query'
import { getLyrics } from '@/api/player'
import { SongActions } from './SongActions'
import { getProxyImageUrl } from '@/utils/image'
import { useSongColor } from '@/utils/useSongColor'
import { useThemeStore } from '@/stores/themeStore'
import { resumeAudioAnalyser } from '@/utils/audioAnalyser'
import {
  ExperienceLyrics,
  EdgeLightStreak,
  EdgeSoundAura,
  ArtBlurDotBackground,
  ExperienceAmbientBackground,
  LyricsSyncTweak,
  type LyricsArrangement,
  type ExperienceVisualMode,
} from './experience'
import {
  parseLrcLyrics,
  FullPlayerHeader,
  SyncedLyricsPanel,
  FullPlayerArtwork,
  FullPlayerScrubber,
  FullPlayerTransport,
} from './player-ui'
import { IconButton, QueueIcon } from './playerControls'

export function FullPlayer() {
  // ── Granular store selectors ──
  const track = usePlayerStore(s => s.activeTrack)
  const isPlaying = usePlayerStore(s => s.isPlaying)
  const lowRamMode = useThemeStore(s => s.lowRamMode)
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
  const [lyricsMode, setLyricsMode] = useState<'experience' | 'aura' | 'depth' | 'airplane' | 'classic'>('experience')
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Experience Mode Lyrics Arrangement & Customization
  const [lyricsTextColor, setLyricsTextColor] = useState<string>(() => {
    return localStorage.getItem('experience_lyrics_text_color') || '#ffffff'
  })

  const [lyricsArrangement, setLyricsArrangement] = useState<LyricsArrangement>(() => {
    const saved = localStorage.getItem('experience_lyrics_arrangement')
    return (saved === 'chatbox' || saved === 'random' || saved === 'single' || saved === 'words' || saved === 'scatter')
      ? (saved === 'scatter' ? 'random' : (saved as LyricsArrangement))
      : 'random'
  })

  const [experienceVisualMode, setExperienceVisualMode] = useState<ExperienceVisualMode>(() => {
    const saved = localStorage.getItem('experience_visual_mode')
    return saved === 'aura' ? 'aura' : 'streak'
  })

  const [depthGlassEnabled, setDepthGlassEnabled] = useState<boolean>(() => {
    return localStorage.getItem('depth_glass_ripples') !== 'false'
  })

  const [clockNow, setClockNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 10_000)
    return () => window.clearInterval(id)
  }, [])

  const [clockHours, clockMinutes] = useMemo(() => {
    const raw = clockNow
      .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      .replace(/\s?(AM|PM)$/i, '')
    const [h = '00', m = '00'] = raw.split(':')
    return [h, m]
  }, [clockNow])

  const handleDepthGlassChange = useCallback((enabled: boolean) => {
    setDepthGlassEnabled(enabled)
    localStorage.setItem('depth_glass_ripples', String(enabled))
  }, [])

  const handleTextColorChange = useCallback((color: string) => {
    setLyricsTextColor(color)
    localStorage.setItem('experience_lyrics_text_color', color)
  }, [])

  const handleArrangementChange = useCallback((arr: LyricsArrangement) => {
    setLyricsArrangement(arr)
    localStorage.setItem('experience_lyrics_arrangement', arr)
  }, [])

  const handleVisualModeChange = useCallback((mode: ExperienceVisualMode) => {
    resumeAudioAnalyser()
    setExperienceVisualMode(mode)
    localStorage.setItem('experience_visual_mode', mode)
  }, [])

  // Per-song persistent lyrics sync offset (in seconds)
  const [lyricsOffset, setLyricsOffset] = useState<number>(() => {
    if (!track?.video_id) return 0
    const saved = localStorage.getItem(`lyrics_offset_${track.video_id}`)
    return saved !== null ? parseFloat(saved) : 0
  })

  // Track changed -> load song-specific offset
  const prevTrackId = useRef(track?.video_id)
  useEffect(() => {
    if (track?.video_id && track.video_id !== prevTrackId.current) {
      prevTrackId.current = track.video_id
      const saved = localStorage.getItem(`lyrics_offset_${track.video_id}`)
      setLyricsOffset(saved !== null ? parseFloat(saved) : 0)
    }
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
    setShowLyrics(v => !v)
    setTimeout(() => setIsTransitioning(false), 500)
  }, [])

  // Immersive Fullscreen state
  const [isImmersive, setIsImmersive] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const controlsTimeout = useRef<NodeJS.Timeout | null>(null)

  const handleMouseMove = useCallback(() => {
    setShowControls(true)
    if (controlsTimeout.current) clearTimeout(controlsTimeout.current)
    if (isImmersive) {
      controlsTimeout.current = setTimeout(() => {
        setShowControls(false)
      }, 3000)
    }
  }, [isImmersive])

  const toggleFullscreen = useCallback(async () => {
    try {
      resumeAudioAnalyser()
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

  // Keyboard shortcuts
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

  // Lyrics query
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
  const canPlay = track.status === 'ready' && !isDownloading && !isStreamError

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
      className={`fixed inset-0 z-[60] flex flex-col overflow-hidden bg-black/60 backdrop-blur-2xl text-text-primary font-player select-none ${isImmersive && !showControls ? 'cursor-none' : 'cursor-auto'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing full player"
    >
      {/* Moving Ambient Fluid Aurora Background ONLY in Experience Streak Mode */}
      <ExperienceAmbientBackground
        active={!lowRamMode && isImmersive && showLyrics && lyricsMode === 'experience' && experienceVisualMode === 'streak'}
        primaryColor={songPalette.primary}
        secondaryColor={songPalette.secondary}
      />

      {/* Edge Light Streak in Experience Streak Mode (steady) AND Depth/Airplane Mode (audio-reactive) */}
      <EdgeLightStreak
        active={
          !lowRamMode &&
          isImmersive &&
          showLyrics &&
          (lyricsMode === 'depth' || lyricsMode === 'airplane' || (lyricsMode === 'experience' && experienceVisualMode === 'streak'))
        }
        audioReactive={lyricsMode === 'depth' || lyricsMode === 'airplane'}
        primaryColor={songPalette.primary}
        secondaryColor={songPalette.secondary}
      />

      {/* Blurred Artcover + Music-Reactive Flowing Curve Glass Refraction in Depth & Airplane Modes */}
      <ArtBlurDotBackground
        active={isImmersive && showLyrics && (lyricsMode === 'depth' || lyricsMode === 'airplane')}
        thumbnailUrl={track.thumbnail_url}
        primaryColor={songPalette.primary}
        secondaryColor={songPalette.secondary}
        glassRipplesEnabled={depthGlassEnabled && !lowRamMode}
      />

      {/* Sound-Reactive Plasma Edge Aura in Aura Mode or Experience Aura Edge Mode */}
      <EdgeSoundAura
        active={
          !lowRamMode &&
          isImmersive &&
          showLyrics &&
          (lyricsMode === 'aura' || (lyricsMode === 'experience' && experienceVisualMode === 'aura'))
        }
        primaryColor={songPalette.primary}
        secondaryColor={songPalette.secondary}
      />

      {/* Blurred Artwork Background */}
      <motion.div
        animate={isImmersive ? { backgroundPosition: ['0% 0%', '100% 100%', '0% 100%', '100% 0%', '0% 0%'] } : {}}
        transition={isImmersive ? { duration: 120, ease: "linear", repeat: Infinity } : {}}
        className={`absolute inset-0 pointer-events-none transition-[background-position,opacity] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          isImmersive &&
          showLyrics &&
          (lyricsMode === 'aura' ||
            lyricsMode === 'depth' ||
            lyricsMode === 'airplane' ||
            (lyricsMode === 'experience' && experienceVisualMode === 'aura'))
            ? 'opacity-0'
            : isImmersive && showLyrics && lyricsMode === 'experience'
              ? 'opacity-25'
              : 'opacity-70'
        }`}
        style={{
          backgroundImage: `url(${getProxyImageUrl(track.thumbnail_url)})`,
          backgroundSize: isImmersive ? '150% 150%' : 'cover',
          backgroundPosition: showLyrics ? '0% 50%' : '50% 50%',
          filter: 'blur(80px) saturate(2)',
          transform: 'scale(1.2) translateZ(0)',
        }}
      />

      {/* Black Gradient Overlay from Right to Left (hidden in Depth & Airplane modes so artcover fills 100% of screen) */}
      <div
        className={`absolute inset-0 pointer-events-none transition-[opacity,background-position] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
          showLyrics && !(isImmersive && (lyricsMode === 'depth' || lyricsMode === 'airplane')) ? 'opacity-100' : 'opacity-0'
        }`}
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

      {/* Top Header: Windowed Mode */}
      {!isImmersive && (
        <>
          {/* Dedicated Electron Window Drag Strip (top 32px) */}
          <div
            className="absolute top-0 left-0 right-0 h-8 z-10"
            style={{ WebkitAppRegion: 'drag' } as any}
          />
          <div className="relative flex w-full items-center justify-between px-8 pt-10 pb-2 z-20 transition-all duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)]">
            <button
              type="button"
              onClick={closeFullPlayer}
              className="flex items-center gap-1.5 rounded-full bg-transparent px-3.5 py-1.5 text-xs font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-all btn-press"
              style={{ WebkitAppRegion: 'no-drag' } as any}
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

            {/* Master Unified Glass Island for Windowed Player */}
            <div
              className="flex items-center gap-1.5 p-1 rounded-full bg-transparent transition-all duration-300"
              style={{ WebkitAppRegion: 'no-drag' } as any}
            >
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
        </>
      )}

      {/* Top Header: Immersive Fullscreen Mode */}
      {isImmersive && (
        <div
          className={`absolute top-5 sm:top-7 left-6 sm:left-8 right-6 sm:right-8 z-50 transition-all duration-500 ${
            !showControls ? 'opacity-0 -translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0 pointer-events-none'
          }`}
        >
          <FullPlayerHeader
            showLyrics={showLyrics}
            lyricsMode={lyricsMode}
            setLyricsMode={setLyricsMode}
            toggleLyrics={toggleLyrics}
            toggleFullscreen={toggleFullscreen}
            lyricsArrangement={lyricsArrangement}
            handleArrangementChange={handleArrangementChange}
            lyricsTextColor={lyricsTextColor}
            handleTextColorChange={handleTextColorChange}
            lyricsOffset={lyricsOffset}
            handleLyricsOffsetChange={handleLyricsOffsetChange}
            experienceVisualMode={experienceVisualMode}
            handleVisualModeChange={handleVisualModeChange}
            depthGlassEnabled={depthGlassEnabled}
            handleDepthGlassChange={handleDepthGlassChange}
            primaryColor={songPalette.primary}
          />
        </div>
      )}

      {/* Main Content Body */}
      <div className={`relative flex min-h-0 flex-1 flex-col lg:flex-row items-center justify-center w-full z-10 transition-[gap] duration-1000 ease-[cubic-bezier(0.2,0.8,0.2,1)] gap-6 ${
        isImmersive
          ? 'overflow-hidden max-w-none px-0 py-0'
          : `overflow-y-auto overflow-x-hidden px-4 sm:px-8 py-2 sm:py-4 max-w-7xl mx-auto ${showLyrics ? 'lg:gap-24' : 'lg:gap-0'}`
      }`}>
        
        {/* Left Side: Lyrics Canvas */}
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
            isImmersive && (lyricsMode === 'experience' || lyricsMode === 'aura' || lyricsMode === 'depth' || lyricsMode === 'airplane') ? (
              <ExperienceLyrics
                syncedLines={syncedLines}
                seek={seek}
                isImmersive={isImmersive}
                songColor={songPalette.primary}
                songSecondaryColor={songPalette.secondary}
                lyricsOffset={lyricsOffset}
                arrangement={
                  lyricsMode === 'aura'
                    ? 'center'
                    : lyricsMode === 'depth'
                      ? 'depth'
                      : lyricsMode === 'airplane'
                        ? 'airplane'
                        : lyricsArrangement
                }
                textColor={lyricsTextColor}
                trackTitle={track.title}
                trackArtist={track.channel}
                trackThumbnail={track.thumbnail_url}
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
                {/* Immersive Mode: Song Info on Left */}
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

      {/* Top-Left Bold Liquid Glass Refracting Clock (Depth & Airplane Modes, no date) */}
      {isImmersive && showLyrics && (lyricsMode === 'depth' || lyricsMode === 'airplane') && (
        <div
          className={`fixed z-40 pointer-events-none select-none transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            showControls
              ? 'top-20 left-10 opacity-95'
              : 'top-10 left-12 opacity-100'
          }`}
        >
          {/* SVG displacement filter so the digits genuinely refract background light */}
          <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
            <defs>
              <filter id="clock-liquid-refract" x="-15%" y="-15%" width="130%" height="130%">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.016 0.024"
                  numOctaves="2"
                  seed="7"
                  result="noise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale="14"
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>
            </defs>
          </svg>

          <div className="relative inline-flex items-baseline gap-1 text-6xl sm:text-7xl lg:text-[84px] font-bold tracking-[-0.04em] tabular-nums leading-none">
            {/* Layer 1: Refracted & magnified background artwork inside the digits */}
            <div
              className="inline-flex items-baseline gap-1 bg-clip-text text-transparent"
              style={{
                backgroundImage: `url(${getProxyImageUrl(track.thumbnail_url)})`,
                backgroundSize: '125% 125%',
                backgroundPosition: '18% 22%',
                backgroundAttachment: 'fixed',
                filter: 'url(#clock-liquid-refract) saturate(1.55) brightness(1.35) contrast(1.15)',
                WebkitBackgroundClip: 'text',
              }}
              aria-hidden="true"
            >
              <span>{clockHours}</span>
              <span className="-translate-y-1 opacity-70">:</span>
              <span>{clockMinutes}</span>
            </div>

            {/* Layer 2: Specular glass sheen, chromatic rim & inner highlight */}
            <div
              className="absolute inset-0 inline-flex items-baseline gap-1 bg-gradient-to-b from-white/85 via-white/20 to-white/55 bg-clip-text text-transparent mix-blend-screen"
              style={{
                WebkitTextStroke: '1px rgba(255, 255, 255, 0.34)',
                filter: `drop-shadow(0 6px 24px rgba(0,0,0,0.45)) drop-shadow(0 0 16px ${songPalette.primary}55)`,
              }}
            >
              <span>{clockHours}</span>
              <span className="-translate-y-1 opacity-75">:</span>
              <span>{clockMinutes}</span>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  )
}
