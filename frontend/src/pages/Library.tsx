import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Heart, Download, ListMusic, ChevronRight, Play } from 'lucide-react'
import { favoritesApi } from '@/api/favorites'
import { usePlayerStore } from '@/stores/playerStore'
import { useDownloadStore } from '@/stores/downloadStore'
import { getPlaylists } from '@/api/playlists'
import { getTopListening, getTopArtists } from '@/api/history'
import { formatDuration } from '@/utils/format'
import { getProxyImageUrl } from '@/utils/image'
import { ArtistCard } from '@/components/ArtistCard'

type FilterPill = 'all' | 'playlists' | 'artists' | 'liked' | 'downloads'

const PILLS: { key: FilterPill; label: string }[] = [
  { key: 'all',       label: 'All'         },
  { key: 'playlists', label: 'Playlists'   },
  { key: 'artists',   label: 'Artists'     },
  { key: 'liked',     label: 'Liked Songs' },
  { key: 'downloads', label: 'Downloads'   },
]

export function Library() {
  const navigate = useNavigate()
  const [activeFilter, setActiveFilter] = useState<FilterPill>('all')
  const { data: favorites = [] } = useQuery({ queryKey: ['favorites'], queryFn: favoritesApi.getFavorites })
  const playTrack = usePlayerStore(s => s.playTrack)
  const currentTrack = usePlayerStore(s => s.activeTrack)
  const isPlaying = usePlayerStore(s => s.isPlaying)
  const { activeDownloads } = useDownloadStore()
  const { data: playlists = [], isLoading: playlistsLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: getPlaylists,
    staleTime: 30_000,
  })
  
  const { data: topListening = [] } = useQuery({
    queryKey: ['topListening'],
    queryFn: () => getTopListening(20),
    staleTime: 30_000,
  })

  const { data: topArtists = [] } = useQuery({
    queryKey: ['topArtists', 20],
    queryFn: () => getTopArtists(20),
    staleTime: 30_000,
  })

  const activeDownloadsList = Array.from(activeDownloads.values())
  const downloadingCount = activeDownloadsList.filter(
    d => d.status === 'downloading' || d.status === 'pending' || d.status === 'converting'
  ).length

  const showPlaylists = activeFilter === 'all' || activeFilter === 'playlists'
  const showArtists   = activeFilter === 'all' || activeFilter === 'artists'
  const showLiked     = activeFilter === 'all' || activeFilter === 'liked'
  const showDownloads = activeFilter === 'all' || activeFilter === 'downloads'

  return (
    <div className="relative h-full flex flex-col bg-black overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <div className="flex-none flex items-end justify-between px-6 pt-12 pb-6 relative z-10">
        <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-white/50 tracking-tighter drop-shadow-lg">
          My Music
        </h1>
        <button className="flex items-center justify-center w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 transition-all btn-press">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-white">
            <circle cx="5" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="19" cy="12" r="1.5" />
          </svg>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex-none px-6 pb-8 relative z-10">
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 mask-linear-fade">
          {PILLS.map(p => (
            <button
              key={p.key}
              className={`px-6 py-2.5 rounded-full font-bold text-sm tracking-wide transition-all duration-300 whitespace-nowrap border ${
                activeFilter === p.key
                  ? 'bg-accent text-accent-ink border-accent shadow-[0_0_20px_rgba(255,45,85,0.4)] scale-105'
                  : 'bg-white/[0.03] text-white/50 border-white/10 hover:bg-white/[0.08] hover:text-white hover:border-white/20'
              } btn-press`}
              onClick={() => setActiveFilter(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-12 relative z-10">

        {/* Playlists section */}
        {showPlaylists && (
          <Section title="Playlists" onSeeAll={() => navigate('/playlists')}>
            {playlistsLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : playlists.length === 0 && topListening.length === 0 ? (
              <EmptyHint icon={ListMusic}>No playlists yet. Start curating your vibe.</EmptyHint>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
                
                {/* Top Listening Card */}
                {topListening.length > 0 && (
                  <button
                    className="group relative aspect-square rounded-2xl overflow-hidden text-left btn-press flex flex-col justify-end p-4 border border-white/10 hover:border-accent/50 transition-colors shadow-lg bg-[#14141E]"
                    onClick={() => {
                      if (topListening.length === 0) return
                      usePlayerStore.getState().playContext('playlist', null, topListening.map((t: any) => ({
                        video_id: t.video_id,
                        title: t.title,
                        channel: t.channel,
                        thumbnail_url: t.thumbnail_url,
                        duration: t.duration,
                      })))
                    }}
                  >
                    {topListening[0]?.thumbnail_url ? (
                      <img src={getProxyImageUrl(topListening[0].thumbnail_url)} alt="Top Listening" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-70 group-hover:scale-105 transition-all duration-700 ease-out" />
                    ) : (
                      <div className="absolute top-[-20%] right-[-20%] w-[80%] h-[80%] bg-accent/30 rounded-full blur-2xl group-hover:bg-accent/50 transition-all duration-500" />
                    )}
                    
                    <div className="absolute top-4 left-4 w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/10">
                      <ListMusic className="h-5 w-5 lg:h-6 lg:w-6 text-accent drop-shadow-glow" />
                    </div>
                    
                    <div className="absolute top-4 right-4 w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-accent text-accent-ink flex items-center justify-center opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 shadow-[0_0_20px_rgba(255,45,85,0.5)] z-10">
                      <Play className="h-5 w-5 lg:h-6 lg:w-6 ml-1" fill="currentColor" />
                    </div>

                    <div className="relative z-10 bg-black/60 backdrop-blur-xl -mx-4 -mb-4 p-4 lg:p-5 border-t border-white/10">
                      <p className="text-lg lg:text-xl font-black text-white truncate drop-shadow-md">Top Listening</p>
                      <p className="text-xs lg:text-sm font-semibold text-white/60 truncate mt-1">Your top 20 most played</p>
                    </div>
                  </button>
                )}



                {/* User Playlists */}
                {playlists.slice(0, activeFilter === 'all' ? 3 : playlists.length).map(pl => (
                  <button
                    key={pl.id}
                    className="group relative aspect-square rounded-2xl overflow-hidden text-left btn-press flex flex-col justify-end p-4 border border-white/10 hover:border-white/30 transition-colors shadow-lg bg-white/[0.03]"
                    onClick={() => navigate('/playlists')}
                  >
                    {pl.songs && pl.songs.length > 0 && pl.songs[0].thumbnail_url ? (
                      <img src={getProxyImageUrl(pl.songs[0].thumbnail_url)} alt={pl.title} className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-70 group-hover:scale-105 transition-all duration-700 ease-out" />
                    ) : (
                      <div className="absolute top-[-20%] right-[-20%] w-[80%] h-[80%] bg-white/5 rounded-full blur-2xl group-hover:bg-white/15 transition-all duration-500" />
                    )}
                    
                    <div className="absolute top-4 left-4 w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center border border-white/10">
                      <ListMusic className="h-5 w-5 lg:h-6 lg:w-6 text-white drop-shadow-md" />
                    </div>
                    
                    <div className="absolute top-4 right-4 w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-white text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 shadow-[0_0_20px_rgba(255,255,255,0.3)] z-10">
                      <Play className="h-5 w-5 lg:h-6 lg:w-6 ml-1" fill="currentColor" />
                    </div>

                    <div className="relative z-10 bg-black/60 backdrop-blur-xl -mx-4 -mb-4 p-4 lg:p-5 border-t border-white/10">
                      <p className="text-lg lg:text-xl font-black text-white truncate drop-shadow-md">{pl.title}</p>
                      <p className="text-xs lg:text-sm font-semibold text-white/60 truncate mt-1">
                        By You · {pl.songs?.length ?? 0} {(pl.songs?.length ?? 0) === 1 ? 'song' : 'songs'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* Artists section */}
        {showArtists && topArtists.length > 0 && (
          <Section title="Top Artists" onSeeAll={() => navigate('/top-artists')}>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {topArtists.slice(0, activeFilter === 'all' ? 6 : topArtists.length).map((artist: any, index: number) => (
                <ArtistCard key={artist.artist} artist={artist} index={index} showRank={false} />
              ))}
            </div>
          </Section>
        )}

        {/* Liked Songs section */}
        {showLiked && (
          <Section title="Liked Songs" onSeeAll={() => navigate('/favorites')}>
            {favorites.length === 0 ? (
              <EmptyHint icon={Heart}>No liked songs yet. Heart a track to save it here.</EmptyHint>
            ) : (
              <div className="flex flex-col gap-2">
                {favorites.slice(0, activeFilter === 'all' ? 5 : favorites.length).map(track => (
                  <LibrarySongRow
                    key={track.video_id}
                    track={track}
                    isCurrent={currentTrack?.video_id === track.video_id}
                    isPlaying={isPlaying}
                    onPress={() => playTrack({
                      video_id: track.video_id,
                      title: track.title,
                      channel: track.channel,
                      thumbnail_url: track.thumbnail_url,
                      duration: track.duration,
                    })}
                  />
                ))}
              </div>
            )}
          </Section>
        )}

        {/* Downloads section */}
        {showDownloads && (
          <Section
            title="Downloads"
            badge={downloadingCount > 0 ? downloadingCount : undefined}
            onSeeAll={() => navigate('/downloads')}
          >
            {activeDownloadsList.length === 0 ? (
              <EmptyHint icon={Download}>No downloads yet. Download any song to listen offline.</EmptyHint>
            ) : (
              <div className="flex flex-col gap-2">
                {activeDownloadsList.slice(0, activeFilter === 'all' ? 4 : activeDownloadsList.length).map(dl => (
                  <div key={dl.video_id} className="group flex items-center gap-4 p-3 rounded-xl bg-white/[0.01] hover:bg-white/[0.04] border border-transparent hover:border-white/10 transition-all duration-300">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 shadow-md bg-white/5 border border-white/10">
                      {dl.thumbnail_url ? (
                        <img src={getProxyImageUrl(dl.thumbnail_url)} alt="" className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Download className="w-5 h-5 text-white/30" /></div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="text-[15px] font-bold text-white truncate">{dl.title}</p>
                      <p className="text-[13px] font-semibold truncate mt-0.5">
                        {dl.status === 'downloading' ? <span className="text-accent">Downloading… {dl.progress ?? 0}%</span>
                          : dl.status === 'converting' ? <span className="text-accent">Converting…</span>
                          : dl.status === 'done' ? <span className="text-white/50">Downloaded</span>
                          : dl.status === 'error' ? <span className="text-red-500">Failed</span>
                          : <span className="text-white/50">Pending</span>}
                      </p>
                    </div>
                    {/* Progress indicator */}
                    {(dl.status === 'downloading' || dl.status === 'converting') && (
                      <div className="flex-shrink-0 relative w-10 h-10">
                        <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                          <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="3" />
                          <circle
                            cx="18" cy="18" r="14" fill="none"
                            stroke="#FF2D55" strokeWidth="3"
                            strokeDasharray={`${(dl.progress ?? 0) * 0.88} 88`}
                            strokeLinecap="round"
                            className="transition-all duration-300 ease-out"
                          />
                        </svg>
                        <Download className="absolute inset-0 m-auto h-3.5 w-3.5 text-accent animate-pulse" />
                      </div>
                    )}
                    {dl.status === 'done' && (
                      <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white/10 border border-white/20">
                        <Download className="h-3.5 w-3.5 text-white/70" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ title, badge, onSeeAll, children }: { title: string, badge?: number, onSeeAll?: () => void, children: React.ReactNode }) {
  return (
    <div className="mb-10">
      <div className="flex items-end justify-between mb-5 px-2">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-black text-white tracking-tight">{title}</h2>
          {badge !== undefined && (
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-accent px-2.5 text-[11px] font-black text-accent-ink shadow-[0_0_12px_rgba(255,45,85,0.4)]">
              {badge}
            </span>
          )}
        </div>
        {onSeeAll && (
          <button
            className="text-sm font-bold text-white/40 hover:text-white transition-colors flex items-center gap-1 group btn-press"
            onClick={onSeeAll}
          >
            See all <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </button>
        )}
      </div>
      <div className="flex flex-col">{children}</div>
    </div>
  )
}

function LibrarySongRow({ track, isCurrent, isPlaying, onPress }: { track: any; isCurrent: boolean; isPlaying: boolean; onPress: () => void }) {
  return (
    <button
      className={`group flex items-center gap-4 p-3 rounded-xl transition-all duration-300 text-left w-full border
        ${isCurrent ? 'bg-accent/10 border-accent/20 shadow-[0_0_20px_rgba(255,45,85,0.05)]' : 'bg-transparent border-transparent hover:bg-white/[0.04] hover:border-white/10'}
      `}
      onClick={onPress}
    >
      <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 shadow-md group-hover:shadow-lg transition-all duration-300 border border-white/10">
        <img 
          src={getProxyImageUrl(track.thumbnail_url)} 
          alt={track.title} 
          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" 
          loading="lazy" 
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }} 
        />
        
        <div className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity duration-300 ${isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          {isCurrent && isPlaying ? (
            <div className="flex items-end gap-[3px]">
              <div className="eq-bar animate-equalizer"   style={{ height: 6  }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 14 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 10  }} />
            </div>
          ) : (
            <Play className="h-6 w-6 text-white ml-0.5 drop-shadow-md" fill="currentColor" />
          )}
        </div>
      </div>
      
      <div className="flex-1 min-w-0 pr-4">
        <p className={`text-[15px] font-bold truncate transition-colors duration-300 ${isCurrent ? 'text-accent' : 'text-white group-hover:text-accent'}`}>
          {track.title}
        </p>
        <p className="text-[13px] font-semibold text-white/50 truncate mt-0.5 group-hover:text-white/70 transition-colors">
          {track.channel}
        </p>
      </div>
      
      <div className="flex-shrink-0 text-xs font-bold text-white/30 tracking-wider group-hover:text-white/60 transition-colors">
        {formatDuration(track.duration)}
      </div>
    </button>
  )
}

function SkeletonCard() {
  return (
    <div className="aspect-square rounded-2xl bg-white/[0.02] border border-white/5 overflow-hidden flex flex-col justify-end p-4">
      <div className="w-10 h-10 rounded-full bg-white/5 skeleton mb-auto" />
      <div className="w-3/4 h-5 bg-white/5 skeleton rounded mb-2" />
      <div className="w-1/2 h-4 bg-white/5 skeleton rounded" />
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 p-3 rounded-xl border border-transparent">
      <div className="w-14 h-14 rounded-lg bg-white/5 skeleton flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-white/5 skeleton rounded w-1/3" />
        <div className="h-3 bg-white/5 skeleton rounded w-1/4" />
      </div>
    </div>
  )
}

function EmptyHint({ children, icon: Icon }: { children: React.ReactNode, icon: any }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 border border-white/5 rounded-2xl bg-white/[0.02] border-dashed">
      <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-5 shadow-inner">
        <Icon className="w-8 h-8 text-white/20" />
      </div>
      <p className="text-[15px] font-bold text-white/40 text-center max-w-[250px]">{children}</p>
    </div>
  )
}
