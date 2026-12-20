import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, ChevronRight, Heart, History, Sparkles, ListMusic } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'
import { usePlayerStore } from '../stores/playerStore'
import { playlistsApi } from '../api/playlists'
import { favoritesApi } from '../api/favorites'
import { historyApi } from '../api/history'
import { FeatureGlassCard } from '../components/FeatureGlassCard'
import { SongRow } from '../components/SongRow'

type FilterTab = 'all' | 'playlists' | 'artists' | 'liked'

export function LibraryPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { queue, currentIndex, playList } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null

  const [activeTab, setActiveTab] = useState<FilterTab>('all')

  const handlePlayListAt = async (songs: any[], index: number) => {
    await playList(songs)
    if (index > 0) {
      await usePlayerStore.getState().jumpToIndex(index)
    }
  }

  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: () => playlistsApi.list(),
    enabled: !!user,
  })

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoritesApi.list(),
    enabled: !!user,
  })

  const { data: topArtists = [] } = useQuery({
    queryKey: ['history', 'top-artists'],
    queryFn: () => historyApi.getTopArtists(12),
    enabled: !!user,
  })

  const { data: topListening = [] } = useQuery({
    queryKey: ['history', 'top-listening'],
    queryFn: () => historyApi.getTopListening(20),
    enabled: !!user,
  })

  const tabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'artists', label: 'Artists' },
    { id: 'liked', label: 'Liked Songs' },
  ]

  return (
    <div className="px-4 pt-5 pb-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="w-8 h-[3px] bg-accent rounded-full mb-1.5" />
          <h1 className="text-2xl font-extrabold tracking-tight text-white">My Music</h1>
          <p className="text-xs text-white/50">Your playlists, top artists, and liked songs</p>
        </div>
        <button
          onClick={() => navigate('/playlists?create=1')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white active:scale-95 transition-transform"
        >
          <Plus className="w-3.5 h-3.5 text-accent" /> Playlist
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
              activeTab === tab.id
                ? 'bg-accent text-white'
                : 'bg-white/[0.07] text-white/70 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Quick Collection Shortcuts */}
      {activeTab === 'all' && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => navigate('/playlists?tab=liked')}
            className="flex items-center gap-3 p-3 rounded-2xl bg-[#101010] border border-white/10 text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5 text-accent fill-accent" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Liked Songs</p>
              <p className="text-[11px] text-white/50">{favorites.length} tracks</p>
            </div>
          </button>

          <button
            onClick={() => navigate('/playlists?tab=history')}
            className="flex items-center gap-3 p-3 rounded-2xl bg-[#101010] border border-white/10 text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <History className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Play History</p>
              <p className="text-[11px] text-white/50">Recent plays</p>
            </div>
          </button>

          <button
            onClick={() => navigate('/playlists?tab=made-for-you')}
            className="flex items-center gap-3 p-3 rounded-2xl bg-[#101010] border border-white/10 text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Made for You</p>
              <p className="text-[11px] text-white/50">Smart mixes</p>
            </div>
          </button>

          <button
            onClick={() => navigate('/playlists')}
            className="flex items-center gap-3 p-3 rounded-2xl bg-[#101010] border border-white/10 text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <ListMusic className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">All Playlists</p>
              <p className="text-[11px] text-white/50">{playlists.length} playlists</p>
            </div>
          </button>
        </div>
      )}

      {/* Playlists */}
      {(activeTab === 'all' || activeTab === 'playlists') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white">Playlists</h2>
            <button
              onClick={() => navigate('/playlists')}
              className="flex items-center gap-0.5 text-xs font-semibold text-accent"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {topListening.length > 0 && (
              <FeatureGlassCard
                eyebrow="MOST PLAYED"
                title="Top Listening"
                subtitle={`${topListening.length} tracks`}
                imageUrl={topListening[0]?.thumbnail_url}
                onPress={() => playList(topListening)}
              />
            )}
            {playlists.map((pl) => (
              <FeatureGlassCard
                key={pl.id}
                eyebrow="PLAYLIST"
                title={pl.title}
                subtitle={`${pl.songs?.length ?? pl.song_count ?? 0} songs`}
                imageUrl={pl.songs?.[0]?.thumbnail_url}
                onPress={() => navigate(`/playlists?id=${encodeURIComponent(pl.id)}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Top Artists */}
      {(activeTab === 'all' || activeTab === 'artists') && topArtists.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white">Top Artists</h2>
          <div className="grid grid-cols-3 gap-4">
            {topArtists.map((artist) => (
              <button
                key={artist.artist}
                onClick={() => navigate(`/search?artist=${encodeURIComponent(artist.artist)}`)}
                className="flex flex-col items-center text-center active:scale-95 transition-transform"
              >
                <div className="w-20 h-20 rounded-full overflow-hidden bg-white/10 border border-white/10">
                  {artist.thumbnail_url ? (
                    <img
                      src={artist.thumbnail_url}
                      alt={artist.artist}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-lg font-bold text-white/50">
                      {artist.artist.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <p className="mt-2 text-xs font-semibold text-white truncate w-full">{artist.artist}</p>
                <p className="text-[10px] text-white/45">{artist.play_count} plays</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Liked Songs */}
      {(activeTab === 'all' || activeTab === 'liked') && favorites.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white">Liked Songs</h2>
            <button
              onClick={() => navigate('/playlists?tab=liked')}
              className="flex items-center gap-0.5 text-xs font-semibold text-accent"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="rounded-2xl bg-[#0D0D0D] border border-white/10 divide-y divide-white/[0.06] overflow-hidden">
            {favorites.slice(0, activeTab === 'liked' ? 50 : 6).map((fav, idx) => (
              <SongRow
                key={fav.video_id}
                song={fav}
                isCurrent={currentTrack?.video_id === fav.video_id}
                onPress={() => handlePlayListAt(favorites, idx)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
