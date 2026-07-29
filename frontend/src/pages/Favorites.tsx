import { SongCard } from '@/components/SongCard'
import { EmptyState } from '@/components/EmptyState'
import { useLibraryStore } from '@/stores/libraryStore'

export function Favorites() {
  const favorites = useLibraryStore((s) => s.favorites)

  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b border-border-subtle px-6 py-4">
        <h2 className="text-base font-semibold">Favorites</h2>
        <p className="mt-0.5 text-xs text-text-tertiary">Liked tracks</p>
      </div>
      <div className="flex-1 overflow-y-auto">
        {favorites.length === 0 ? (
          <EmptyState title="No favorites yet" description="Like tracks from search results to collect them here." />
        ) : (
          <div className="divide-y divide-border-subtle">
            {favorites.map((track, index) => <SongCard key={track.video_id} result={track} index={index} />)}
          </div>
        )}
      </div>
    </div>
  )
}
