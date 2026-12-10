import type React from 'react'
import { create } from 'zustand'
import type { TrackPalette } from '@/types'

export interface ContextMenuTrack {
  video_id: string
  title: string
  channel: string
  thumbnail_url: string
  duration: number
  palette?: TrackPalette | null
}

interface SongContextMenuState {
  isOpen: boolean
  x: number
  y: number
  track: ContextMenuTrack | null
  playlistModalTrack: ContextMenuTrack | null
  openMenu: (e: React.MouseEvent, track: ContextMenuTrack) => void
  closeMenu: () => void
  openPlaylistModal: (track: ContextMenuTrack) => void
  closePlaylistModal: () => void
}

export const useSongContextMenuStore = create<SongContextMenuState>((set) => ({
  isOpen: false,
  x: 0,
  y: 0,
  track: null,
  playlistModalTrack: null,

  openMenu: (e, track) => {
    e.preventDefault()
    e.stopPropagation()
    set({
      isOpen: true,
      x: e.clientX,
      y: e.clientY,
      track,
    })
  },

  closeMenu: () => set({ isOpen: false }),

  openPlaylistModal: (track) => set({ playlistModalTrack: track, isOpen: false }),

  closePlaylistModal: () => set({ playlistModalTrack: null }),
}))
