import { create } from 'zustand'
import { playUiSound } from '@/utils/soundEffects'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: string
  kind: ToastKind
  message: string
}

interface ToastStore {
  toasts: Toast[]
  pushToast: (kind: ToastKind, message: string) => void
  dismissToast: (id: string) => void
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  pushToast: (kind, message) => {
    if (kind === 'success') playUiSound('success')
    else if (kind === 'error') playUiSound('error')
    else playUiSound('tap')
    const id = crypto.randomUUID()
    set((s) => ({ toasts: [{ id, kind, message }, ...s.toasts] }))
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) }))
    }, 4200)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) })),
}))
