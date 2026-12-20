const SOUND_ENABLED_KEY = 'audixel_ui_sounds_enabled'

export type UiSoundName =
  | 'tap'
  | 'toggleOn'
  | 'toggleOff'
  | 'play'
  | 'pause'
  | 'next'
  | 'prev'
  | 'chime'
  | 'like'
  | 'unlike'
  | 'send'
  | 'open'
  | 'close'
  | 'step'
  | 'success'
  | 'error'

let ctx: AudioContext | null = null
let cachedEnabled: boolean | null = null

export function getSoundEffectsEnabled(): boolean {
  if (cachedEnabled !== null) return cachedEnabled
  try {
    const raw = localStorage.getItem(SOUND_ENABLED_KEY)
    cachedEnabled = raw === null ? true : raw !== 'false'
  } catch {
    cachedEnabled = true
  }
  return cachedEnabled
}

export function setSoundEffectsEnabled(enabled: boolean): void {
  cachedEnabled = enabled
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, String(enabled))
  } catch {}
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function tone(
  audioCtx: AudioContext,
  opts: {
    type?: OscillatorType
    startFreq: number
    endFreq?: number
    duration: number
    gain: number
    delay?: number
    filterFreq?: number
  },
) {
  const now = audioCtx.currentTime + (opts.delay ?? 0)
  const osc = audioCtx.createOscillator()
  const gainNode = audioCtx.createGain()

  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(opts.startFreq, now)
  if (opts.endFreq && opts.endFreq !== opts.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration)
  }

  gainNode.gain.setValueAtTime(0.0001, now)
  gainNode.gain.linearRampToValueAtTime(opts.gain, now + 0.004)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration)

  if (opts.filterFreq) {
    const filter = audioCtx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(opts.filterFreq, now)
    osc.connect(filter)
    filter.connect(gainNode)
  } else {
    osc.connect(gainNode)
  }

  gainNode.connect(audioCtx.destination)
  osc.start(now)
  osc.stop(now + opts.duration + 0.01)
}

/**
 * Plays a subtle, low-latency synthesized tactile UI sound.
 * Uses pure Web Audio API (no external files, zero conflict with audioAnalyser).
 */
export function playUiSound(name: UiSoundName): void {
  if (!getSoundEffectsEnabled()) return
  try {
    const audioCtx = getContext()
    if (!audioCtx) return

    switch (name) {
      case 'tap':
        tone(audioCtx, { type: 'triangle', startFreq: 520, endFreq: 280, duration: 0.028, gain: 0.055, filterFreq: 1600 })
        break
      case 'step':
        tone(audioCtx, { type: 'sine', startFreq: 740, endFreq: 560, duration: 0.022, gain: 0.045, filterFreq: 2000 })
        break
      case 'toggleOn':
        tone(audioCtx, { type: 'sine', startFreq: 420, endFreq: 720, duration: 0.045, gain: 0.07 })
        break
      case 'toggleOff':
        tone(audioCtx, { type: 'sine', startFreq: 620, endFreq: 340, duration: 0.045, gain: 0.06 })
        break
      case 'play':
        tone(audioCtx, { type: 'sine', startFreq: 330, endFreq: 520, duration: 0.065, gain: 0.08, filterFreq: 1800 })
        break
      case 'pause':
        tone(audioCtx, { type: 'sine', startFreq: 440, endFreq: 260, duration: 0.06, gain: 0.07, filterFreq: 1400 })
        break
      case 'next':
        tone(audioCtx, { type: 'triangle', startFreq: 460, endFreq: 760, duration: 0.055, gain: 0.065, filterFreq: 2200 })
        break
      case 'prev':
        tone(audioCtx, { type: 'triangle', startFreq: 640, endFreq: 380, duration: 0.055, gain: 0.065, filterFreq: 1800 })
        break
      case 'chime':
        tone(audioCtx, { type: 'sine', startFreq: 587.33, endFreq: 880, duration: 0.09, gain: 0.055, filterFreq: 2600 })
        break
      case 'like':
        tone(audioCtx, { type: 'sine', startFreq: 523.25, duration: 0.065, gain: 0.065 })
        tone(audioCtx, { type: 'sine', startFreq: 783.99, duration: 0.09, gain: 0.07, delay: 0.045 })
        break
      case 'unlike':
        tone(audioCtx, { type: 'sine', startFreq: 480, endFreq: 300, duration: 0.06, gain: 0.055 })
        break
      case 'send':
        tone(audioCtx, { type: 'sine', startFreq: 480, endFreq: 960, duration: 0.055, gain: 0.07, filterFreq: 2400 })
        break
      case 'open':
        tone(audioCtx, { type: 'sine', startFreq: 300, endFreq: 560, duration: 0.07, gain: 0.055, filterFreq: 1600 })
        break
      case 'close':
        tone(audioCtx, { type: 'sine', startFreq: 500, endFreq: 260, duration: 0.065, gain: 0.05, filterFreq: 1400 })
        break
      case 'success':
        tone(audioCtx, { type: 'sine', startFreq: 587.33, duration: 0.06, gain: 0.05 })
        tone(audioCtx, { type: 'sine', startFreq: 880, duration: 0.1, gain: 0.055, delay: 0.05 })
        break
      case 'error':
        tone(audioCtx, { type: 'triangle', startFreq: 220, endFreq: 160, duration: 0.08, gain: 0.065, filterFreq: 900 })
        tone(audioCtx, { type: 'triangle', startFreq: 185, endFreq: 130, duration: 0.09, gain: 0.06, delay: 0.085, filterFreq: 900 })
        break
    }
  } catch {
    // Ignore audio errors if browser autoplay policy blocks before first gesture
  }
}
