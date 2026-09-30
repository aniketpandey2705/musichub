import { Heart, Play, ChevronLeft } from 'lucide-react'
import { SongCard } from '@/components/SongCard'
import { EmptyState } from '@/components/EmptyState'
import { useLibraryStore } from '@/stores/libraryStore'
import { useQuery } from '@tanstack/react-query'
import { favoritesApi } from '@/api/favorites'
import { usePlayerStore } from '@/stores/playerStore'
import { useNavigate } from 'react-router-dom'

export function Favorites() {
  const navigate = useNavigate()
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })
  const playContext = usePlayerStore((s) => s.playContext)

  const handlePlayAll = () => {
    if (favorites.length === 0) return
    playContext('liked', null, favorites)
  }

  return (
    <div className="h-full flex flex-col bg-bg-base">

      {/* ── Header — matches mobile FavoritesScreen / dark screen header ── */}
      <div className="flex-none flex items-center gap-3 px-4 pt-12 pb-4">
        {/* Back button */}
        <button
          className="circle-btn btn-press"
          onClick={() => navigate('/library')}
          aria-label="Back"
        >
          <ChevronLeft className="h-5 w-5 text-text-primary" />
        </button>

        <div className="flex-1 flex items-center gap-2 justify-center">
          <Heart className="h-5 w-5 fill-current text-accent" />
          <h1 className="text-xl font-bold text-text-primary">Liked Songs</h1>
        </div>

        {/* Play all button */}
        {favorites.length > 0 && (
          <button
            onClick={handlePlayAll}
            className="flex items-center gap-1.5 rounded-pill px-4 py-2 text-xs font-bold btn-press"
            style={{ background: '#FF2D55', color: '#FFFFFF', boxShadow: '0 0 12px rgba(255,45,85,0.35)' }}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Play All
          </button>
        )}
      </div>

      {/* Track count */}
      {favorites.length > 0 && (
        <p className="flex-none px-6 pb-3 text-xs font-medium text-text-tertiary">
          {favorites.length} saved {favorites.length === 1 ? 'track' : 'tracks'}
        </p>
      )}

      {/* ── Song list ────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {favorites.length === 0 ? (
          <div className="flex flex-col items-center py-24 px-6 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl mb-4"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <Heart className="h-8 w-8 text-text-tertiary" />
            </div>
            <h3 className="text-base font-bold text-text-primary mb-2">No liked songs yet</h3>
            <p className="text-sm text-text-secondary">Click the heart icon on any track to add it to your favorites.</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {favorites.map((track, index) => (
              <SongCard key={track.video_id} result={track} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
