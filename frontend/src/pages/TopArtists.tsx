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
    <div className="h-full overflow-y-auto bg-black relative">
      <div className="sticky top-0 z-10 bg-black/85 backdrop-blur-xl border-b border-white/[0.08] px-4 md:px-8 pt-10 pb-5 flex items-start gap-3">
        <button
          onClick={() => navigate(-1)}
          className="mt-1 p-2 rounded-lg bg-transparent border border-transparent text-white/55 hover:text-white hover:bg-white/[0.08] hover:border-white/15 transition-all"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <div className="w-8 h-[3px] bg-accent rounded-full mb-3" />
          <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">Your Top Artists</h1>
          <p className="text-xs md:text-sm font-medium text-white/45 mt-1">{artists.length} artists based on your listening history</p>
        </div>
      </div>

      <div className="p-6 md:px-8 pb-28 max-w-7xl mx-auto">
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
