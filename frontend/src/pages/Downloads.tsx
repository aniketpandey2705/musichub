import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FolderOpen,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { getDownloadHistory } from '@/api/history'
import { getFileUrl } from '@/api/download'
import { useDownloadStore } from '@/stores/downloadStore'
import { usePlayerStore } from '@/stores/playerStore'
import { EmptyState } from '@/components/EmptyState'
import { SongActions } from '@/components/SongActions'
import { formatDuration, formatFileSize, formatRelativeTime } from '@/utils/format'
import type { Download as DownloadType, HistoryItem } from '@/types'

// Merge active (in-memory SSE) downloads with history (DB) entries,
// deduplicating by id so completed active downloads don't appear twice.
function mergeDownloads(
  active: Map<string, DownloadType>,
  history: HistoryItem[]
): (DownloadType | HistoryItem)[] {
  const activeArray = Array.from(active.values())
  const activeIds = new Set(activeArray.map((d) => d.id))
  const historyFiltered = history.filter((h) => !activeIds.has(h.id))
  return [...activeArray, ...historyFiltered]
}

type Section = 'all' | 'active' | 'done' | 'failed'

export function Downloads() {
  const { activeDownloads, cancelDownload, removeDownload } = useDownloadStore()
  const { playTrack } = usePlayerStore()

  const { data: history = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['download-history'],
    queryFn: () => getDownloadHistory(100),
    refetchInterval: 10_000,
  })

  const all = mergeDownloads(activeDownloads, history)

  const active = all.filter((d) => ['pending', 'downloading', 'converting'].includes(d.status))
  const done = all.filter((d) => d.status === 'done')
  const failed = all.filter((d) => d.status === 'error' || d.status === 'cancelled')

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex-none border-b-4 border-nb-black px-5 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-nb-black">Downloads</h2>
            <p className="mt-0.5 text-sm font-bold text-nb-black">
              {done.length} completed &middot; {active.length} active
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching || isLoading}
            aria-label="Refresh downloads"
            className="flex h-10 w-10 items-center justify-center rounded-nb border-3 border-nb-black shadow-nb hover:shadow-nb-lg btn-press text-nb-black transition-all focus:outline-none disabled:opacity-50"
          >
            <RefreshCw className={`h-5 w-5 ${isRefetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading && activeDownloads.size === 0 ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-text-tertiary" />
          </div>
        ) : all.length === 0 ? (
          <EmptyState
            title="No downloads yet"
            description="Use the Save button on any search result to download a track."
            action={
              <a
                href="/"
                className="rounded-nb border-3 border-nb-black px-4 py-2 text-sm font-bold text-nb-black shadow-nb transition-all hover:bg-nb-black hover:text-nb-white btn-press"
              >
                Search tracks
              </a>
            }
          />
        ) : (
          <div className="space-y-6 px-5 py-4">
            {/* Active */}
            {active.length > 0 && (
              <DownloadSection title="In progress" count={active.length}>
                {active.map((d) => (
                  <DownloadRow
                    key={d.id}
                    item={d}
                    onCancel={() => cancelDownload(d.id)}
                    onPlay={null}
                    onRemove={null}
                  />
                ))}
              </DownloadSection>
            )}

            {/* Completed */}
            {done.length > 0 && (
              <DownloadSection title="Completed" count={done.length}>
                {done.map((d) => (
                  <DownloadRow
                    key={d.id}
                    item={d}
                    onCancel={null}
                    onPlay={() =>
                      playTrack({
                        video_id: d.video_id,
                        title: d.title,
                        channel: d.channel,
                        thumbnail_url: d.thumbnail_url,
                        duration: d.duration,
                      })
                    }
                    onRemove={'id' in d ? () => removeDownload(d.id) : null}
                  />
                ))}
              </DownloadSection>
            )}

            {/* Failed / Cancelled */}
            {failed.length > 0 && (
              <DownloadSection title="Failed & Cancelled" count={failed.length}>
                {failed.map((d) => (
                  <DownloadRow
                    key={d.id}
                    item={d}
                    onCancel={null}
                    onPlay={null}
                    onRemove={'id' in d ? () => removeDownload(d.id) : null}
                  />
                ))}
              </DownloadSection>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function DownloadSection({
  title,
  count,
  children,
}: {
  title: string
  count: number
  children: React.ReactNode
}) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-nb-black">
        {title}{' '}
        <span className="ml-1 rounded-nb border-2 border-nb-black bg-nb-white px-2 py-0.5 text-xs tabular-nums font-bold text-nb-black shadow-nb">
          {count}
        </span>
      </h3>
      <div className="overflow-hidden rounded-nb border-3 border-nb-black shadow-nb bg-nb-white">
        <AnimatePresence initial={false}>
          {children}
        </AnimatePresence>
      </div>
    </section>
  )
}

function DownloadRow({
  item,
  onCancel,
  onPlay,
  onRemove,
}: {
  item: DownloadType | HistoryItem
  onCancel: (() => void) | null
  onPlay: (() => void) | null
  onRemove: (() => void) | null
}) {
  const isActive = ['pending', 'downloading', 'converting'].includes(item.status)
  const isDone = item.status === 'done'
  const isError = item.status === 'error'
  const isCancelled = item.status === 'cancelled'

  const progress = 'progress' in item ? item.progress : 0
  const speed = 'speed' in item ? item.speed : null
  const eta = 'eta' in item ? item.eta : null
  const errorMessage = 'error_message' in item ? item.error_message : null

  const statusIcon = isDone ? (
    <CheckCircle2 className="h-5 w-5 text-nb-black flex-shrink-0" />
  ) : isError ? (
    <AlertCircle className="h-5 w-5 text-nb-black flex-shrink-0" />
  ) : isCancelled ? (
    <X className="h-5 w-5 text-nb-black flex-shrink-0" />
  ) : (
    <Loader2 className="h-5 w-5 animate-spin text-nb-black flex-shrink-0" />
  )

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }}
      role={isDone ? "button" : undefined}
      tabIndex={isDone ? 0 : undefined}
      onClick={() => isDone && onPlay && onPlay()}
      onKeyDown={(e) => {
        if (isDone && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onPlay && onPlay()
        }
      }}
      className={`flex items-center gap-3 border-b-3 border-nb-black px-4 py-3 transition-colors last:border-b-0 ${
        isDone ? 'cursor-pointer hover:bg-nb-white focus:outline-none' : ''
      }`}
    >
      {/* Thumbnail */}
      <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-nb border-2 border-nb-black shadow-nb">
        <img
          src={item.thumbnail_url}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {statusIcon}
          <p className="truncate text-sm font-bold text-nb-black">{item.title}</p>
        </div>
        <div className="mt-0.5 flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-bold text-nb-black">{item.channel}</span>
          <span className="text-xs font-bold text-nb-black">&middot;</span>
          <span className="flex-shrink-0 text-xs font-bold text-nb-black">{formatDuration(item.duration)}</span>
          {'file_size' in item && item.file_size && (
            <>
              <span className="text-xs font-bold text-nb-black">&middot;</span>
              <span className="text-xs font-bold text-nb-black">{formatFileSize(item.file_size)}</span>
            </>
          )}
          <span className="hidden text-xs font-bold text-nb-black uppercase sm:inline">
            &middot; {item.format}
          </span>
        </div>

        {/* Progress bar for active downloads */}
        {isActive && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-nb border-2 border-nb-black bg-nb-white">
              <motion.div
                className="h-full bg-accent border-r-2 border-nb-black"
                style={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            <span className="w-8 flex-shrink-0 text-right text-xs tabular-nums font-bold text-nb-black">
              {progress.toFixed(0)}%
            </span>
            {speed && <span className="text-xs font-bold text-nb-black">{speed}</span>}
            {eta != null && eta > 0 && (
              <span className="text-xs font-bold text-nb-black">
                <Clock className="inline h-3 w-3 mr-0.5" />
                {eta}s
              </span>
            )}
          </div>
        )}

        {/* Error message */}
        {isError && errorMessage && (
          <p className="mt-1 truncate text-xs font-bold text-nb-black">{errorMessage}</p>
        )}

        {/* Completed time */}
        {(isDone || isCancelled) && (
          <p className="mt-0.5 text-xs font-bold text-nb-black">
            {'completed_at' in item && item.completed_at
              ? formatRelativeTime(item.completed_at)
              : formatRelativeTime(item.created_at)}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {isDone && (
          <SongActions 
            track={item} 
            showPlay={true}
            showDownload={false}
          />
        )}
        {isDone && (
          <a
            href={getFileUrl(item.id)}
            download
            aria-label={`Save ${item.title}`}
            title="Save to disk"
            className="flex h-9 w-9 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-white text-nb-black transition-all hover:bg-nb-black hover:text-nb-white shadow-nb hover:shadow-nb-lg btn-press focus:outline-none"
          >
            <FolderOpen className="h-4 w-4" />
          </a>
        )}
        {isActive && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label={`Cancel ${item.title}`}
            title="Cancel download"
            className="flex h-9 w-9 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-white text-nb-black transition-all hover:bg-nb-black hover:text-nb-white shadow-nb hover:shadow-nb-lg btn-press focus:outline-none"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {!isActive && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${item.title}`}
            title="Remove from list"
            className="flex h-9 w-9 items-center justify-center rounded-nb border-3 border-nb-black bg-nb-white text-nb-black transition-all hover:bg-nb-black hover:text-nb-white shadow-nb hover:shadow-nb-lg btn-press focus:outline-none"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </motion.div>
  )
}
