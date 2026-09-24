import { useState, useEffect } from 'react'
import { Play } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getArtistThumbnail } from '@/api/history'
import { getProxyImageUrl } from '@/utils/image'

interface ArtistCardProps {
  artist: {
    artist: string
    play_count: number
    thumbnail_url: string
  }
  index?: number
  showRank?: boolean
}

export function ArtistCard({ artist, index, showRank = false }: ArtistCardProps) {
  const navigate = useNavigate()
  const [dpUrl, setDpUrl] = useState<string>(artist.thumbnail_url)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    let isMounted = true
    getArtistThumbnail(artist.artist).then(url => {
      if (isMounted && url) {
        setDpUrl(url)
      }
    })
    return () => { isMounted = false }
  }, [artist.artist])

  return (
    <button
      className="group flex flex-col items-center justify-start text-center w-full btn-press focus:outline-none flex-shrink-0 h-full"
      onClick={() => navigate(`/search?q=${encodeURIComponent(artist.artist)}`)}
    >
      <div className="relative mb-3 w-full max-w-[140px] aspect-square rounded-full">
        <div className="absolute inset-0 rounded-full border border-white/5 overflow-hidden shadow-lg group-hover:shadow-2xl group-hover:shadow-accent/20 transition-all duration-300 bg-white/5">
          <img
            src={getProxyImageUrl(dpUrl)}
            alt={artist.artist}
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            className={`w-full h-full object-cover transform group-hover:scale-105 transition-all duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          />
          <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors" />
        </div>
        
        {showRank && index !== undefined && (
          <div className="absolute -top-1 -left-1 w-8 h-8 rounded-full bg-black/80 backdrop-blur-md border border-white/10 flex items-center justify-center text-xs font-black text-white shadow-lg z-10">
            #{index + 1}
          </div>
        )}
        
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <div className="w-12 h-12 rounded-full bg-accent text-white flex items-center justify-center shadow-lg shadow-accent/30 translate-y-4 group-hover:translate-y-0 transition-all duration-300">
            <Play className="w-5 h-5 ml-1 fill-current" />
          </div>
        </div>
      </div>
      
      <h3 className="text-sm font-bold text-white group-hover:text-accent transition-colors line-clamp-1 w-full px-2">
        {artist.artist}
      </h3>
      {artist.play_count !== undefined && (
        <p className="text-xs text-white/50 mt-1">
          {artist.play_count} play{artist.play_count === 1 ? '' : 's'}
        </p>
      )}
    </button>
  )
}
