import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Users2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getTopArtists } from '@/api/history'
import { ArtistCard } from '@/components/ArtistCard'

export function TopArtists() {
  const navigate = useNavigate()
  const { data: artists = [], isLoading } = useQuery({
    queryKey: ['topArtists', 50],
    queryFn: () => getTopArtists(50),
    staleTime: 30_000,
  })

  return (
    <div className="h-full overflow-y-auto bg-bg-base relative">
      <div className="sticky top-0 z-10 bg-black/80 backdrop-blur-xl border-b border-white/5 px-6 py-4 flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">Your Top Artists</h1>
          <p className="text-xs text-white/50">{artists.length} artists based on your listening history</p>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center">
                <div className="w-32 h-32 rounded-full bg-white/5 animate-pulse mb-3" />
                <div className="h-4 w-24 bg-white/5 animate-pulse rounded mb-1" />
                <div className="h-3 w-16 bg-white/5 animate-pulse rounded" />
              </div>
            ))}
          </div>
        ) : artists.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-16 w-16 rounded-full bg-white/5 flex items-center justify-center mb-4 text-white/20">
              <Users2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">No top artists yet</h3>
            <p className="text-sm text-white/50 max-w-sm">
              Keep listening to your favorite songs and the artists you play most will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {artists.map((artist: any, index: number) => (
              <ArtistCard key={artist.artist} artist={artist} index={index} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
