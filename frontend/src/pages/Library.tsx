import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Heart, Download, ListMusic, Music2, ChevronRight, Play } from 'lucide-react'
import { useLibraryStore } from '@/stores/libraryStore'
import { favoritesApi } from '@/api/favorites'
import { usePlayerStore } from '@/stores/playerStore'
import { useDownloadStore } from '@/stores/downloadStore'
import { getPlaylists } from '@/api/playlists'
import { formatDuration } from '@/utils/format'
import { getProxyImageUrl } from '@/utils/image'

type FilterPill = 'all' | 'playlists' | 'liked' | 'downloads'

const PILLS: { key: FilterPill; label: string }[] = [
  { key: 'all',       label: 'All'         },
  { key: 'playlists', label: 'Playlists'   },
  { key: 'liked',     label: 'Liked Songs' },
  { key: 'downloads', label: 'Downloads'   },
]

/** Matches mobile LibraryScreen exactly — header, pill filter, sectioned content */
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

  const activeDownloadsList = Array.from(activeDownloads.values())
  const downloadingCount = activeDownloadsList.filter(
    d => d.status === 'downloading' || d.status === 'pending' || d.status === 'converting'
  ).length

  const showPlaylists = activeFilter === 'all' || activeFilter === 'playlists'
  const showLiked     = activeFilter === 'all' || activeFilter === 'liked'
  const showDownloads = activeFilter === 'all' || activeFilter === 'downloads'

  return (
    <div className="h-full flex flex-col bg-bg-base">

      {/* ── Header — matches mobile LibraryScreen header ─────────────────── */}
      <div className="flex-none flex items-center justify-between px-4 pt-5 pb-3">
        {/* Spacer left */}
        <div className="w-10" />
        <h1 className="text-xl font-bold text-text-primary">My Music</h1>
        <button
          className="circle-btn btn-press"
          aria-label="More options"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="text-text-primary">
            <circle cx="5" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="19" cy="12" r="1.5" />
          </svg>
        </button>
      </div>

      {/* ── Filter pills — matches mobile LibraryScreen ───────────────────── */}
      <div className="flex-none px-4 pb-3">
        <div className="h-scroll">
          {PILLS.map(p => (
            <button
              key={p.key}
              className={`pill btn-press ${activeFilter === p.key ? 'pill-active' : ''}`}
              onClick={() => setActiveFilter(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ───────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 pb-8">

        {/* Playlists section */}
        {showPlaylists && (
          <Section
            title="Playlists"
            onSeeAll={() => navigate('/playlists')}
            onAdd={() => navigate('/playlists')}
          >
            {playlistsLoading ? (
              <SkeletonRow />
            ) : playlists.length === 0 ? (
              <EmptyHint>No playlists yet · tap to create one</EmptyHint>
            ) : (
              playlists.slice(0, activeFilter === 'all' ? 3 : playlists.length).map(pl => (
                <button
                  key={pl.id}
                  className="song-row w-full text-left btn-press"
                  onClick={() => navigate('/playlists')}
                >
                  <div
                    className="flex-shrink-0 flex items-center justify-center"
                    style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(250,36,60,0.08)', border: '1px solid rgba(250,36,60,0.15)' }}
                  >
                    <ListMusic className="h-5 w-5 text-accent" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-primary truncate">{pl.title}</p>
                    <p className="text-xs text-text-tertiary truncate">
                      By You · {pl.songs?.length ?? 0} {(pl.songs?.length ?? 0) === 1 ? 'song' : 'songs'}
                    </p>
                  </div>
                  <div
                    className="flex-shrink-0 flex items-center justify-center"
                    style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)' }}
                  >
                    <Play className="h-4 w-4 text-text-primary" />
                  </div>
                </button>
              ))
            )}
          </Section>
        )}

        {/* Liked Songs section */}
        {showLiked && (
          <Section title="Liked Songs" onSeeAll={() => navigate('/favorites')}>
            {favorites.length === 0 ? (
              <EmptyHint>No liked songs yet · heart any song to save it</EmptyHint>
            ) : (
              favorites.slice(0, activeFilter === 'all' ? 5 : favorites.length).map(track => (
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
              ))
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
              <EmptyHint>No downloads yet · download any song to listen offline</EmptyHint>
            ) : (
              activeDownloadsList.slice(0, activeFilter === 'all' ? 4 : activeDownloadsList.length).map(dl => (
                <div key={dl.video_id} className="song-row">
                  <div
                    className="relative flex-shrink-0 overflow-hidden"
                    style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}
                  >
                    {dl.thumbnail_url && (
                      <img src={getProxyImageUrl(dl.thumbnail_url)} alt="" className="w-full h-full object-cover" loading="lazy" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-primary truncate">{dl.title}</p>
                    <p className="text-xs text-text-tertiary truncate">
                      {dl.status === 'downloading' ? `Downloading… ${dl.progress ?? 0}%`
                        : dl.status === 'converting' ? 'Converting…'
                        : dl.status === 'done' ? 'Downloaded'
                        : dl.status === 'error' ? 'Failed'
                        : 'Pending'}
                    </p>
                  </div>
                  {/* Progress bar */}
                  {(dl.status === 'downloading' || dl.status === 'converting') && (
                    <div
                      className="flex-shrink-0"
                      style={{ width: 40, height: 40, position: 'relative' }}
                    >
                      <svg viewBox="0 0 36 36" style={{ width: 40, height: 40, transform: 'rotate(-90deg)' }}>
                        <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="3" />
                        <circle
                          cx="18" cy="18" r="14" fill="none"
                          stroke="#FA243C" strokeWidth="3"
                          strokeDasharray={`${(dl.progress ?? 0) * 0.88} 88`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <Download
                        className="absolute inset-0 m-auto h-4 w-4 text-accent"
                        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }}
                      />
                    </div>
                  )}
                  {dl.status === 'done' && (
                    <div
                      className="flex-shrink-0 flex items-center justify-center"
                      style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(74,222,128,0.12)' }}
                    >
                      <Download className="h-4 w-4 text-success" />
                    </div>
                  )}
                </div>
              ))
            )}
          </Section>
        )}
      </div>
    </div>
  )
}

/** Section wrapper with header row — matches mobile Section component */
function Section({
  title,
  badge,
  onSeeAll,
  onAdd,
  children,
}: {
  title: string
  badge?: number
  onSeeAll?: () => void
  onAdd?: () => void
  children: React.ReactNode
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h2 className="section-title">{title}</h2>
          {badge !== undefined && (
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold"
              style={{ background: '#FA243C', color: '#FFFFFF' }}
            >
              {badge}
            </span>
          )}
        </div>
        {onSeeAll && (
          <button
            className="text-xs font-semibold text-accent btn-press flex items-center gap-0.5"
            onClick={onSeeAll}
          >
            See all <ChevronRight className="h-3.5 w-3.5" />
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
      className={`song-row w-full text-left btn-press ${isCurrent ? 'song-row-active' : ''}`}
      onClick={onPress}
    >
      <div
        className="relative flex-shrink-0 overflow-hidden"
        style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(255,255,255,0.04)', boxShadow: '0 2px 6px rgba(0,0,0,0.20)' }}
      >
        <img src={getProxyImageUrl(track.thumbnail_url)} alt={track.title} className="w-full h-full object-cover" loading="lazy" onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }} />
        {isCurrent && isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.55)' }}>
            <div className="flex items-end gap-0.5">
              <div className="eq-bar animate-equalizer"   style={{ height: 4  }} />
              <div className="eq-bar animate-equalizer-2" style={{ height: 10 }} />
              <div className="eq-bar animate-equalizer-3" style={{ height: 7  }} />
            </div>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-bold truncate ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>{track.title}</p>
        <p className="text-xs text-text-tertiary truncate mt-0.5">{track.channel}</p>
      </div>
      <span className="flex-shrink-0 text-xs font-medium tabular-nums text-text-tertiary">{formatDuration(track.duration)}</span>
    </button>
  )
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="skeleton flex-shrink-0" style={{ width: 48, height: 48, borderRadius: 10 }} />
      <div className="flex-1 space-y-2">
        <div className="skeleton" style={{ height: 13 }} />
        <div className="skeleton" style={{ height: 11, width: '55%' }} />
      </div>
    </div>
  )
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 py-3 text-sm text-text-tertiary">{children}</p>
  )
}
