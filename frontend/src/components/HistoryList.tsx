import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, Play } from 'lucide-react'
import type { HistoryItem } from '@/types'
import { clearDownloadHistory } from '@/api/history'
import { getFileUrl } from '@/api/download'
import {
  formatDuration,
  formatFileSize,
  formatRelativeTime,
} from '@/utils/format'
import { EmptyState } from './EmptyState'
import { usePlayerStore } from '@/stores/playerStore'
import { useSongContextMenuStore } from '@/stores/songContextMenuStore'
import { SongActions } from '@/components/SongActions'
import { ConfirmDialog } from './ConfirmDialog'
import { getProxyImageUrl } from '@/utils/image'

interface HistoryListProps {
  items: HistoryItem[]
}

export function HistoryList({ items }: HistoryListProps) {
  const qc = useQueryClient()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const clearMutation = useMutation({
    mutationFn: clearDownloadHistory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['download-history'] })
      setIsConfirmOpen(false)
    },
  })

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Download className="h-10 w-10 text-nb-black" />}
        title="No download history"
        description="Downloaded songs will appear here."
      />
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b-4 border-nb-black px-4 py-3 sm:px-6">
        <p className="text-xs font-bold text-nb-black">
          {items.length} download{items.length !== 1 ? 's' : ''}
        </p>
        <button
          type="button"
          onClick={() => setIsConfirmOpen(true)}
          disabled={clearMutation.isPending}
          className="rounded-nb border-3 border-nb-black px-2 py-1 text-xs font-bold text-nb-black transition-all btn-press hover:bg-nb-black hover:text-nb-white focus:outline-none disabled:opacity-60"
        >
          {clearMutation.isPending ? 'Clearing...' : 'Clear history'}
        </button>
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Clear history"
        description="Are you sure you want to clear your entire download history? This action cannot be undone."
        confirmText="Clear History"
        onConfirm={() => clearMutation.mutate()}
        onCancel={() => setIsConfirmOpen(false)}
        isLoading={clearMutation.isPending}
      />

      <div className="divide-y-3 divide-nb-black">
        {items.map((item) => (
          <HistoryRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function HistoryRow({ item }: { item: HistoryItem }) {
  const isDone = item.status === 'done'
  const statusColors: Record<string, string> = {
    done: 'text-nb-black',
    error: 'text-nb-black',
    cancelled: 'text-nb-black',
  }

  const trackMeta = {
    video_id: item.video_id,
    title: item.title,
    channel: item.channel,
    thumbnail_url: item.thumbnail_url,
    duration: item.duration,
  }

  const { activeTrack: currentTrack, togglePlayPause, playTrack } = usePlayerStore()
  const openContextMenu = useSongContextMenuStore(s => s.openMenu)
  const isCurrent = currentTrack?.video_id === item.video_id

  return (
    <div 
      className={`flex items-center gap-3 px-4 py-3 transition-colors ${
        isDone ? 'cursor-pointer hover:bg-nb-white focus-within:bg-nb-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent' : ''
      }`}
      role={isDone ? "button" : undefined}
      tabIndex={isDone ? 0 : undefined}
      onClick={() => isDone && (isCurrent ? togglePlayPause() : playTrack(trackMeta))}
      onContextMenu={(e) => openContextMenu(e, trackMeta)}
      onKeyDown={(e) => {
        if (isDone && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          isCurrent ? togglePlayPause() : playTrack(trackMeta)
        }
      }}
    >
      <img
        src={getProxyImageUrl(item.thumbnail_url)}
        alt=""
        className="h-12 w-12 flex-shrink-0 rounded-nb border-3 border-nb-black shadow-nb bg-nb-white object-cover"
        onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
      />

      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-bold ${isCurrent ? 'text-nb-black' : 'text-nb-black'}`}>{item.title}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-bold text-nb-black">{item.channel}</span>
          <span className="text-xs font-bold text-nb-black">&middot;</span>
          <span className="flex-shrink-0 text-xs font-bold text-nb-black">{formatDuration(item.duration)}</span>
          {item.file_size && (
            <>
              <span className="hidden text-xs font-bold text-nb-black sm:inline">&middot;</span>
              <span className="hidden text-xs font-bold text-nb-black sm:inline">{formatFileSize(item.file_size)}</span>
            </>
          )}
        </div>
      </div>

      <div className="hidden flex-shrink-0 text-right sm:block">
        <div className="flex items-center justify-end gap-2">
          <span className={`text-xs font-extrabold uppercase ${statusColors[item.status] ?? 'text-nb-black'}`}>
            {item.format}
          </span>
          <span className={`text-xs font-bold ${statusColors[item.status] ?? 'text-nb-black'}`}>
            {item.status}
          </span>
        </div>
        <p className="mt-0.5 text-xs font-bold text-nb-black">
          {formatRelativeTime(item.created_at)}
        </p>
      </div>

      <div className="flex flex-shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {isDone && (
          <SongActions 
            track={trackMeta} 
            showPlay={true}
            showDownload={false}
            isCurrent={isCurrent}
          />
        )}
        {isDone && (
          <a
            href={getFileUrl(item.id)}
            download
            aria-label={`Save ${item.title}`}
            className="flex flex-shrink-0 items-center gap-1 rounded-nb border-3 border-nb-black px-2 py-1.5 text-xs font-bold text-nb-black transition-all btn-press hover:bg-nb-black hover:text-nb-white focus:outline-none"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Save</span>
          </a>
        )}
      </div>
    </div>
  )
}
