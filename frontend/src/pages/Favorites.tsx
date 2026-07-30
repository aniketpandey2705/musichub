import { SongCard } from '@/components/SongCard'
import { EmptyState } from '@/components/EmptyState'
import { useLibraryStore } from '@/stores/libraryStore'

export function Favorites() {
  const favorites = useLibraryStore((s) => s.favorites)

  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b-4 border-nb-black px-6 py-4">
        <h2 className="text-xl font-extrabold text-nb-black">Favorites</h2>
        <p className="mt-0.5 text-sm font-bold text-nb-black">Liked tracks</p>
      </div>
      <div className="flex-1 overflow-y-auto">
        {favorites.length === 0 ? (
          <EmptyState title="No favorites yet" description="Like tracks from search results to collect them here." />
        ) : (
          <div className="divide-y-3 divide-nb-black">
            {favorites.map((track, index) => <SongCard key={track.video_id} result={track} index={index} />)}
          </div>
        )}
      </div>
    </div>
  )
}
