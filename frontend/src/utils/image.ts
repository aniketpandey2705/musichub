import { baseURL } from '@/api/client'

export function getProxyImageUrl(url: string | null | undefined): string {
  if (!url) return ''
  
  let fixedUrl = url
  // Replace backend sizing padding with =s1080 to request a high-res image that preserves original aspect ratio.
  // This prevents the Google image server from applying white letterbox padding, allowing CSS object-cover to work.
  if (fixedUrl.includes('googleusercontent.com') && fixedUrl.includes('=')) {
    fixedUrl = fixedUrl.split('=')[0] + '=s1080'
  }

  // If we are in electron, we don't need the proxy for images
  if (typeof window !== 'undefined' && (window as any).electronAPI) {
    return fixedUrl
  }
  
  // Only proxy youtube image urls to avoid rate limiting
  if (fixedUrl.includes('googleusercontent.com') || fixedUrl.includes('ytimg.com')) {
    return `${baseURL}/proxy/image?url=${encodeURIComponent(fixedUrl)}`
  }
  
  return fixedUrl
}
