import { useState } from 'react'
import { Download, Copy, X, Check } from 'lucide-react'
import type { ProfileSong } from '@/api/auth'
import type { TopArtist } from '@/api/history'
import { getProxyImageUrl } from '@/utils/image'
import { useToastStore } from '@/stores/toastStore'

interface ShareProfileCardModalProps {
  isOpen: boolean
  onClose: () => void
  name: string
  username: string
  bio: string
  avatarUrl: string
  userInitial: string
  profileSong: ProfileSong | null
  songTheme: { primary: string; secondary: string; glow: string }
  stats: {
    listenTimeLabel: string
    likedCount: number
    playlistsCount: number
    songsPlayedCount: number
  }
  topArtists: TopArtist[]
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null

  const decodeImg = (imgSrc: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image()
      if (!imgSrc.startsWith('data:') && !imgSrc.startsWith('blob:')) {
        img.crossOrigin = 'anonymous'
      }
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = imgSrc
    })

  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return decodeImg(src)
  }

  // Fetch as blob first so the canvas is never tainted by cross-origin redirects
  try {
    const res = await fetch(src, { mode: 'cors' })
    if (res.ok) {
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const img = await decodeImg(objectUrl)
      URL.revokeObjectURL(objectUrl)
      if (img) return img
    }
  } catch {
    // Fall back to direct Image load below
  }

  return decodeImg(src)
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Failed to read blob'))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'))
    reader.readAsDataURL(blob)
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function ShareProfileCardModal({
  isOpen,
  onClose,
  name,
  username,
  bio,
  avatarUrl,
  userInitial,
  profileSong,
  songTheme,
  stats,
  topArtists,
}: ShareProfileCardModalProps) {
  const pushToast = useToastStore((s) => s.pushToast)
  const [isExporting, setIsExporting] = useState(false)
  const [copied, setCopied] = useState(false)

  if (!isOpen) return null

  const renderCardBlob = async (): Promise<Blob | null> => {
    const W = 880
    const H = 980
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Clip whole card
    ctx.save()
    drawRoundedRect(ctx, 0, 0, W, H, 44)
    ctx.clip()

    // Base deep canvas
    ctx.fillStyle = '#07070a'
    ctx.fillRect(0, 0, W, H)

    // Load images in parallel
    const [avatarImg, songImg] = await Promise.all([
      avatarUrl ? loadImage(avatarUrl.startsWith('data:') ? avatarUrl : getProxyImageUrl(avatarUrl)) : Promise.resolve(null),
      profileSong?.thumbnail_url ? loadImage(getProxyImageUrl(profileSong.thumbnail_url)) : Promise.resolve(null),
    ])

    // Soft blurred album art backdrop wash
    if (songImg) {
      ctx.save()
      ctx.globalAlpha = 0.24
      ctx.filter = 'blur(64px) saturate(160%)'
      ctx.drawImage(songImg, -80, -80, W + 160, H + 160)
      ctx.restore()
    }

    // Flowing diffused song-color clouds
    const c1 = ctx.createRadialGradient(140, 140, 10, 140, 140, 560)
    c1.addColorStop(0, `${songTheme.primary}88`)
    c1.addColorStop(0.5, `${songTheme.primary}30`)
    c1.addColorStop(1, 'transparent')
    ctx.fillStyle = c1
    ctx.fillRect(0, 0, W, H)

    const c2 = ctx.createRadialGradient(W - 120, H * 0.55, 10, W - 120, H * 0.55, 540)
    c2.addColorStop(0, `${songTheme.secondary}70`)
    c2.addColorStop(0.55, `${songTheme.secondary}26`)
    c2.addColorStop(1, 'transparent')
    ctx.fillStyle = c2
    ctx.fillRect(0, 0, W, H)

    const c3 = ctx.createRadialGradient(W * 0.35, H - 100, 10, W * 0.35, H - 100, 480)
    c3.addColorStop(0, `${songTheme.primary}44`)
    c3.addColorStop(1, 'transparent')
    ctx.fillStyle = c3
    ctx.fillRect(0, 0, W, H)

    // Smooth dark vignette for effortless legibility
    const vig = ctx.createLinearGradient(0, 0, 0, H)
    vig.addColorStop(0, 'rgba(7,7,10,0.22)')
    vig.addColorStop(0.55, 'rgba(7,7,10,0.48)')
    vig.addColorStop(1, 'rgba(7,7,10,0.78)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, W, H)

    // Avatar
    const avX = 68
    const avY = 72
    const avR = 54
    ctx.save()
    ctx.beginPath()
    ctx.arc(avX + avR, avY + avR, avR, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()
    if (avatarImg) {
      ctx.drawImage(avatarImg, avX, avY, avR * 2, avR * 2)
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'
      ctx.fillRect(avX, avY, avR * 2, avR * 2)
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 42px Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(userInitial, avX + avR, avY + avR + 2)
    }
    ctx.restore()

    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(avX + avR, avY + avR, avR, 0, Math.PI * 2)
    ctx.stroke()

    // Name, @username, Bio
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 42px Inter, system-ui, sans-serif'
    ctx.fillText(name, 202, 120, W - 268)

    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.font = '500 22px Inter, system-ui, sans-serif'
    ctx.fillText(`@${username}`, 202, 154, W - 268)

    if (bio.trim()) {
      ctx.fillStyle = 'rgba(255,255,255,0.78)'
      ctx.font = '400 22px Inter, system-ui, sans-serif'
      ctx.fillText(bio.trim(), 68, 238, W - 136)
    }

    // Flowing Stats Row (no boxes!)
    const statItems = [
      { label: 'LISTEN TIME', value: stats.listenTimeLabel },
      { label: 'LIKED SONGS', value: String(stats.likedCount) },
      { label: 'PLAYLISTS', value: String(stats.playlistsCount) },
      { label: 'SONGS PLAYED', value: stats.songsPlayedCount.toLocaleString() },
    ]
    const statsY = bio.trim() ? 336 : 296
    const colW = (W - 136) / 2

    statItems.forEach((st, idx) => {
      const col = idx % 2
      const row = Math.floor(idx / 2)
      const sx = 68 + col * colW
      const sy = statsY + row * 126

      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 46px Inter, system-ui, sans-serif'
      ctx.fillText(st.value, sx, sy)

      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.font = '600 15px Inter, system-ui, sans-serif'
      ctx.fillText(st.label, sx, sy + 32)
    })

    // Subtle hairline divider
    const divY = statsY + 236
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(68, divY)
    ctx.lineTo(W - 68, divY)
    ctx.stroke()

    // Chosen Song (borderless flowing strip)
    const songY = divY + 42
    if (profileSong) {
      if (songImg) {
        ctx.save()
        drawRoundedRect(ctx, 68, songY, 108, 108, 18)
        ctx.clip()
        ctx.drawImage(songImg, 68, songY, 108, 108)
        ctx.restore()
      }

      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 30px Inter, system-ui, sans-serif'
      ctx.fillText(profileSong.title, 200, songY + 48, W - 268)

      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      ctx.font = '500 22px Inter, system-ui, sans-serif'
      ctx.fillText(profileSong.channel, 200, songY + 84, W - 268)
    }

    // Top Artists
    const artistY = songY + (profileSong ? 168 : 16)
    if (topArtists.length > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.48)'
      ctx.font = 'bold 14px Inter, system-ui, sans-serif'
      ctx.fillText('TOP ARTISTS', 68, artistY)

      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.font = '600 22px Inter, system-ui, sans-serif'
      const artistsLine = topArtists
        .slice(0, 4)
        .map((a) => a.artist)
        .join('  ·  ')
      ctx.fillText(artistsLine, 68, artistY + 38, W - 136)
    }

    // Footer brand
    ctx.fillStyle = 'rgba(255,255,255,0.38)'
    ctx.font = 'bold 15px Inter, system-ui, sans-serif'
    ctx.fillText('AUDIXEL', 68, H - 44)

    ctx.restore()
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  }

  const handleDownload = async () => {
    setIsExporting(true)
    try {
      const blob = await renderCardBlob()
      if (!blob) throw new Error('Failed to generate card')
      const fileName = `audixel-profile-${username || 'card'}.png`

      if (window.electronAPI?.saveImageFile) {
        const dataUrl = await blobToDataUrl(blob)
        const res = await window.electronAPI.saveImageFile(dataUrl, fileName)
        if (res?.canceled) return
        if (!res?.success) throw new Error(res?.error || 'Failed to save card')
        pushToast('success', 'Profile card saved!')
        return
      }

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      pushToast('success', 'Profile card downloaded!')
    } catch {
      pushToast('error', 'Could not export profile card.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleCopy = async () => {
    setIsExporting(true)
    try {
      const blob = await renderCardBlob()
      if (blob && window.electronAPI?.copyImageToClipboard) {
        const dataUrl = await blobToDataUrl(blob)
        const res = await window.electronAPI.copyImageToClipboard(dataUrl)
        if (res?.success) {
          setCopied(true)
          pushToast('success', 'Song-themed profile card copied!')
          setTimeout(() => setCopied(false), 2000)
          return
        }
      }
      if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setCopied(true)
        pushToast('success', 'Song-themed profile card copied!')
        setTimeout(() => setCopied(false), 2000)
        return
      }
      const summary = `${name} (@${username}) — ${stats.listenTimeLabel} listened · ${stats.likedCount} liked songs · ${stats.playlistsCount} playlists${profileSong ? ` · ${profileSong.title} — ${profileSong.channel}` : ''}`
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      pushToast('success', 'Profile stats copied to clipboard!')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      pushToast('error', 'Failed to copy profile card.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[24px] bg-[#0a0a0c] border border-white/10 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#ffffff]">Share Profile Card</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/50 hover:text-[#ffffff] hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Flowing Song-Themed Share Card Preview (No inner boxes) */}
        <div className="relative overflow-hidden rounded-[22px] p-6 border border-white/15 bg-[#07070a] space-y-6">
          {/* Diffused Song Color Layers */}
          {profileSong?.thumbnail_url && (
            <img
              src={getProxyImageUrl(profileSong.thumbnail_url)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 blur-3xl scale-150"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -left-16 w-72 h-72 rounded-full blur-[72px] opacity-65"
            style={{ backgroundColor: songTheme.primary }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -right-12 w-72 h-72 rounded-full blur-[80px] opacity-55"
            style={{ backgroundColor: songTheme.secondary }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-black/45 to-black/75"
          />

          <div className="relative z-10 space-y-6">
            {/* Identity */}
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-full overflow-hidden border border-white/25 flex-shrink-0 bg-white/10 flex items-center justify-center shadow-lg">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl font-bold text-[#ffffff]">{userInitial}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold text-[#ffffff] truncate">{name}</p>
                <p className="text-xs text-white/65 truncate">@{username}</p>
              </div>
            </div>

            {bio.trim() && (
              <p className="text-xs text-white/80 line-clamp-2 leading-relaxed">{bio.trim()}</p>
            )}

            {/* Flowing Stats (No boxes) */}
            <div className="grid grid-cols-2 gap-y-5 gap-x-6">
              <div>
                <p className="text-2xl font-bold text-[#ffffff] tabular-nums leading-none">{stats.listenTimeLabel}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55 mt-1.5">Listen Time</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#ffffff] tabular-nums leading-none">{stats.likedCount}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55 mt-1.5">Liked Songs</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#ffffff] tabular-nums leading-none">{stats.playlistsCount}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55 mt-1.5">Playlists</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#ffffff] tabular-nums leading-none">{stats.songsPlayedCount.toLocaleString()}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/55 mt-1.5">Songs Played</p>
              </div>
            </div>

            {/* Borderless Signature Song */}
            {profileSong && (
              <div className="pt-4 border-t border-white/15 flex items-center gap-3.5">
                <img
                  src={getProxyImageUrl(profileSong.thumbnail_url)}
                  alt={profileSong.title}
                  className="w-12 h-12 rounded-[10px] object-cover flex-shrink-0 shadow-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#ffffff] truncate">{profileSong.title}</p>
                  <p className="text-xs text-white/65 truncate mt-0.5">{profileSong.channel}</p>
                </div>
              </div>
            )}

            {/* Top Artists */}
            {topArtists.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1.5">Top Artists</p>
                <p className="text-xs font-medium text-white/90 truncate">
                  {topArtists.slice(0, 4).map((a) => a.artist).join('  ·  ')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            disabled={isExporting}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-[10px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-[#ffffff] transition-colors disabled:opacity-50"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy card'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isExporting}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-[10px] bg-[#FF2D55] hover:bg-[#FF2D55]/90 text-xs font-bold text-[#ffffff] transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </button>
        </div>
      </div>
    </div>
  )
}
