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
import { SongActions } from '@/components/SongActions'
import { ConfirmDialog } from './ConfirmDialog'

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
        icon={<Download className="h-10 w-10 opacity-50" />}
        title="No download history"
        description="Downloaded songs will appear here."
      />
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3 sm:px-6">
        <p className="text-xs text-text-tertiary">
          {items.length} download{items.length !== 1 ? 's' : ''}
        </p>
        <button
          type="button"
          onClick={() => setIsConfirmOpen(true)}
          disabled={clearMutation.isPending}
          className="rounded text-xs text-text-tertiary transition-colors hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60"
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

      <div className="divide-y divide-border-subtle">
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
    done: 'text-success',
    error: 'text-danger',
    cancelled: 'text-text-tertiary',
  }

  const trackMeta = {
    video_id: item.video_id,
    title: item.title,
    channel: item.channel,
    thumbnail_url: item.thumbnail_url,
    duration: item.duration,
  }

  const { queue, currentIndex, togglePlayPause, playTrack } = usePlayerStore()
  const currentTrack = currentIndex >= 0 ? queue[currentIndex] : null
  const isCurrent = currentTrack?.video_id === item.video_id

  return (
    <div 
      className={`flex items-center gap-3 px-4 py-3 transition-colors last:border-b-0 ${
        isDone ? 'cursor-pointer hover:bg-bg-surface focus-within:bg-bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60' : ''
      }`}
      role={isDone ? "button" : undefined}
      tabIndex={isDone ? 0 : undefined}
      onClick={() => isDone && (isCurrent ? togglePlayPause() : playTrack(trackMeta))}
      onKeyDown={(e) => {
        if (isDone && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          isCurrent ? togglePlayPause() : playTrack(trackMeta)
        }
      }}
    >
      <img
        src={item.thumbnail_url}
        alt=""
        className="h-10 w-10 flex-shrink-0 rounded bg-bg-overlay object-cover"
        onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
      />

      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${isCurrent ? 'text-accent' : 'text-text-primary'}`}>{item.title}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          <span className="truncate text-xs text-text-secondary">{item.channel}</span>
          <span className="text-xs text-text-tertiary">&middot;</span>
          <span className="flex-shrink-0 text-xs text-text-tertiary">{formatDuration(item.duration)}</span>
          {item.file_size && (
            <>
              <span className="hidden text-xs text-text-tertiary sm:inline">&middot;</span>
              <span className="hidden text-xs text-text-tertiary sm:inline">{formatFileSize(item.file_size)}</span>
            </>
          )}
        </div>
      </div>

      <div className="hidden flex-shrink-0 text-right sm:block">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-medium uppercase ${statusColors[item.status] ?? 'text-text-tertiary'}`}>
            {item.format}
          </span>
          <span className={`text-xs ${statusColors[item.status] ?? 'text-text-tertiary'}`}>
            {item.status}
          </span>
        </div>
        <p className="mt-0.5 text-2xs text-text-tertiary">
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
            className="flex flex-shrink-0 items-center gap-1 rounded border border-border-default px-2 py-1.5 text-xs text-text-secondary transition-colors hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </a>
        )}
      </div>
    </div>
  )
}
