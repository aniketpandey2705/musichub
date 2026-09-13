export function getProxyImageUrl(url: string | null | undefined): string {
  if (!url) return ''
  
  // If we are in electron, we don't need the proxy for images
  if (typeof window !== 'undefined' && (window as any).electronAPI) {
    return url
  }
  
  // Only proxy youtube image urls to avoid rate limiting
  if (url.includes('googleusercontent.com') || url.includes('ytimg.com')) {
    return `/api/v1/proxy/image?url=${encodeURIComponent(url)}`
  }
  
  return url
}
