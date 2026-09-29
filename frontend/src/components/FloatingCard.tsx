import React from 'react';
import { Play, Disc3, ListMusic } from 'lucide-react';
import { getProxyImageUrl } from '@/utils/image';

interface FloatingCardProps {
  title: string;
  subtitle: string;
  label: string;
  imageUrl?: string;
  onClick: () => void;
  isLoading?: boolean;
  fallbackIcon?: React.ReactNode;
}

export function FloatingCard({
  title,
  subtitle,
  label,
  imageUrl,
  onClick,
  isLoading,
  fallbackIcon
}: FloatingCardProps) {
  return (
    <div className=\
flex
flex-col
gap-2\>
      <span className=\text-[11px]
font-bold
text-text-secondary
uppercase
tracking-widest
pl-1
flex
items-center
gap-1.5\>
        {label}
      </span>
      <button
        className=\flex-shrink-0
relative
overflow-hidden
text-left
btn-press
group/hero
flex
flex-col
shadow-float
mb-4\
        style={{ width: '260px', height: '320px', borderRadius: '20px' }}
        onClick={onClick}
        disabled={isLoading}
        aria-label={\Play \\}
      >
        {/* Full Image Background */}
        <div className=\absolute
inset-0
w-full
h-full
overflow-hidden
bg-white/[0.04]\>
          {imageUrl ? (
            <img
              src={getProxyImageUrl(imageUrl)}
              alt={title}
              className=\w-full
h-full
object-cover
transition-transform
duration-700
group-hover/hero:scale-105\
            />
          ) : (
            <div className=\w-full
h-full
bg-white/5
flex
items-center
justify-center\>
              {fallbackIcon || <ListMusic className=\h-10
w-10
text-white/20\ />}
            </div>
          )}
        </div>
        
        {/* Top Right Apple Music Logo */}
        <div className=\absolute
top-4
right-4
z-10
flex
items-center
gap-1
opacity-90
drop-shadow-md\>
          <span className=\text-[11px]
font-bold
text-white
tracking-tighter\>MusicHub</span>
        </div>
        
        {/* Gradient for text legibility */}
        <div className=\absolute
inset-0
bg-gradient-to-t
from-black/80
via-black/20
to-transparent
pointer-events-none\ />
        
        {/* Text/Bottom Section */}
        <div className=\absolute
bottom-0
left-0
right-0
p-5
flex
flex-col
justify-end
min-h-[40%]\>
          <h2 className=\text-[28px]
font-bold
text-white
leading-tight
drop-shadow-md
mb-1\>
            {title}
          </h2>
          <p className=\text-[12px]
font-semibold
text-white/80
line-clamp-2
leading-relaxed
drop-shadow-sm\>
            {subtitle}
          </p>
        </div>
        
        {/* Hover Play Button Overlay */}
        <div className=\absolute
inset-0
bg-black/40
opacity-0
group-hover/hero:opacity-100
transition-opacity
duration-300
flex
items-center
justify-center\>
          <div className=\w-14
h-14
rounded-full
bg-white/20
backdrop-blur-md
border
border-white/30
text-white
flex
items-center
justify-center
shadow-lg
transform
translate-y-2
group-hover/hero:translate-y-0
transition-all
duration-300\>
            {isLoading ? (
              <Disc3 className=\h-6
w-6
animate-spin-slow
text-accent\ />
            ) : (
              <Play className=\h-6
w-6
fill-current
ml-1\ />
            )}
          </div>
        </div>
      </button>
    </div>
  );
}
