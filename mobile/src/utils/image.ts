export function getHighResImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  
  let fixedUrl = url;
  
  if (fixedUrl.includes('googleusercontent.com') && fixedUrl.includes('=')) {
    // Replace with =s1080 to request a high-res image
    fixedUrl = fixedUrl.split('=')[0] + '=s1080';
  } else if (fixedUrl.includes('ytimg.com') || fixedUrl.includes('img.youtube.com')) {
    // Attempt to upgrade ytimg thumbnails to maxresdefault for higher quality
    fixedUrl = fixedUrl.replace('hqdefault.jpg', 'maxresdefault.jpg')
                       .replace('mqdefault.jpg', 'maxresdefault.jpg')
                       .replace('default.jpg', 'maxresdefault.jpg');
  }
  
  return fixedUrl;
}
