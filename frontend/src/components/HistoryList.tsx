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

interface HistoryListProps {
  items: HistoryItem[]
}

export function HistoryList({ items }: HistoryListProps) {
  const qc = useQueryClient()
  const clearMutation = useMutation({
    mutationFn: clearDownloadHistory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['download-history'] }),
  })

  if (items.length === 0) {
    return (
      <EmptyState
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
          onClick={() => clearMutation.mutate()}
          disabled={clearMutation.isPending}
          className="rounded text-xs text-text-tertiary transition-colors hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60"
        >
          {clearMutation.isPending ? 'Clearing...' : 'Clear history'}
        </button>
      </div>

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
  const { playTrack } = usePlayerStore()
  const statusColors: Record<string, string> = {
    done: 'text-success',
    error: 'text-danger',
    cancelled: 'text-text-tertiary',
  }

  return (
    <div className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-bg-surface sm:px-6">
      <img
        src={item.thumbnail_url}
        alt=""
        className="h-10 w-10 flex-shrink-0 rounded bg-bg-overlay object-cover"
        onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
      />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-text-primary">{item.title}</p>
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

      <div className="flex flex-shrink-0 items-center gap-2">
        {isDone && (
          <button
            type="button"
            onClick={() =>
              playTrack({
                video_id: item.video_id,
                title: item.title,
                channel: item.channel,
                thumbnail_url: item.thumbnail_url,
                duration: item.duration,
              })
            }
            aria-label={`Play ${item.title}`}
            title="Play"
            className="flex h-8 w-8 items-center justify-center rounded border border-border-default bg-bg-overlay text-text-secondary transition-all hover:border-accent hover:bg-accent-muted hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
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
