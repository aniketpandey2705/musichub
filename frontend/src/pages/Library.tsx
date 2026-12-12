import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Heart, Download, ListMusic, ChevronRight, Play, Plus } from 'lucide-react'
import { favoritesApi } from '@/api/favorites'
import { usePlayerStore } from '@/stores/playerStore'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { useDownloadStore } from '@/stores/downloadStore'
import { getPlaylists } from '@/api/playlists'
import { getTopListening, getTopArtists } from '@/api/history'
import { formatDuration } from '@/utils/format'
import { getProxyImageUrl } from '@/utils/image'
import { ArtistCard } from '@/components/ArtistCard'

type FilterPill = 'all' | 'playlists' | 'artists' | 'liked' | 'downloads'

const PILLS: { key: FilterPill; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'artists', label: 'Artists' },
  { key: 'liked', label: 'Liked Songs' },
  { key: 'downloads', label: 'Downloads' },
]

export function Library() {
  const navigate = useNavigate()
  const [activeFilter, setActiveFilter] = useState<FilterPill>('all')
  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.getFavorites,
  })
  const playTrack = usePlayerStore((s) => s.playTrack)
  const currentTrack = usePlayerStore((s) => s.activeTrack)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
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
    (d) => d.status === 'downloading' || d.status === 'pending' || d.status === 'converting'
  ).length

  const showPlaylists = activeFilter === 'all' || activeFilter === 'playlists'
  const showArtists = activeFilter === 'all' || activeFilter === 'artists'
  const showLiked = activeFilter === 'all' || activeFilter === 'liked'
  const showDownloads = activeFilter === 'all' || activeFilter === 'downloads'

  return (
    <div className="relative h-full flex flex-col bg-black overflow-hidden">
      {/* Header */}
      <div className="flex-none flex items-end justify-between gap-4 px-4 md:px-8 pt-10 pb-5">
        <div>
          <div className="w-8 h-[3px] bg-accent rounded-full mb-3" />
          <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
            My Music
          </h1>
          <p className="text-xs md:text-sm font-medium text-white/45 mt-1">
            Your playlists, top artists, liked songs, and downloads
          </p>
        </div>

        <button
          onClick={() => navigate('/playlists')}
          className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-transparent hover:bg-white/[0.08] text-xs font-semibold text-white/75 hover:text-white transition-colors btn-press flex-shrink-0"
        >
          <Plus className="h-4 w-4 text-accent" />
          Playlists
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex-none px-4 md:px-8 pb-6">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {PILLS.map((p) => {
            const active = activeFilter === p.key
            return (
              <button
                key={p.key}
                onClick={() => setActiveFilter(p.key)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold tracking-wide transition-colors whitespace-nowrap btn-press ${
                  active
                    ? 'bg-accent text-accent-ink'
                    : 'bg-transparent text-white/55 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 pb-28 space-y-10">
        {/* Playlists Section */}
        {showPlaylists && (
          <Section title="Playlists" onSeeAll={() => navigate('/playlists')}>
            {playlistsLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : playlists.length === 0 && topListening.length === 0 ? (
              <EmptyHint icon={ListMusic}>No playlists yet. Start curating your vibe.</EmptyHint>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {topListening.length > 0 && (
                  <PlaylistCard
                    title="Top Listening"
                    subtitle="Your top 20 most played"
                    thumbnailUrl={topListening[0]?.thumbnail_url}
                    isFeatured
                    onClick={() => {
                      usePlayerStore.getState().playContext(
                        'playlist',
                        null,
                        topListening.map((t: any) => ({
                          video_id: t.video_id,
                          title: t.title,
                          channel: t.channel,
                          thumbnail_url: t.thumbnail_url,
                          duration: t.duration,
                        }))
                      )
                    }}
                  />
                )}

                {playlists
                  .slice(0, activeFilter === 'all' ? 3 : playlists.length)
                  .map((pl) => (
                    <PlaylistCard
                      key={pl.id}
                      title={pl.title}
                      subtitle={`By You · ${pl.songs?.length ?? 0} ${
                        (pl.songs?.length ?? 0) === 1 ? 'song' : 'songs'
                      }`}
                      thumbnailUrl={pl.songs?.[0]?.thumbnail_url}
                      onClick={() => navigate('/playlists')}
                    />
                  ))}
              </div>
            )}
          </Section>
        )}

        {/* Top Artists Section */}
        {showArtists && topArtists.length > 0 && (
          <Section title="Top Artists" onSeeAll={() => navigate('/top-artists')}>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {topArtists
                .slice(0, activeFilter === 'all' ? 6 : topArtists.length)
                .map((artist: any, index: number) => (
                  <ArtistCard
                    key={artist.artist}
                    artist={artist}
                    index={index}
                    showRank={false}
                  />
                ))}
            </div>
          </Section>
        )}

        {/* Liked Songs Section */}
        {showLiked && (
          <Section title="Liked Songs" onSeeAll={() => navigate('/favorites')}>
            {favorites.length === 0 ? (
              <EmptyHint icon={Heart}>No liked songs yet. Heart a track to save it here.</EmptyHint>
            ) : (
              <div className="flex flex-col gap-1">
                {favorites
                  .slice(0, activeFilter === 'all' ? 5 : favorites.length)
                  .map((track) => (
                    <LibrarySongRow
                      key={track.video_id}
                      track={track}
                      isCurrent={currentTrack?.video_id === track.video_id}
                      isPlaying={isPlaying}
                      onPress={() =>
                        playTrack({
                          video_id: track.video_id,
                          title: track.title,
                          channel: track.channel,
                          thumbnail_url: track.thumbnail_url,
                          duration: track.duration,
                        })
                      }
                    />
                  ))}
              </div>
            )}
          </Section>
        )}

        {/* Downloads Section */}
        {showDownloads && (
          <Section
            title="Downloads"
            badge={downloadingCount > 0 ? downloadingCount : undefined}
            onSeeAll={() => navigate('/downloads')}
          >
            {activeDownloadsList.length === 0 ? (
              <EmptyHint icon={Download}>
                No downloads yet. Download any song to listen offline.
              </EmptyHint>
            ) : (
              <div className="flex flex-col gap-1.5">
                {activeDownloadsList
                  .slice(0, activeFilter === 'all' ? 4 : activeDownloadsList.length)
                  .map((dl) => (
                    <div
                      key={dl.video_id}
                      className="group flex items-center gap-3.5 p-2.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] transition-colors"
                    >
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white/[0.04] border border-white/10">
                        {dl.thumbnail_url ? (
                          <img
                            src={getProxyImageUrl(dl.thumbnail_url)}
                            alt=""
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Download className="w-4 h-4 text-white/30" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{dl.title}</p>
                        <p className="text-xs font-medium truncate mt-0.5">
                          {dl.status === 'downloading' ? (
                            <span className="text-accent">Downloading… {dl.progress ?? 0}%</span>
                          ) : dl.status === 'converting' ? (
                            <span className="text-accent">Converting…</span>
                          ) : dl.status === 'done' ? (
                            <span className="text-white/50">Downloaded</span>
                          ) : dl.status === 'error' ? (
                            <span className="text-danger">Failed</span>
                          ) : (
                            <span className="text-white/50">Pending</span>
                          )}
                        </p>
                      </div>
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

function PlaylistCard({
  title,
  subtitle,
  thumbnailUrl,
  isFeatured = false,
  onClick,
}: {
  title: string
  subtitle: string
  thumbnailUrl?: string
  isFeatured?: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group relative h-[212px] flex flex-col justify-end text-left rounded-[18px] overflow-hidden bg-white/[0.04] border border-white/[0.08] hover:border-white/[0.2] shadow-lg transition-all duration-300 btn-press"
    >
      {/* Full-bleed artwork */}
      {thumbnailUrl ? (
        <img
          src={getProxyImageUrl(thumbnailUrl)}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 w-full h-full flex items-center justify-center pb-12 bg-white/[0.03]">
          <ListMusic className="h-10 w-10 text-white/20" />
        </div>
      )}

      {/* Diffused bottom-to-up blur glass transition (rises upward on hover) */}
      <div
        className="absolute inset-x-0 bottom-0 h-[54%] group-hover:h-[78%] transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
        style={{
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          maskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 46%, rgba(0,0,0,0.42) 74%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 46%, rgba(0,0,0,0.42) 74%, rgba(0,0,0,0) 100%)',
        }}
      />

      {/* Diffused contrast scrim fading from bottom to up */}
      <div
        className="absolute inset-x-0 bottom-0 h-[58%] group-hover:h-[82%] transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(8,8,12,0.90) 0%, rgba(8,8,12,0.58) 48%, rgba(8,8,12,0.16) 78%, transparent 100%)',
        }}
      />

      {/* Hover play CTA */}
      <div className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center shadow-lg opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
        <Play className="h-4 w-4 ml-0.5 fill-current" />
      </div>

      {/* Details over diffused glass */}
      <div className="relative z-10 px-4 pb-3.5 pt-6 w-full min-w-0">
        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-white/55 truncate">
          {isFeatured ? 'Most Played' : 'Playlist'}
        </span>
        <p className="text-[15px] font-bold text-white truncate mt-0.5 drop-shadow-sm">{title}</p>
        <p className="text-xs font-medium text-white/65 truncate mt-0.5">{subtitle}</p>
      </div>
    </button>
  )
}

function Section({
  title,
  badge,
  onSeeAll,
  children,
}: {
  title: string
  badge?: number
  onSeeAll?: () => void
  children: React.ReactNode
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-extrabold text-white tracking-tight">{title}</h2>
          {badge !== undefined && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-2 text-[11px] font-bold text-accent-ink">
              {badge}
            </span>
          )}
        </div>
        {onSeeAll && (
          <button
            className="text-xs font-semibold text-accent hover:opacity-80 transition-opacity flex items-center gap-0.5 btn-press"
            onClick={onSeeAll}
          >
            See all <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

function LibrarySongRow({
  track,
  isCurrent,
  isPlaying,
  onPress,
}: {
  track: any
  isCurrent: boolean
  isPlaying: boolean
  onPress: () => void
}) {
  const openContextMenu = useSongContextMenuStore((s) => s.openMenu)

  return (
    <button
      className={`group flex items-center gap-3.5 p-2.5 rounded-xl transition-colors text-left w-full ${
        isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
      }`}
      onClick={onPress}
      onContextMenu={(e) => openContextMenu(e, track)}
    >
      <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-white/[0.04] border border-white/10">
        <img
          src={getProxyImageUrl(track.thumbnail_url)}
          alt={track.title}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={(e) => {
            ;(e.target as HTMLImageElement).style.display = 'none'
          }}
        />

        <div
          className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <div className="flex items-end gap-[2.5px]">
              <div className="eq-bar animate-equalizer" style={{ height: 5 }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 12 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 8 }} />
            </div>
          ) : (
            <Play className="h-5 w-5 text-white ml-0.5" fill="currentColor" />
          )}
        </div>
      </div>

      <div className="flex-1 min-w-0 pr-3">
        <p
          className={`text-sm font-bold truncate ${
            isCurrent ? 'text-accent' : 'text-white group-hover:text-accent'
          } transition-colors`}
        >
          {track.title}
        </p>
        <p className="text-xs font-medium text-white/50 truncate mt-0.5">{track.channel}</p>
      </div>

      <span className="flex-shrink-0 text-xs font-semibold text-white/35 tabular-nums">
        {formatDuration(track.duration)}
      </span>
    </button>
  )
}

function SkeletonCard() {
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] overflow-hidden">
      <div className="w-full aspect-[16/10] bg-white/[0.04] skeleton" />
      <div className="p-3.5 space-y-2">
        <div className="w-2/3 h-4 bg-white/[0.06] skeleton rounded" />
        <div className="w-1/2 h-3 bg-white/[0.04] skeleton rounded" />
      </div>
    </div>
  )
}

function EmptyHint({ children, icon: Icon }: { children: React.ReactNode; icon: any }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 border border-white/[0.08] rounded-xl bg-white/[0.02]">
      <div className="w-12 h-12 rounded-xl bg-white/[0.05] flex items-center justify-center mb-3">
        <Icon className="w-6 h-6 text-white/30" />
      </div>
      <p className="text-sm font-medium text-white/45 text-center max-w-[260px]">{children}</p>
    </div>
  )
}
