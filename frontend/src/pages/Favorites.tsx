import { Heart, Play } from 'lucide-react'
import { SongCard } from '@/components/SongCard'
import { EmptyState } from '@/components/EmptyState'
import { useLibraryStore } from '@/stores/libraryStore'
import { usePlayerStore } from '@/stores/playerStore'

export function Favorites() {
  const favorites = useLibraryStore((s) => s.favorites)
  const playTrack = usePlayerStore((s) => s.playTrack)

  const handlePlayAll = () => {
    if (favorites.length === 0) return
    playTrack(favorites[0])
  }

  return (
    <div className="flex h-full flex-col bg-bg-base">
      <div className="flex flex-none items-center justify-between border-b border-glass-border bg-black/40 backdrop-blur-md px-8 py-5">
        <div>
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 fill-current text-accent" />
            <h2 className="text-xl font-extrabold text-text-primary">Liked Songs</h2>
          </div>
          <p className="mt-1 text-xs text-text-tertiary">{favorites.length} saved tracks</p>
        </div>
        {favorites.length > 0 && (
          <button
            onClick={handlePlayAll}
            className="flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-extrabold text-accent-ink shadow-accent-glow hover:scale-105 transition-all btn-press"
          >
            <Play className="h-4 w-4 fill-current" />
            Play All
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-6 max-w-7xl mx-auto w-full">
        {favorites.length === 0 ? (
          <EmptyState title="No liked songs yet" description="Click the heart icon on any track to add it to your favorites." />
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((track, index) => <SongCard key={track.video_id} result={track} index={index} />)}
          </div>
        )}
      </div>
    </div>
  )
}

