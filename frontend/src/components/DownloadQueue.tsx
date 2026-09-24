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
      initial={{ opacity: 0, y: 15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      className="rounded-2xl border border-white/10 bg-bg-sheet/80 backdrop-blur-3xl p-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.8)] relative overflow-hidden"
      role="status"
      aria-live="polite"
    >
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent pointer-events-none" />
      <div className="flex items-start gap-3 relative z-10">
        <div className="h-[46px] w-[46px] flex-shrink-0 rounded-[14px] overflow-hidden shadow-lg border border-white/10 bg-white/5 relative">
          <img
            src={getProxyImageUrl(dl.thumbnail_url)}
            alt=""
            className="h-full w-full object-cover"
            onError={(e) => { ;(e.target as HTMLImageElement).style.display = 'none' }}
          />
          <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-[14px]" />
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="truncate text-[14px] font-bold text-white leading-tight">{dl.title}</p>
          <p className="truncate text-[11px] font-semibold text-white/50 mt-0.5">{dl.channel} &middot; {dl.format.toUpperCase()}</p>

          {/* Progress bar */}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/40 shadow-inner">
            <motion.div
              className="h-full bg-accent shadow-[0_0_10px_rgba(255,45,85,0.5)]"
              style={{ width: `${dl.status === 'converting' ? 99 : dl.progress}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>

          <div className="mt-2 flex min-w-0 items-center gap-2">
            <span className="text-[11px] font-bold text-white/70">{statusLabel}</span>
            {dl.speed && dl.status === 'downloading' && (
              <span className="text-[11px] font-bold text-white/40">{dl.speed}</span>
            )}
            {dl.eta != null && dl.eta > 0 && dl.status === 'downloading' && (
              <span className="text-[11px] font-bold text-white/40">&middot; {formatETA(dl.eta)}</span>
            )}
            {dl.file_size && (
              <span className="text-[11px] font-bold text-white/40">&middot; {formatFileSize(dl.file_size)}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label={`Cancel download: ${dl.title}`}
          className="flex-shrink-0 rounded-full p-1.5 text-white/30 transition-all hover:bg-white/10 hover:text-white focus:outline-none btn-press -mr-1 -mt-1"
          title="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  )
}
