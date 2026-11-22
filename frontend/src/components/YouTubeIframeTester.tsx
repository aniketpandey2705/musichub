import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Info,
  Radio,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react'
import {
  YouTubeIframePlayer,
  parseYouTubeVideoId,
  PlayerStateString,
} from '@/utils/youtubeIframePlayer'
import { formatDuration } from '@/utils/format'
import { usePlayerStore } from '@/stores/playerStore'

const SAMPLE_PRESETS = [
  { label: 'Standard URL (watch?v=)', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' }, // lofi hip hop
  { label: 'Short URL (youtu.be)', url: 'https://youtu.be/kJQP7kiw5Fk' }, // Despacito
  { label: 'Bare 11-char ID', url: 'dQw4w9WgXcQ' }, // Rick Astley
  { label: 'YouTube Shorts', url: 'https://www.youtube.com/shorts/50w9Z8sXqA8' },
]

export function YouTubeIframeTester() {
  const [inputUrl, setInputUrl] = useState('https://www.youtube.com/watch?v=jfKfPfyJRdk')
  const [parsedId, setParsedId] = useState<string | null>('jfKfPfyJRdk')
  const [validationError, setValidationError] = useState<string | null>(null)

  const [playerState, setPlayerState] = useState<PlayerStateString>('unstarted')
  const [trackTitle, setTrackTitle] = useState<string>('')
  const [currentTime, setCurrentTime] = useState<number>(0)
  const [duration, setDuration] = useState<number>(0)
  const [speed, setSpeed] = useState<number>(1)
  const [isMuted, setIsMuted] = useState<boolean>(false)
  const [volume, setVolume] = useState<number>(80)
  const [errorCode, setErrorCode] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSeeking, setIsSeeking] = useState<boolean>(false)
  const [seekValue, setSeekValue] = useState<number>(0)
  const [autoFallback, setAutoFallback] = useState<boolean>(true)
  const [fallbackTriggered, setFallbackTriggered] = useState<boolean>(false)

  const playerRef = useRef<YouTubeIframePlayer | null>(null)
  const { playTrack } = usePlayerStore()

  // Initialize player once
  useEffect(() => {
    const player = new YouTubeIframePlayer({
      onReady: () => {
        setPlayerState('cued')
      },
      onTitle: (title) => {
        setTrackTitle(title)
      },
      onTime: (curr, dur) => {
        if (!isSeeking) {
          setCurrentTime(curr)
        }
        if (dur > 0) {
          setDuration(dur)
        }
      },
      onStateChange: (state) => {
        setPlayerState(state)
      },
      onError: (code, message) => {
        setErrorCode(code)
        setErrorMessage(message)
        setPlayerState('ended')
        if ((code === 101 || code === 150) && autoFallback && parsedId) {
          setFallbackTriggered(true)
          playTrack({
            video_id: parsedId,
            title: trackTitle || `YouTube Track [${parsedId}]`,
            channel: 'YouTube',
            thumbnail_url: `https://i.ytimg.com/vi/${parsedId}/hqdefault.jpg`,
            duration: duration || 0,
          })
        }
      },
    })

    playerRef.current = player

    return () => {
      player.destroy()
      playerRef.current = null
    }
  }, [])

  const handleInputChange = (val: string) => {
    setInputUrl(val)
    const { videoId, error } = parseYouTubeVideoId(val)
    if (videoId) {
      setParsedId(videoId)
      setValidationError(null)
    } else {
      setParsedId(null)
      setValidationError(error || 'Invalid link')
    }
  }

  const handleLoadAndPlay = async (autoPlay: boolean = true) => {
    setErrorCode(null)
    setErrorMessage(null)

    const { videoId, error } = parseYouTubeVideoId(inputUrl)
    if (!videoId) {
      setValidationError(error || 'Invalid YouTube ID')
      return
    }

    setValidationError(null)
    setParsedId(videoId)

    if (playerRef.current) {
      playerRef.current.setVolume(volume)
      const res = await playerRef.current.load(videoId, autoPlay)
      if (!res.success && res.error) {
        setErrorMessage(res.error)
      }
    }
  }

  const handlePlayPause = () => {
    if (!playerRef.current) return
    if (playerState === 'playing') {
      playerRef.current.pause()
    } else {
      if (playerState === 'unstarted' && parsedId) {
        handleLoadAndPlay(true)
      } else {
        playerRef.current.play()
      }
    }
  }

  const handleSkip = (delta: number) => {
    if (playerRef.current) {
      playerRef.current.skip(delta)
    }
  }

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    setIsSeeking(true)
    setSeekValue(val)
    setCurrentTime(val)
  }

  const handleSeekCommit = () => {
    if (playerRef.current) {
      playerRef.current.seek(seekValue)
    }
    setIsSeeking(false)
  }

  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed)
    if (playerRef.current) {
      playerRef.current.setSpeed(newSpeed)
    }
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseInt(e.target.value, 10)
    setVolume(v)
    if (playerRef.current) {
      playerRef.current.setVolume(v)
      if (v === 0) setIsMuted(true)
      else setIsMuted(false)
    }
  }

  const handleToggleMute = () => {
    if (!playerRef.current) return
    if (isMuted) {
      playerRef.current.unMute()
      setIsMuted(false)
    } else {
      playerRef.current.mute()
      setIsMuted(true)
    }
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="w-full max-w-3xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              YouTube IFrame Player (Hidden 1px Embed Lab)
            </h2>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Testing client-side audio playback directly from YouTube's edge CDN via hidden 1px IFrame with custom controls.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/5 text-white/70 border border-white/10">
          State: {playerState}
        </span>
      </div>

      {/* Preset Pills */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/70 block">Quick Test Presets:</label>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              onClick={() => {
                handleInputChange(preset.url)
              }}
              className="text-xs px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Input Field */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-white/80 block">
          Enter YouTube Video URL or 11-char ID:
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={inputUrl}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="e.g. https://www.youtube.com/watch?v=... or youtu.be/..."
            className="flex-1 bg-black/40 border border-white/15 focus:border-red-500/50 rounded-lg px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none transition-colors"
          />
          <button
            onClick={() => handleLoadAndPlay(true)}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-lg shadow-red-600/30"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Load & Play
          </button>
        </div>

        {/* Validation message */}
        {validationError && (
          <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-lg">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {parsedId && !validationError && (
          <p className="text-[11px] text-green-400/80 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Parsed Video ID: <code className="bg-black/30 px-1.5 py-0.5 rounded text-white font-mono">{parsedId}</code>
          </p>
        )}
      </div>

      {/* Error Banner & Fallback Controls */}
      {errorMessage && (
        <div className="bg-red-950/40 border border-red-500/30 p-4 rounded-xl space-y-3 text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <h4 className="text-sm font-bold text-white">
              Playback Error {errorCode ? `(Code ${errorCode})` : ''}
            </h4>
          </div>
          <p className="text-xs text-red-200/90 leading-relaxed">{errorMessage}</p>

          {(errorCode === 101 || errorCode === 150) && (
            <div className="space-y-3 pt-1">
              <div className="text-xs bg-red-500/10 p-3 rounded-lg border border-red-500/20 text-red-100 flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                <div className="space-y-1">
                  <p>
                    <strong>Why Code 150 happened:</strong> The artist or record label disabled embedding in external web players.
                    YouTube strictly blocks external IFrames for this video.
                  </p>
                  <p className="text-white/70">
                    Your backend's <strong>yt-dlp stream proxy</strong> extracts the direct audio stream, completely bypassing this embed restriction!
                  </p>
                </div>
              </div>

              {/* One-Click Fallback Button */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => {
                    if (parsedId) {
                      setFallbackTriggered(true)
                      playTrack({
                        video_id: parsedId,
                        title: trackTitle || `YouTube Track [${parsedId}]`,
                        channel: 'YouTube',
                        thumbnail_url: `https://i.ytimg.com/vi/${parsedId}/hqdefault.jpg`,
                        duration: duration || 0,
                      })
                    }
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-2 shadow-lg shadow-red-600/25 active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5 fill-current" />
                  Play with yt-dlp Stream Proxy (Bypass Error 150)
                </button>

                <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoFallback}
                    onChange={(e) => setAutoFallback(e.target.checked)}
                    className="rounded bg-black/40 border-white/20 text-red-600 focus:ring-0"
                  />
                  <span>Auto-fallback to yt-dlp on Error 150/101</span>
                </label>
              </div>

              {fallbackTriggered && (
                <div className="flex items-center gap-2 text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-3 py-2 rounded-lg">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Fallback stream dispatched! The song is now playing via your backend yt-dlp stream in the main dock player.</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Audio-Style Control Deck */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 backdrop-blur-xl shadow-xl space-y-6">
        {/* Track Title */}
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest block mb-0.5">
              Now Playing (via 1px IFrame)
            </span>
            <h3 className="text-base font-bold text-white truncate">
              {trackTitle || (parsedId ? `YouTube Track [${parsedId}]` : 'No track loaded')}
            </h3>
          </div>
          {parsedId && (
            <a
              href={`https://www.youtube.com/watch?v=${parsedId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/40 hover:text-white transition-colors p-2"
              title="Open video on YouTube"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>

        {/* Scrubber & Time */}
        <div className="space-y-1.5">
          <div className="relative w-full flex items-center h-4 cursor-pointer group">
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden relative">
              <div
                className="h-full bg-red-500 rounded-full transition-all duration-100"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeekChange}
              onMouseUp={handleSeekCommit}
              onTouchEnd={handleSeekCommit}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <div className="flex justify-between text-xs text-white/50 font-mono">
            <span>{formatDuration(Math.floor(currentTime))}</span>
            <span>{formatDuration(Math.floor(duration))}</span>
          </div>
        </div>

        {/* Central Transport Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          {/* Playback Speed */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-white/40 font-semibold mr-1">Speed:</span>
            {[0.75, 1, 1.25, 1.5, 2].map((s) => (
              <button
                key={s}
                onClick={() => handleSpeedChange(s)}
                className={`text-xs px-2.5 py-1 rounded-md font-mono transition-colors ${
                  speed === s
                    ? 'bg-red-500/20 text-red-400 font-bold border border-red-500/30'
                    : 'text-white/50 hover:text-white bg-white/5 hover:bg-white/10'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          {/* Primary Transport Controls (-10s, Play/Pause, +10s) */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleSkip(-10)}
              className="p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              title="Rewind 10 seconds"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              onClick={handlePlayPause}
              className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-lg shadow-red-600/30 transition-transform active:scale-95"
            >
              {playerState === 'playing' ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => handleSkip(10)}
              className="p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              title="Skip 10 seconds"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          {/* Volume Control */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleMute}
              className="text-white/60 hover:text-white transition-colors"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-red-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="w-20 h-1 bg-white/20 rounded-full accent-red-500 cursor-pointer"
            />
            <span className="text-[11px] font-mono text-white/40 w-7 text-right">
              {isMuted ? '0%' : `${volume}%`}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
