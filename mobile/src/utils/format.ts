export function formatDuration(seconds: number | undefined | null): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${m}:${String(rem).padStart(2, '0')}`
}

export function getHighResImageUrl(url: string | null | undefined): string {
  if (!url) return ''
  let fixed = url
  if (fixed.includes('googleusercontent.com') && fixed.includes('=')) {
    fixed = fixed.split('=')[0] + '=s1080'
  } else if (fixed.includes('ytimg.com') || fixed.includes('img.youtube.com')) {
    fixed = fixed
      .replace('hqdefault.jpg', 'maxresdefault.jpg')
      .replace('mqdefault.jpg', 'maxresdefault.jpg')
      .replace('default.jpg', 'maxresdefault.jpg')
  }
  return fixed
}
