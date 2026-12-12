import { useQuery } from '@tanstack/react-query'
import { Star, Loader2, Play, Shuffle } from 'lucide-react'
import { getTopListening } from '@/api/history'
import { SongCard } from '@/components/SongCard'
import { usePlayerStore } from '@/stores/playerStore'

export function MadeForYou() {
  const { playContext, toggleShuffle, shuffle } = usePlayerStore()

  // Fetch top 50 songs for the "Made for You" auto-playlist
  const { data: songs = [], isLoading, error } = useQuery({
    queryKey: ['made-for-you'],
    queryFn: () => getTopListening(50),
  })

  const handlePlayAll = () => {
    if (songs.length === 0) return
    if (shuffle) toggleShuffle()
    playContext('playlist', 'made_for_you', songs.map((s: any) => ({ ...s, duration: Number(s.duration) || 0 })))
  }

  const handleShuffleAll = () => {
    if (songs.length === 0) return
    if (!shuffle) toggleShuffle()
    playContext('playlist', 'made_for_you', songs.map((s: any) => ({ ...s, duration: Number(s.duration) || 0 })))
  }

  return (
    <div className="h-full flex flex-col bg-black">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex-none px-4 md:px-8 pt-10 pb-5 border-b border-white/[0.08]">
        <div className="w-8 h-[3px] bg-accent rounded-full mb-3" />
        <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">Made for You</h1>
        <p className="text-xs md:text-sm font-medium text-white/45 mt-1">
          A personalized collection of your top 50 most played tracks.
        </p>
        
        <div className="flex items-center gap-3 mt-5">
          <button 
            onClick={handlePlayAll} 
            disabled={songs.length === 0} 
            className="flex h-9 items-center gap-2 rounded-full bg-accent px-5 text-xs font-bold text-accent-ink shadow-accent-glow hover:scale-105 transition-all btn-press disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            Play
          </button>
          <button 
            onClick={handleShuffleAll} 
            disabled={songs.length === 0} 
            className="flex h-9 items-center gap-2 rounded-full bg-transparent border border-transparent px-4 text-xs font-semibold text-white/65 hover:text-white hover:bg-white/[0.08] hover:border-white/15 transition-all btn-press disabled:opacity-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      {/* ── Content ─────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 pt-4 pb-28">
        {isLoading && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="skeleton flex-shrink-0" style={{ width: 48, height: 48, borderRadius: 10 }} />
                <div className="flex-1 space-y-2">
                  <div className="skeleton" style={{ height: 13 }} />
                  <div className="skeleton" style={{ height: 11, width: '55%' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && !isLoading && (
          <div className="flex flex-col items-center py-20 px-6 text-center">
            <Star className="h-10 w-10 text-text-tertiary mb-3" />
            <p className="text-sm font-semibold text-text-secondary">Failed to load playlist</p>
            <p className="text-xs text-text-tertiary mt-1">{(error as Error).message}</p>
          </div>
        )}

        {!isLoading && !error && songs.length === 0 && (
          <div className="flex flex-col items-center py-24 px-6 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <Star className="h-8 w-8 text-text-tertiary" />
            </div>
            <h3 className="text-base font-bold text-text-primary mb-2">Not enough data</h3>
            <p className="text-sm text-text-secondary">Play some tracks to build your Made for You playlist.</p>
          </div>
        )}

        {!isLoading && !error && songs.length > 0 && (
          <div className="flex flex-col gap-1 max-w-5xl">
            {songs.map((track: any, index: number) => (
              <SongCard key={track.id} result={{ ...track, url: '' } as any} index={index} variant="row" />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
