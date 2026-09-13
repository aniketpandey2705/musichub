import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { useDownloadStore } from '@/stores/downloadStore'
import { formatFileSize, formatETA } from '@/utils/format'
import { useToastStore } from '@/stores/toastStore'
import type { Download } from '@/types'
import { getProxyImageUrl } from '@/utils/image'

/**
 * Floating download progress toasts — shows only in-progress downloads.
 * Completed / failed / cancelled items are auto-dismissed after a short delay
 * and a toast is pushed instead, pointing the user to the Downloads page.
 */
export function DownloadQueue() {
  const { activeDownloads, cancelDownload, removeDownload } = useDownloadStore()
  const pushToast = useToastStore((s) => s.pushToast)
  const dismissedRef = useRef<Set<string>>(new Set())

  // Auto-dismiss finished items: push a toast then remove from active map
  useEffect(() => {
    activeDownloads.forEach((dl) => {
      if (['done', 'error', 'cancelled'].includes(dl.status) && !dismissedRef.current.has(dl.id)) {
        dismissedRef.current.add(dl.id)
        const delay = dl.status === 'done' ? 2200 : 0
        window.setTimeout(() => {
          if (dl.status === 'done') {
            pushToast('success', `"${dl.title}" downloaded successfully.`)
          } else if (dl.status === 'error') {
            pushToast('error', dl.error_message ?? `Failed to download "${dl.title}".`)
          }
          removeDownload(dl.id)
        }, delay)
      }
    })
  }, [activeDownloads, pushToast, removeDownload])

  // Only render items that are still active
  const active = Array.from(activeDownloads.values()).filter(
    (d) => d.status === 'pending' || d.status === 'downloading' || d.status === 'converting'
  )

  if (active.length === 0) return null

  return (
    <div className="fixed bottom-[132px] right-3 z-30 w-[calc(100vw-24px)] max-w-80 space-y-2 md:bottom-[88px] md:right-4">
      <AnimatePresence>
        {active.map((dl) => (
          <DownloadItem key={dl.id} dl={dl} onCancel={() => cancelDownload(dl.id)} />
        ))}
      </AnimatePresence>
    </div>
  )
}

function DownloadItem({ dl, onCancel }: { dl: Download; onCancel: () => void }) {
  const statusLabel =
    dl.status === 'pending'
      ? 'Waiting…'
      : dl.status === 'converting'
        ? 'Converting…'
        : `${dl.progress.toFixed(0)}%`

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="rounded-nb-xl border-4 border-nb-black bg-nb-white p-3 shadow-nb-lg"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-2.5">
        <img
          src={getProxyImageUrl(dl.thumbnail_url)}
          alt=""
          className="h-10 w-10 flex-shrink-0 rounded-nb border-2 border-nb-black shadow-nb bg-nb-white object-cover"
          onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-nb-black">{dl.title}</p>
          <p className="truncate text-xs font-bold text-nb-black">{dl.channel} &middot; {dl.format.toUpperCase()}</p>

          {/* Progress bar */}
          <div className="mt-1.5 h-2 overflow-hidden rounded-nb border-2 border-nb-black bg-nb-white">
            <motion.div
              className="h-full bg-accent border-r-2 border-nb-black"
              style={{ width: `${dl.status === 'converting' ? 99 : dl.progress}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>

          <div className="mt-1 flex min-w-0 items-center gap-2">
            <span className="text-xs font-bold text-nb-black">{statusLabel}</span>
            {dl.speed && dl.status === 'downloading' && (
              <span className="text-xs font-bold text-nb-black">{dl.speed}</span>
            )}
            {dl.eta != null && dl.eta > 0 && dl.status === 'downloading' && (
              <span className="text-xs font-bold text-nb-black">&middot; {formatETA(dl.eta)}</span>
            )}
            {dl.file_size && (
              <span className="text-xs font-bold text-nb-black">&middot; {formatFileSize(dl.file_size)}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label={`Cancel download: ${dl.title}`}
          className="flex-shrink-0 rounded-nb p-1 border-3 border-transparent text-nb-black transition-all hover:border-nb-black hover:bg-nb-black hover:text-nb-white focus:outline-none"
          title="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  )
}
