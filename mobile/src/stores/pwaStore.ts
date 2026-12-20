import { create } from 'zustand'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PwaState {
  deferredPrompt: BeforeInstallPromptEvent | null
  isInstalled: boolean
  setDeferredPrompt: (e: BeforeInstallPromptEvent | null) => void
  setInstalled: (v: boolean) => void
  installApp: () => Promise<boolean>
}

export const usePwaStore = create<PwaState>((set, get) => ({
  deferredPrompt: null,
  isInstalled:
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true),
  setDeferredPrompt: (deferredPrompt) => set({ deferredPrompt }),
  setInstalled: (isInstalled) => set({ isInstalled }),
  installApp: async () => {
    const promptEvent = get().deferredPrompt
    if (!promptEvent) return false
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    set({ deferredPrompt: null })
    if (choice.outcome === 'accepted') {
      set({ isInstalled: true })
      return true
    }
    return false
  },
}))
