import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { SongCard } from '@/components/SongCard'
import { useLibraryStore } from '@/stores/libraryStore'

export function Playlists() {
  const { playlists, createPlaylist, deletePlaylist, reorderPlaylist } = useLibraryStore()
  const [name, setName] = useState('')
  const [activeId, setActiveId] = useState(playlists[0]?.id ?? '')
  const active = playlists.find((playlist) => playlist.id === activeId) ?? playlists[0]

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b border-border-subtle md:border-b-0 md:border-r">
        <div className="border-b border-border-subtle p-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              createPlaylist(name)
              setName('')
            }}
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New playlist"
              className="h-9 min-w-0 flex-1 rounded border border-border-default bg-bg-surface px-3 text-xs text-text-primary outline-none focus:border-accent"
            />
            <button className="flex h-9 w-9 items-center justify-center rounded bg-accent text-accent-ink" aria-label="Create playlist">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </div>
        <div className="max-h-52 overflow-y-auto p-2 md:max-h-none">
          {playlists.map((playlist) => (
            <button
              key={playlist.id}
              onClick={() => setActiveId(playlist.id)}
              className={`flex w-full items-center justify-between rounded px-3 py-2 text-left text-xs ${
                active?.id === playlist.id ? 'bg-bg-elevated text-text-primary' : 'text-text-secondary hover:bg-bg-surface'
              }`}
            >
              <span className="truncate">{playlist.name}</span>
              <span className="text-2xs text-text-tertiary">{playlist.tracks.length}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="min-h-0 overflow-y-auto">
        {!active ? (
          <EmptyState title="No playlists" description="Create a playlist, then add tracks from search results." />
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold">{active.name}</h2>
                <p className="mt-0.5 text-xs text-text-tertiary">{active.tracks.length} track{active.tracks.length !== 1 ? 's' : ''}</p>
              </div>
              <button
                onClick={() => deletePlaylist(active.id)}
                className="flex h-8 w-8 items-center justify-center rounded text-text-tertiary hover:text-danger"
                aria-label={`Delete ${active.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {active.tracks.length === 0 ? (
              <EmptyState title="Playlist is empty" description="Use the playlist menu on a search result to add tracks." />
            ) : (
              <div className="divide-y divide-border-subtle">
                {active.tracks.map((track, index) => (
                  <div
                    key={track.video_id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', String(index))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const from = Number(e.dataTransfer.getData('text/plain'))
                      reorderPlaylist(active.id, from, index)
                    }}
                  >
                    <SongCard result={track} index={index} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
