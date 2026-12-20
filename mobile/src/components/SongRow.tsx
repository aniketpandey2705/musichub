import { useState } from 'react'
import { MoreVertical, Play, ListPlus, Heart, ListMusic, X } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { formatDuration, getHighResImageUrl } from '../utils/format'
import { usePlayerStore } from '../stores/playerStore'
import { useToastStore } from '../stores/toastStore'
import { favoritesApi } from '../api/favorites'
import { playlistsApi } from '../api/playlists'

export interface SongRowData {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
}

export function SongRow({
  song,
  isCurrent = false,
  onPress,
  onRemove,
}: {
  song: SongRowData
  isCurrent?: boolean
  onPress?: () => void
  onRemove?: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [playlistPicker, setPlaylistPicker] = useState(false)
  const playTrack = usePlayerStore((s) => s.playTrack)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const insertNext = usePlayerStore((s) => s.insertNext)
  const pushToast = useToastStore((s) => s.pushToast)
  const qc = useQueryClient()

  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    staleTime: 30_000,
  })
  const { data: playlists = [] } = useQuery({
    queryKey: ['playlists'],
    queryFn: playlistsApi.list,
    enabled: playlistPicker,
    staleTime: 30_000,
  })

  const isLiked = favorites.some((f) => f.video_id === song.video_id)

  const handleToggleLike = async () => {
    setMenuOpen(false)
    try {
      if (isLiked) {
        await favoritesApi.remove(song.video_id)
        pushToast('info', 'Removed from Liked Songs')
      } else {
        await favoritesApi.add(song)
        pushToast('success', 'Added to Liked Songs')
      }
      qc.invalidateQueries({ queryKey: ['favorites'] })
    } catch {
      pushToast('error', 'Failed to update Liked Songs')
    }
  }

  return (
    <>
      <div
        onClick={() => (onPress ? onPress() : playTrack(song))}
        className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-colors cursor-pointer active:bg-white/[0.08] ${
          isCurrent ? 'bg-accent/[0.12]' : 'bg-transparent hover:bg-white/[0.04]'
        }`}
      >
        <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-white/[0.06] flex-shrink-0 border border-white/[0.08]">
          <img
            src={getHighResImageUrl(song.thumbnail_url)}
            alt={song.title}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          {isCurrent && (
            <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
              <Play className="h-4 w-4 text-accent fill-current" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className={`text-[14px] font-semibold truncate ${isCurrent ? 'text-accent' : 'text-white'}`}>
            {song.title}
          </p>
          <p className="text-[12px] text-white/45 truncate mt-0.5">
            {song.channel} · {formatDuration(song.duration)}
          </p>
        </div>

        {onRemove ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
            className="p-2 rounded-full text-white/45 hover:text-white active:bg-white/10"
            aria-label="Remove song"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setMenuOpen(true)
            }}
            className="p-2 rounded-full text-white/45 hover:text-white active:bg-white/10"
            aria-label="Song actions"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Action Bottom Sheet */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-[#111116] border-t border-white/15 p-5 pb-8 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
              <img
                src={getHighResImageUrl(song.thumbnail_url)}
                alt=""
                className="w-11 h-11 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white truncate">{song.title}</p>
                <p className="text-xs text-white/50 truncate">{song.channel}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                insertNext(song)
                pushToast('success', 'Playing next')
                setMenuOpen(false)
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-white active:bg-white/10"
            >
              <Play className="h-4 w-4 text-accent" />
              Play Next
            </button>
            <button
              type="button"
              onClick={() => {
                addToQueue(song)
                pushToast('success', 'Added to queue')
                setMenuOpen(false)
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-white active:bg-white/10"
            >
              <ListPlus className="h-4 w-4 text-white/75" />
              Add to Queue
            </button>
            <button
              type="button"
              onClick={handleToggleLike}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-white active:bg-white/10"
            >
              <Heart className={`h-4 w-4 ${isLiked ? 'text-accent fill-current' : 'text-white/75'}`} />
              {isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setPlaylistPicker(true)
              }}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold text-white active:bg-white/10"
            >
              <ListMusic className="h-4 w-4 text-white/75" />
              Add to Playlist
            </button>
          </div>
        </div>
      )}

      {/* Playlist Picker */}
      {playlistPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setPlaylistPicker(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-[#111116] border-t border-white/15 p-5 pb-8 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-white">Add to Playlist</p>
              <button type="button" onClick={() => setPlaylistPicker(false)} className="text-white/50">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {playlists.length === 0 ? (
                <p className="text-xs text-white/45 py-4">No playlists yet.</p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={async () => {
                      try {
                        await playlistsApi.addSong(pl.id, song)
                        qc.invalidateQueries({ queryKey: ['playlists'] })
                        pushToast('success', `Added to ${pl.title}`)
                        setPlaylistPicker(false)
                      } catch {
                        pushToast('error', 'Failed to add song')
                      }
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm font-semibold text-white active:bg-white/10"
                  >
                    <ListMusic className="h-4 w-4 text-accent" />
                    <span className="truncate">{pl.title}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
