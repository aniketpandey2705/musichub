import { audio } from '@/stores/playerStore'

export interface AudioReactiveMetrics {
  subBass: number
  bass: number
  mid: number
  treble: number
  overall: number
  centroid: number
  flux: number
  percussionFlux: number
  bins: Uint8Array
  isSilent: boolean
}

let audioCtx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let sourceNode: MediaElementAudioSourceNode | null = null
let freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128))
let prevFreqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128))
let initAttempted = false

function ensureAnalyser(): AnalyserNode | null {
  if (analyser) {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {})
    }
    return analyser
  }
  if (initAttempted) return null
  initAttempted = true

  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null

    const globalAny = window as unknown as {
      __APP_AUDIO_CTX__?: AudioContext
      __APP_AUDIO_ANALYSER__?: AnalyserNode
      __APP_AUDIO_SOURCE__?: MediaElementAudioSourceNode
    }

    if (globalAny.__APP_AUDIO_CTX__ && globalAny.__APP_AUDIO_ANALYSER__) {
      audioCtx = globalAny.__APP_AUDIO_CTX__
      analyser = globalAny.__APP_AUDIO_ANALYSER__
      sourceNode = globalAny.__APP_AUDIO_SOURCE__ ?? null
      freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
      prevFreqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
      return analyser
    }

    audioCtx = new Ctx()
    analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.52

    sourceNode = audioCtx.createMediaElementSource(audio)
    sourceNode.connect(analyser)
    analyser.connect(audioCtx.destination)

    globalAny.__APP_AUDIO_CTX__ = audioCtx
    globalAny.__APP_AUDIO_ANALYSER__ = analyser
    globalAny.__APP_AUDIO_SOURCE__ = sourceNode

    freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
    prevFreqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
    return analyser
  } catch (err) {
    console.warn('Web Audio analyser unavailable, falling back to ambient animation:', err)
    return null
  }
}

export function resumeAudioAnalyser(): void {
  const node = ensureAnalyser()
  if (node && audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
}

export function getAudioReactiveMetrics(): AudioReactiveMetrics {
  const node = ensureAnalyser()
  if (!node) {
    return {
      subBass: 0,
      bass: 0,
      mid: 0,
      treble: 0,
      overall: 0,
      centroid: 0.25,
      flux: 0,
      percussionFlux: 0,
      bins: freqData,
      isSilent: true,
    }
  }

  node.getByteFrequencyData(freqData)

  const len = freqData.length
  let subBassSum = 0
  let subBassPeak = 0
  let bassSum = 0
  let midSum = 0
  let trebleSum = 0
  let totalSum = 0
  let weightedIndexSum = 0
  let fluxSum = 0
  let percFluxSum = 0

  const subBassEnd = Math.max(2, Math.min(6, len))
  const bassEnd = Math.max(subBassEnd + 2, Math.floor(len * 0.12)) // ~0-1kHz
  const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.45))
  const percStart = Math.floor(len * 0.25)
  const percEnd = Math.floor(len * 0.72)

  let bassPeak = 0
  for (let i = 0; i < len; i++) {
    const v = freqData[i]
    const diff = Math.max(0, v - (prevFreqData[i] || 0))
    prevFreqData[i] = v

    totalSum += v
    weightedIndexSum += i * v
    fluxSum += diff
    if (i >= percStart && i <= percEnd) {
      percFluxSum += diff
    }

    if (i < subBassEnd) {
      subBassSum += v
      if (v > subBassPeak) subBassPeak = v
    }
    if (i < bassEnd) {
      bassSum += v
      if (v > bassPeak) bassPeak = v
    } else if (i < midEnd) {
      midSum += v
    } else {
      trebleSum += v
    }
  }

  const subBass = (subBassSum / (subBassEnd * 255)) * 0.45 + (subBassPeak / 255) * 0.55
  const bassAvg = bassSum / (bassEnd * 255)
  const bass = bassAvg * 0.4 + (bassPeak / 255) * 0.6
  const mid = midSum / ((midEnd - bassEnd) * 255)
  const treble = trebleSum / (Math.max(1, len - midEnd) * 255)
  const overall = totalSum / (len * 255)

  const rawCentroid = totalSum > 0 ? weightedIndexSum / (totalSum * Math.max(1, len - 1)) : 0.25
  const centroid = Math.min(1, rawCentroid * 2.1)
  const flux = Math.min(1, fluxSum / (len * 38))
  const percSpan = Math.max(1, percEnd - percStart + 1)
  const percussionFlux = Math.min(1, percFluxSum / (percSpan * 28))

  return {
    subBass,
    bass,
    mid,
    treble,
    overall,
    centroid,
    flux,
    percussionFlux,
    bins: freqData,
    isSilent: totalSum === 0,
  }
}
