interface Window {
  electronAPI: {
    getStreamUrl: (videoId: string) => Promise<string | null>
    downloadAudio: (videoId: string, title: string) => Promise<{ success: boolean; error?: string }>
  }
}
