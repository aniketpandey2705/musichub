import { memo, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { getProxyImageUrl } from '@/utils/image'
import { getAudioReactiveMetrics } from '@/utils/audioAnalyser'

export interface ArtBlurDotBackgroundProps {
  active?: boolean
  thumbnailUrl?: string
  videoUrl?: string
  externalVideoRef?: RefObject<HTMLVideoElement | null>
  primaryColor?: string
  secondaryColor?: string
  glassRipplesEnabled?: boolean
}

function getHighResThumbnailUrl(url?: string): string {
  if (!url) return ''
  if (url.includes('googleusercontent.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/i, '=w1200-h1200-l90-rj')
  }
  if (url.includes('ytimg.com')) {
    return url.replace(/\/(hqdefault|mqdefault|sddefault|default)\.jpg/i, '/maxresdefault.jpg')
  }
  return url
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255
    const g = parseInt(clean[1] + clean[1], 16) / 255
    const b = parseInt(clean[2] + clean[2], 16) / 255
    return [r || 1, g || 0.2, b || 0.35]
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255
    const g = parseInt(clean.slice(2, 4), 16) / 255
    const b = parseInt(clean.slice(4, 6), 16) / 255
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b]
    }
  }
  return [1.0, 0.18, 0.33]
}

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;

uniform sampler2D u_image;
uniform vec2 u_resolution;
uniform vec2 u_texResolution;
uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform vec3 u_primary;
uniform vec3 u_secondary;

// Cover-fit UV so album art fills the viewport without stretching
vec2 getCoverUv(vec2 uv) {
  vec2 imgUv = vec2(uv.x, 1.0 - uv.y);
  float screenAspect = u_resolution.x / max(1.0, u_resolution.y);
  float texAspect = u_texResolution.x / max(1.0, u_texResolution.y);
  vec2 scale = vec2(1.0);
  if (screenAspect > texAspect) {
    scale.y = texAspect / screenAspect;
  } else {
    scale.x = screenAspect / texAspect;
  }
  return (imgUv - 0.5) * scale + 0.5;
}

// Multi-layered gentle liquid glass ripple height field
float rippleHeight(vec2 p, float t) {
  // Slowly drifting ripple origins
  vec2 c1 = vec2(-0.32 + sin(t * 0.22) * 0.25, 0.20 + cos(t * 0.19) * 0.22);
  vec2 c2 = vec2(0.34 + cos(t * 0.18 + 1.4) * 0.24, -0.22 + sin(t * 0.23 + 0.9) * 0.20);
  vec2 c3 = vec2(0.04 + sin(t * 0.15 + 3.1) * 0.28, 0.02 + cos(t * 0.21 + 2.2) * 0.24);

  float d1 = length(p - c1);
  float d2 = length(p - c2);
  float d3 = length(p - c3);

  float ring1 = sin(d1 * 6.0 - t * 1.45) * exp(-d1 * 1.35);
  float ring2 = sin(d2 * 5.2 - t * 1.25 + 1.2) * exp(-d2 * 1.25);
  float ring3 = sin(d3 * 4.5 - t * 1.05 + 2.6) * exp(-d3 * 1.15);

  // Subtle flowing liquid currents
  float flow = sin(p.x * 2.6 + p.y * 1.9 + t * 0.55 + cos(p.y * 2.1 - t * 0.4) * 0.5) * 0.25
             + cos(p.y * 3.0 - p.x * 1.6 - t * 0.48) * 0.18;

  return (ring1 * 0.34 + ring2 * 0.30 + ring3 * 0.26 + flow * 0.35);
}

// Organic morphing random-shape mask so ripples only appear inside drifting zones
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Random organic curved line flowing around the screen; one side is glass-refracted
float curveSignedDist(vec2 p, float t) {
  float ang = sin(t * 0.13) * 0.75 + cos(t * 0.09) * 0.45 + 0.35;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

  // Drifting random curve shape
  float drift = sin(t * 0.19) * 0.18;
  float wave = sin(rp.x * 2.2 + t * 0.48) * 0.20
             + cos(rp.x * 3.8 - t * 0.34) * 0.11
             + (noise2D(vec2(rp.x * 1.5 + t * 0.12, t * 0.18)) - 0.5) * 0.26;

  return rp.y - (drift + wave);
}

// Smooth glass surface height on the refracting side of the curved line
float glassSurface(vec2 p, float t, float signedDist) {
  float side = smoothstep(-0.14, 0.20, signedDist);
  float undulation = sin(p.x * 2.5 + p.y * 1.8 + t * 0.68) * 0.22
                   + cos(p.y * 2.7 - p.x * 1.6 - t * 0.54) * 0.18
                   + (noise2D(p * 1.9 + t * 0.16) - 0.5) * 0.28;
  // Curved glass bevel right along the diffused line + gentle liquid flow on the glass side
  return side * (0.65 + undulation * (0.7 + u_bass * 0.45));
}

void main() {
  float aspect = u_resolution.x / max(1.0, u_resolution.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);

  float eps = 0.012;
  float sdC = curveSignedDist(p, u_time);
  float sdX = curveSignedDist(p + vec2(eps, 0.0), u_time);
  float sdY = curveSignedDist(p + vec2(0.0, eps), u_time);

  // Diffused mask: 0 on clean side, smoothly 1 on the glass-refract side
  float glassMask = smoothstep(-0.16, 0.20, sdC);
  // Soft diffused glow/ridge along the flowing curve line itself
  float lineBand = exp(-abs(sdC) * 7.0);

  // Finite-difference surface normal for glass refraction
  float hC = glassSurface(p, u_time, sdC);
  float hX = glassSurface(p + vec2(eps, 0.0), u_time, sdX);
  float hY = glassSurface(p + vec2(0.0, eps), u_time, sdY);
  vec2 grad = vec2(hX - hC, hY - hC) / eps;

  // Strongest refraction on the glass side & across the curved transition line
  float refractMask = clamp(glassMask + lineBand * 0.55, 0.0, 1.0);
  float refractAmt = (0.026 + u_bass * 0.020) * refractMask;
  vec2 refractedUv = v_uv - grad * refractAmt;
  vec2 baseUv = getCoverUv(refractedUv);

  // Chromatic dispersion & frosted glass softening on the glass side
  float slope = clamp(length(grad) * 0.22, 0.0, 1.0) * refractMask;
  vec2 disp = grad * (0.0030 + u_bass * 0.0020) * refractMask;
  vec2 blurOff = vec2(0.0018 + slope * 0.0028);

  vec3 colR = texture2D(u_image, clamp(baseUv + disp, 0.002, 0.998)).rgb;
  vec3 colG = texture2D(u_image, clamp(baseUv, 0.002, 0.998)).rgb;
  vec3 colB = texture2D(u_image, clamp(baseUv - disp, 0.002, 0.998)).rgb;

  vec3 blurTap = (
    texture2D(u_image, clamp(baseUv + vec2(blurOff.x, 0.0), 0.002, 0.998)).rgb +
    texture2D(u_image, clamp(baseUv - vec2(blurOff.x, 0.0), 0.002, 0.998)).rgb +
    texture2D(u_image, clamp(baseUv + vec2(0.0, blurOff.y), 0.002, 0.998)).rgb +
    texture2D(u_image, clamp(baseUv - vec2(0.0, blurOff.y), 0.002, 0.998)).rgb
  ) * 0.25;

  vec3 sharpCol = vec3(colR.r, colG.g, colB.b);
  vec3 glassColor = mix(sharpCol, blurTap, (0.32 + slope * 0.35) * glassMask);

  // Keep cover slightly darkened for crisp lyrics readability
  glassColor *= 0.58 + u_bass * 0.04;

  // Specular highlight & diffused luminous ridge along the flowing curved line
  vec3 normal3 = normalize(vec3(-grad * 0.45 * refractMask, 1.0));
  vec3 lightDir1 = normalize(vec3(0.45, 0.65, 0.8));
  vec3 lightDir2 = normalize(vec3(-0.55, -0.35, 0.75));
  float spec1 = pow(max(dot(normal3, lightDir1), 0.0), 14.0);
  float spec2 = pow(max(dot(normal3, lightDir2), 0.0), 10.0);

  vec3 curveTint = mix(u_primary, u_secondary, 0.5 + 0.5 * sin(u_time * 0.4 + p.x * 1.5));
  vec3 sheen = (
    mix(u_primary, vec3(1.0), 0.7) * spec1 * (0.18 + u_bass * 0.14) +
    mix(u_secondary, vec3(0.95), 0.55) * spec2 * (0.12 + u_mid * 0.10)
  ) * refractMask + mix(curveTint, vec3(1.0), 0.55) * lineBand * (0.12 + u_bass * 0.10);

  gl_FragColor = vec4(glassColor + sheen, 1.0);
}
`

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/**
 * High-Resolution Album Art Cover + Moving WebGL Liquid Glass Ripples
 * Renders the album cover inside a 60fps WebGL fragment shader that refracts,
 * disperses, and catches specular light like flowing liquid glass ripples.
 */
export const ArtBlurDotBackground = memo(function ArtBlurDotBackground({
  active = true,
  thumbnailUrl,
  videoUrl,
  externalVideoRef,
  primaryColor = '#ff2d55',
  secondaryColor = '#ff9e00',
  glassRipplesEnabled = true,
}: ArtBlurDotBackgroundProps) {
  const cameraWrapRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const internalVideoRef = useRef<HTMLVideoElement | null>(null)
  const activeVideoRef = externalVideoRef ?? internalVideoRef
  const blurLayerRef = useRef<HTMLDivElement | null>(null)
  const gradientDiffuserRef = useRef<HTMLDivElement | null>(null)
  const colorsRef = useRef({ primaryColor, secondaryColor })
  colorsRef.current = { primaryColor, secondaryColor }

  const [useFallbackSrc, setUseFallbackSrc] = useState(false)
  const [glReady, setGlReady] = useState(false)

  useEffect(() => {
    setUseFallbackSrc(false)
    setGlReady(false)
  }, [thumbnailUrl, videoUrl])

  const imageSrc = useMemo(() => {
    if (videoUrl || !thumbnailUrl) return ''
    const target = useFallbackSrc ? thumbnailUrl : getHighResThumbnailUrl(thumbnailUrl)
    return getProxyImageUrl(target)
  }, [thumbnailUrl, videoUrl, useFallbackSrc])

  useEffect(() => {
    if (!active || (!imageSrc && !videoUrl)) return
    const canvas = glassRipplesEnabled ? canvasRef.current : null
    if (!glassRipplesEnabled) {
      setGlReady(false)
    }

    const gl = canvas
      ? canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' })
      : null

    let program: WebGLProgram | null = null
    let vs: WebGLShader | null = null
    let fs: WebGLShader | null = null
    let buffer: WebGLBuffer | null = null
    let texture: WebGLTexture | null = null
    let uImage: WebGLUniformLocation | null = null
    let uRes: WebGLUniformLocation | null = null
    let uTexRes: WebGLUniformLocation | null = null
    let uTime: WebGLUniformLocation | null = null
    let uBass: WebGLUniformLocation | null = null
    let uMid: WebGLUniformLocation | null = null
    let uPrimary: WebGLUniformLocation | null = null
    let uSecondary: WebGLUniformLocation | null = null
    let texWidth = 1
    let texHeight = 1
    let hasTexture = false
    let disposed = false

    const handleResize = () => {
      if (!canvas || !gl) return
      // Lower internal shader resolution for video (0.5x) cuts GPU load by ~75% with identical smooth glass look
      const dpr = videoUrl ? 0.5 : 0.75
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
    }

    if (gl && canvas) {
      vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
      fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
      if (vs && fs) {
        program = gl.createProgram()
        if (program) {
          gl.attachShader(program, vs)
          gl.attachShader(program, fs)
          gl.linkProgram(program)
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program)
            buffer = gl.createBuffer()
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
              gl.STATIC_DRAW,
            )
            const posLoc = gl.getAttribLocation(program, 'a_position')
            gl.enableVertexAttribArray(posLoc)
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

            uImage = gl.getUniformLocation(program, 'u_image')
            uRes = gl.getUniformLocation(program, 'u_resolution')
            uTexRes = gl.getUniformLocation(program, 'u_texResolution')
            uTime = gl.getUniformLocation(program, 'u_time')
            uBass = gl.getUniformLocation(program, 'u_bass')
            uMid = gl.getUniformLocation(program, 'u_mid')
            uPrimary = gl.getUniformLocation(program, 'u_primary')
            uSecondary = gl.getUniformLocation(program, 'u_secondary')

            texture = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

            if (videoUrl) {
              const vid = activeVideoRef.current
              if (vid) {
                vid.play().catch(() => {})
              }
            } else {
              const img = new Image()
              img.crossOrigin = 'anonymous'
              img.onload = () => {
                if (disposed || !gl || !texture) return
                try {
                  gl.bindTexture(gl.TEXTURE_2D, texture)
                  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
                  texWidth = img.naturalWidth || 1
                  texHeight = img.naturalHeight || 1
                  hasTexture = true
                  setGlReady(true)
                } catch {
                  hasTexture = false
                }
              }
              img.onerror = () => {
                if (!disposed && !useFallbackSrc) {
                  setUseFallbackSrc(true)
                }
              }
              img.src = imageSrc
            }
            handleResize()
            window.addEventListener('resize', handleResize)
          } else {
            gl.deleteProgram(program)
            program = null
          }
        }
      }
    }

    let rafId = 0
    let smoothBass = 0
    let rollingBass = 0
    let bassPulse = 0
    let smoothMid = 0
    let flowTime = 0
    let lastNow = performance.now()
    let lastVideoTime = -1
    let lastUploadAt = 0
    let lastMaskUpdateAt = 0

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001))
      lastNow = now

      const { subBass, bass, mid } = getAudioReactiveMetrics()
      const rawBass = subBass * 0.7 + bass * 0.3
      smoothBass += (rawBass - smoothBass) * (rawBass > smoothBass ? 0.45 : 0.14)
      rollingBass += (smoothBass - rollingBass) * 0.06
      const kick = Math.max(0, (smoothBass - rollingBass * 0.85) * 3.5)
      const targetPulse = Math.min(1, kick * 0.65 + smoothBass * 0.45)
      bassPulse += (targetPulse - bassPulse) * (targetPulse > bassPulse ? 0.5 : 0.14)

      smoothMid += (mid - smoothMid) * (mid > smoothMid ? 0.4 : 0.14)
      flowTime += dt * (0.65 + smoothMid * 1.15 + bassPulse * 0.85)

      // Subtle camera parallax breath
      if (cameraWrapRef.current) {
        const camT = now * 0.001
        const amp = (0.8 + smoothBass * 2.4) * 0.14
        const shakeX = (Math.sin(camT * 7.3) * 0.6 + Math.cos(camT * 13.1) * 0.4) * amp
        const shakeY = (Math.cos(camT * 8.7) * 0.6 + Math.sin(camT * 11.9) * 0.4) * (amp * 0.85)
        const shakeRot = Math.sin(camT * 5.9) * (0.1 + smoothBass * 0.25) * 0.14
        const breathScale = 1.03 + smoothBass * 0.014
        cameraWrapRef.current.style.transform = `translate3d(${shakeX.toFixed(2)}px, ${shakeY.toFixed(2)}px, 0) rotate(${shakeRot.toFixed(2)}deg) scale(${breathScale.toFixed(4)})`
      }

      // Upload video texture only when a new decoded frame is available (~25fps cap) to avoid GPU stalls
      const vidEl = activeVideoRef.current
      if (
        videoUrl &&
        gl &&
        program &&
        texture &&
        vidEl &&
        vidEl.readyState >= 2 &&
        now - lastUploadAt >= 40 &&
        vidEl.currentTime !== lastVideoTime
      ) {
        const vid = vidEl
        lastVideoTime = vid.currentTime
        lastUploadAt = now
        try {
          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid)
          texWidth = vid.videoWidth || 1
          texHeight = vid.videoHeight || 1
          if (!hasTexture) {
            hasTexture = true
            setGlReady(true)
          }
        } catch {
          hasTexture = false
        }
      }

      if (hasTexture && gl && program && texture) {
        handleResize()
        const [pr, pg, pb] = hexToRgbNorm(colorsRef.current.primaryColor)
        const [sr, sg, sb] = hexToRgbNorm(colorsRef.current.secondaryColor)

        gl.useProgram(program)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(uImage, 0)
        gl.uniform2f(uRes, canvas!.width, canvas!.height)
        gl.uniform2f(uTexRes, texWidth, texHeight)
        gl.uniform1f(uTime, flowTime)
        gl.uniform1f(uBass, bassPulse)
        gl.uniform1f(uMid, smoothMid)
        gl.uniform3f(uPrimary, pr, pg, pb)
        gl.uniform3f(uSecondary, sr, sg, sb)

        gl.drawArrays(gl.TRIANGLES, 0, 6)
      }

      // Throttle expensive CSS mask-image & backdrop-filter updates to avoid 60fps full-screen blur re-rasterization
      if (blurLayerRef.current && now - lastMaskUpdateAt >= 120) {
        lastMaskUpdateAt = now
        const x1 = 30 + Math.sin(flowTime * 0.42) * 18
        const y1 = 32 + Math.cos(flowTime * 0.34) * 18
        const r1 = 52 + bassPulse * 30

        const x2 = 72 + Math.cos(flowTime * 0.36 + 1.7) * 18
        const y2 = 66 + Math.sin(flowTime * 0.44 + 0.8) * 18
        const r2 = 54 + bassPulse * 32

        const x3 = 50 + Math.sin(flowTime * 0.28 + 3.2) * 20
        const y3 = 52 + Math.cos(flowTime * 0.39 + 2.4) * 18
        const r3 = 46 + smoothMid * 26 + bassPulse * 20

        // Skip expensive per-frame animated backdrop-filter masking when WebGL shader is already blurring the video
        if (!(videoUrl && glReady)) {
          const mask = [
            `radial-gradient(circle ${r1.toFixed(1)}% at ${x1.toFixed(1)}% ${y1.toFixed(1)}%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,0) 100%)`,
            `radial-gradient(circle ${r2.toFixed(1)}% at ${x2.toFixed(1)}% ${y2.toFixed(1)}%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, rgba(0,0,0,0) 100%)`,
            `radial-gradient(circle ${r3.toFixed(1)}% at ${x3.toFixed(1)}% ${y3.toFixed(1)}%, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 50%, rgba(0,0,0,0) 100%)`,
          ].join(', ')

          blurLayerRef.current.style.maskImage = mask
          blurLayerRef.current.style.webkitMaskImage = mask
          blurLayerRef.current.style.opacity = `${(0.55 + bassPulse * 0.45).toFixed(2)}`
        }

        if (gradientDiffuserRef.current) {
          const { primaryColor: p, secondaryColor: s } = colorsRef.current
          const gx = 50 + Math.sin(flowTime * 0.35) * 22
          const gy = 50 + Math.cos(flowTime * 0.28) * 22
          const gradAngle = (flowTime * 18) % 360
          gradientDiffuserRef.current.style.background = `radial-gradient(circle 75% at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, ${p}48 0%, ${s}30 55%, transparent 100%), linear-gradient(${gradAngle.toFixed(0)}deg, ${p}2a, ${s}22)`
          gradientDiffuserRef.current.style.opacity = `${(0.26 + bassPulse * 0.24).toFixed(2)}`
        }
      }

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', handleResize)
      if (gl) {
        if (texture) gl.deleteTexture(texture)
        if (buffer) gl.deleteBuffer(buffer)
        if (program) gl.deleteProgram(program)
        if (vs) gl.deleteShader(vs)
        if (fs) gl.deleteShader(fs)
      }
    }
  }, [active, imageSrc, videoUrl, useFallbackSrc, glassRipplesEnabled])

  if (!active) return null

  const hasMedia = !!(imageSrc || videoUrl)

  return (
    <div
      className={`absolute inset-0 pointer-events-none overflow-hidden z-0 select-none ${
        externalVideoRef ? 'bg-transparent' : 'bg-[#0a0a0d]'
      }`}
    >
      <div ref={cameraWrapRef} className="absolute inset-0 will-change-transform" style={{ transform: 'scale(1.03)' }}>
        {/* Live video source (only rendered internally if no external shared video ref is supplied) */}
        {videoUrl && !externalVideoRef && (
          <video
            ref={internalVideoRef}
            src={videoUrl}
            autoPlay
            loop
            muted
            playsInline
            crossOrigin="anonymous"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              glReady && glassRipplesEnabled ? 'opacity-0' : 'opacity-100'
            }`}
            style={{
              filter: 'brightness(0.68)',
            }}
          />
        )}

        {/* Fallback static high-res cover while WebGL texture loads */}
        {!videoUrl && imageSrc && (
          <img
            src={imageSrc}
            alt=""
            onError={() => {
              if (!useFallbackSrc) setUseFallbackSrc(true)
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              glReady ? 'opacity-0' : 'opacity-100'
            }`}
            style={{
              filter: 'brightness(0.58)',
            }}
          />
        )}

        {/* WebGL Liquid Glass Ripples Canvas */}
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${
            glReady ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Sound-Reactive Mesh Blur Layer (disabled during WebGL video mode to prevent double-blur GPU stalls) */}
        {hasMedia && (
          <div
            ref={blurLayerRef}
            className="absolute inset-0"
            style={
              videoUrl && glReady
                ? { display: 'none' }
                : {
                    backdropFilter: videoUrl ? 'blur(10px)' : 'blur(16px)',
                    WebkitBackdropFilter: videoUrl ? 'blur(10px)' : 'blur(16px)',
                    maskComposite: 'add',
                    WebkitMaskComposite: 'source-over',
                  }
            }
          />
        )}

        {/* Soft Gradient Diffuser Tied to the Moving Mesh Mask */}
        {hasMedia && (
          <div
            ref={gradientDiffuserRef}
            className="absolute inset-0 mix-blend-screen"
            style={{
              opacity: 0.32,
              maskComposite: 'add',
              WebkitMaskComposite: 'source-over',
            }}
          />
        )}
      </div>

      {/* Subtle focal-zone contrast veil so bright covers don't clash with lyrics */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.06) 62%, transparent 100%)',
        }}
      />
    </div>
  )
})
