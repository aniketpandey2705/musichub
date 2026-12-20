import { ListMusic, Play, Loader2 } from 'lucide-react'
import { getHighResImageUrl } from '../utils/format'

interface Props {
  eyebrow: string
  title: string
  subtitle: string
  imageUrl?: string | null
  showPlayBadge?: boolean
  isLoading?: boolean
  onPress: () => void
  className?: string
}

export function FeatureGlassCard({
  eyebrow,
  title,
  subtitle,
  imageUrl,
  showPlayBadge = false,
  isLoading = false,
  onPress,
  className = 'w-[172px] h-[218px]',
}: Props) {
  const img = getHighResImageUrl(imageUrl)

  return (
    <button
      type="button"
      onClick={onPress}
      disabled={isLoading}
      className={`group relative flex-shrink-0 flex flex-col justify-end text-left rounded-[18px] overflow-hidden bg-white/[0.04] border border-white/[0.09] active:scale-[0.97] transition-transform duration-200 ${className}`}
    >
      {img ? (
        <img
          src={img}
          alt={title}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center pb-12 bg-white/[0.03]">
          <ListMusic className="h-9 w-9 text-white/20" />
        </div>
      )}

      {/* True CSS Diffused Bottom-Up Blur Glass */}
      <div
        className="absolute inset-x-0 bottom-0 h-[58%] pointer-events-none"
        style={{
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          maskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 45%, rgba(0,0,0,0.4) 74%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 45%, rgba(0,0,0,0.4) 74%, rgba(0,0,0,0) 100%)',
        }}
      />

      {/* Diffused contrast scrim */}
      <div
        className="absolute inset-x-0 bottom-0 h-[62%] pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(6,6,10,0.92) 0%, rgba(6,6,10,0.58) 48%, rgba(6,6,10,0.16) 78%, transparent 100%)',
        }}
      />

      {showPlayBadge && (
        <div className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center shadow-lg">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5 fill-current" />
          )}
        </div>
      )}

      <div className="relative z-10 px-3.5 pb-3 pt-5 w-full min-w-0">
        <span className="block text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-white/55 truncate">
          {eyebrow}
        </span>
        <p className="text-[14px] font-bold text-white truncate mt-0.5">{title}</p>
        <p className="text-[11px] font-medium text-white/65 truncate mt-0.5">{subtitle}</p>
      </div>
    </button>
  )
}
