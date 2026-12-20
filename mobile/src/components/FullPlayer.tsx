import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Mic2,
  ListMusic,
  Heart,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { playerApi } from '../api/player'
import { favoritesApi } from '../api/favorites'
import { formatDuration, getHighResImageUrl } from '../utils/format'

interface LyricLine {
  time: number
  text: string
}

function parseLrc(raw: string | null | undefined): LyricLine[] {
  if (!raw) return []
  const lines: LyricLine[] = []
  const tagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g
  for (const row of raw.split('\n')) {
    const trimmed = row.trim()
    if (!trimmed) continue
    tagRegex.lastIndex = 0
    const matches = Array.from(trimmed.matchAll(tagRegex))
    if (!matches.length) continue
    const text = trimmed.replace(tagRegex, '').replace(/<\d{1,2}:\d{2}(?:[.:]\d{1,3})?>/g, '').trim()
    if (!text) continue
    for (const m of matches) {
      const min = parseInt(m[1], 10)
      const sec = parseInt(m[2], 10)
      const ms = m[3] ? parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) / 1000 : 0
      lines.push({ time: min * 60 + sec + ms, text })
    }
  }
  return lines.sort((a, b) => a.time - b.time)
}

export function FullPlayer() {
  const {
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    isFullPlayerOpen,
    playbackStatus,
    togglePlayPause,
    retryCurrentTrack,
    playNext,
    playPrev,
    seek,
    toggleShuffle,
    cycleRepeat,
    jumpToIndex,
    removeFromQueue,
    closeFullPlayer,
  } = usePlayerStore()

  const track = currentIndex >= 0 ? queue[currentIndex] : null
  const [view, setView] = useState<'player' | 'lyrics' | 'queue'>('player')
  const [lyricsOffset, setLyricsOffset] = useState(0)
  const lyricsListRef = useRef<HTMLDivElement>(null)
  const qc = useQueryClient()
  const pushToast = useToastStore((s) => s.pushToast)

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: isFullPlayerOpen,
  })
  const isLiked = track ? favorites.some((f) => f.video_id === track.video_id) : false

  const { data: lyricsRes, isLoading: loadingLyrics } = useQuery({
    queryKey: ['lyrics', track?.video_id],
    queryFn: () =>
      track ? playerApi.getLyrics(track.video_id, track.title, track.channel) : Promise.resolve({ lyrics: null }),
    enabled: isFullPlayerOpen && !!track && view === 'lyrics',
    staleTime: 1000 * 60 * 30,
  })

  const syncedLines = useMemo(() => parseLrc(lyricsRes?.lyrics), [lyricsRes?.lyrics])
  const activeLineIdx = useMemo(() => {
    if (!syncedLines.length) return -1
    const eff = currentTime - lyricsOffset
    let idx = 0
    for (let i = 0; i < syncedLines.length; i++) {
      if (eff >= syncedLines[i].time) idx = i
      else break
    }
    return idx
  }, [syncedLines, currentTime, lyricsOffset])

  useEffect(() => {
    if (view !== 'lyrics' || activeLineIdx < 0 || !lyricsListRef.current) return
    const el = lyricsListRef.current.children[activeLineIdx] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [activeLineIdx, view])

  if (!isFullPlayerOpen || !track) return null

  const img = getHighResImageUrl(track.thumbnail_url)
  const isBuffering = playbackStatus === 'loading' || playbackStatus === 'buffering'
  const isError = playbackStatus === 'error'
  const primary = track.palette?.primary || '#FF2D55'
  const secondary = track.palette?.secondary || '#7C3AED'

  const toggleLike = async () => {
    try {
      if (isLiked) {
        await favoritesApi.remove(track.video_id)
        pushToast('info', 'Removed from Liked Songs')
      } else {
        await favoritesApi.add(track)
        pushToast('success', 'Added to Liked Songs')
      }
      qc.invalidateQueries({ queryKey: ['favorites'] })
    } catch {
      pushToast('error', 'Failed to update Liked Songs')
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden">
      {/* Blurred artwork + dominant color ambient backdrop */}
      {img && (
        <img
          src={img}
          alt=""
          className="absolute inset-0 w-full h-full object-cover scale-110 blur-3xl opacity-40 pointer-events-none"
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 30% 20%, ${primary}44 0%, ${secondary}22 45%, rgba(0,0,0,0.92) 90%)`,
        }}
      />

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-4 pb-2">
        <button
          type="button"
          onClick={closeFullPlayer}
          className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white active:scale-95"
          aria-label="Minimize player"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-1 rounded-full bg-white/[0.08] p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setView('player')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
              view === 'player' ? 'bg-white text-black' : 'text-white/65'
            }`}
          >
            Player
          </button>
          <button
            type="button"
            onClick={() => setView('lyrics')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors flex items-center gap-1 ${
              view === 'lyrics' ? 'bg-white text-black' : 'text-white/65'
            }`}
          >
            <Mic2 className="h-3 w-3" />
            Lyrics
          </button>
          <button
            type="button"
            onClick={() => setView('queue')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors flex items-center gap-1 ${
              view === 'queue' ? 'bg-white text-black' : 'text-white/65'
            }`}
          >
            <ListMusic className="h-3 w-3" />
            Queue
          </button>
        </div>

        <button
          type="button"
          onClick={toggleLike}
          className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center active:scale-95"
          aria-label="Toggle favorite"
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'text-accent fill-current' : 'text-white'}`} />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col px-6 pb-8 pt-2">
        {view === 'player' && (
          <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto">
            <div className="flex-1 flex items-center justify-center py-4">
              <div className="w-full max-w-[300px] aspect-square rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-white/5">
                <img src={img} alt={track.title} className="w-full h-full object-cover" />
              </div>
            </div>

            <div className="space-y-5">
              <div className="min-w-0">
                <h2 className="text-xl font-black text-white truncate">{track.title}</h2>
                <p className={`text-sm font-medium truncate mt-0.5 ${isError ? 'text-red-400' : 'text-white/60'}`}>
                  {isError
                    ? 'Stream failed · Tap retry'
                    : isBuffering
                      ? 'Loading stream...'
                      : track.channel}
                </p>
              </div>

              {/* Scrubber */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, duration)}
                  value={Math.min(currentTime, Math.max(1, duration))}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full accent-[#FF2D55] h-1.5 bg-white/20 rounded-full cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-white/50">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(duration)}</span>
                </div>
              </div>

              {/* Transport */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={`p-2 ${shuffle ? 'text-accent' : 'text-white/55'}`}
                  aria-label="Shuffle"
                >
                  <Shuffle className="h-5 w-5" />
                </button>

                <button type="button" onClick={playPrev} className="p-2 text-white active:scale-90" aria-label="Previous">
                  <SkipBack className="h-7 w-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={isError ? retryCurrentTrack : togglePlayPause}
                  className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-xl active:scale-95 transition-transform"
                  aria-label={isError ? 'Retry' : isPlaying ? 'Pause' : 'Play'}
                >
                  {isBuffering ? (
                    <Loader2 className="h-7 w-7 animate-spin" />
                  ) : isError ? (
                    <RotateCw className="h-7 w-7" />
                  ) : isPlaying ? (
                    <Pause className="h-7 w-7 fill-current" />
                  ) : (
                    <Play className="h-7 w-7 ml-1 fill-current" />
                  )}
                </button>

                <button type="button" onClick={playNext} className="p-2 text-white active:scale-90" aria-label="Next">
                  <SkipForward className="h-7 w-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={`p-2 ${repeat !== 'none' ? 'text-accent' : 'text-white/55'}`}
                  aria-label="Repeat"
                >
                  {repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>
        )}

        {view === 'lyrics' && (
          <div className="flex-1 flex flex-col min-h-0 max-w-md w-full mx-auto">
            <div className="flex items-center justify-between py-2">
              <span className="text-xs font-bold text-white/55 truncate">{track.title}</span>
              <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-mono">
                <button type="button" onClick={() => setLyricsOffset((o) => Number((o - 0.2).toFixed(1)))}>
                  −
                </button>
                <span className="min-w-[40px] text-center">{lyricsOffset >= 0 ? `+${lyricsOffset}s` : `${lyricsOffset}s`}</span>
                <button type="button" onClick={() => setLyricsOffset((o) => Number((o + 0.2).toFixed(1)))}>
                  +
                </button>
              </div>
            </div>

            {loadingLyrics ? (
              <div className="flex-1 flex items-center justify-center text-white/50 text-sm">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading lyrics...
              </div>
            ) : syncedLines.length > 0 ? (
              <div
                ref={lyricsListRef}
                className="flex-1 overflow-y-auto py-16 space-y-5 no-scrollbar"
                style={{
                  maskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
                  WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)',
                }}
              >
                {syncedLines.map((line, i) => {
                  const active = i === activeLineIdx
                  return (
                    <button
                      key={`${line.time}-${i}`}
                      type="button"
                      onClick={() => seek(line.time + lyricsOffset)}
                      className={`block w-full text-left transition-all duration-300 ${
                        active ? 'text-2xl font-black text-white scale-[1.02]' : 'text-lg font-bold text-white/30'
                      }`}
                    >
                      {line.text}
                    </button>
                  )
                })}
              </div>
            ) : lyricsRes?.lyrics ? (
              <div className="flex-1 overflow-y-auto py-6 text-base font-semibold text-white/75 whitespace-pre-line">
                {lyricsRes.lyrics}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-white/45 text-sm">
                No lyrics available for this track.
              </div>
            )}
          </div>
        )}

        {view === 'queue' && (
          <div className="flex-1 overflow-y-auto max-w-md w-full mx-auto space-y-1.5 pt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-white/45 pb-2">
              Up Next ({queue.length})
            </p>
            {queue.map((item, idx) => (
              <div
                key={item.tempId}
                onClick={() => jumpToIndex(idx, true)}
                className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer ${
                  idx === currentIndex ? 'bg-accent/15' : 'hover:bg-white/[0.05]'
                }`}
              >
                <img src={getHighResImageUrl(item.thumbnail_url)} alt="" className="w-10 h-10 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold truncate ${idx === currentIndex ? 'text-accent' : 'text-white'}`}>
                    {item.title}
                  </p>
                  <p className="text-[11px] text-white/45 truncate">{item.channel}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeFromQueue(idx)
                  }}
                  className="p-1.5 text-white/40 hover:text-white"
                  aria-label="Remove from queue"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
