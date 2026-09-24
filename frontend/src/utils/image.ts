import { baseURL } from '@/api/client'

export function getProxyImageUrl(url: string | null | undefined): string {
  if (!url) return ''
  
  let fixedUrl = url

  // Only proxy youtube image urls to avoid rate limiting
  if (fixedUrl.includes('googleusercontent.com') || fixedUrl.includes('ytimg.com')) {
    return `${baseURL}/proxy/image?url=${encodeURIComponent(fixedUrl)}`
  }
  
  return fixedUrl;
}

import { useState, useEffect } from 'react'

export async function cacheImageToDisk(videoId: string, url: string) {
  if (typeof window !== 'undefined' && window.electronAPI) {
    try {
      await window.electronAPI.cacheImage(videoId, url);
    } catch (e) {
      console.error('Failed to cache image to disk', e);
    }
  }
}

export async function getCachedImageFromDisk(videoId: string | undefined): Promise<string | null> {
  if (typeof window !== 'undefined' && window.electronAPI && videoId) {
    try {
      return await window.electronAPI.getCachedImage(videoId);
    } catch (e) {
      return null;
    }
  }
  return null;
}

export function useCachedImage(videoId: string | undefined, originalUrl: string | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!videoId) {
      setUrl(undefined);
      return;
    }
    
    let isMounted = true;
    getCachedImageFromDisk(videoId).then(cachedPath => {
      if (!isMounted) return;
      if (cachedPath) {
        setUrl(cachedPath);
      } else {
        setUrl(originalUrl ? (originalUrl.includes('default.jpg') ? originalUrl : getProxyImageUrl(originalUrl)) : undefined);
      }
    });

    return () => { isMounted = false; };
  }, [videoId, originalUrl]);

  return url;
}
