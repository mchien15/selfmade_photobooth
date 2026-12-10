import type { ImagePipeline, PersonMask, PipelineInput, Size } from '../contracts'
import { createBasicPipeline } from './basic-pipeline'
import { buildToneCurve, colorPresets, smoothingStrength, type ColorPreset } from './presets'
import { BLUR, BRIGHT, COMPOSE, HOLIDAY_GLOW, MAIN, REDUCE, VARIANCE, VERT } from './shaders'

/** Blur radius (gaussian sigma) and Sobel step as ratios of image width, so preview and export look alike. */
const BLUR_SIGMA = 0.01
const EDGE_STEP = 1 / 640
/** Guided filter eps: how much local variance counts as an edge (0.002-0.01). Tune on real photos. */
const GUIDED_EPS = 0.003

interface Prog {
  program: WebGLProgram
  u: (name: string) => WebGLUniformLocation | null
}
interface Target {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  w: number
  h: number
}
interface Targets {
  size: Size
  compose: Target
  reduced: Target
  tmp: Target
  mean: Target
  variance0: Target
  variance: Target
  bright: Target
  glow: Target
}

/** `?nowebgl` forces the fallback so it can be tried on any device. */
const forceFallback = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('nowebgl')

/** WebGL2 pipeline, or the basic one when WebGL2 is missing. `presets` is only for tests. */
export function createPipeline(presets: ColorPreset[] = colorPresets): ImagePipeline {
  const canvas = document.createElement('canvas')
  if (forceFallback()) return createBasicPipeline()
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
  if (!gl) return createBasicPipeline()
  try {
    return createGlPipeline(canvas, gl, presets)
  } catch (error) {
    console.error('WebGL2 pipeline failed to start, using basic pipeline', error)
    return createBasicPipeline()
  }
}

function createGlPipeline(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, presets: ColorPreset[]): ImagePipeline {
  const maxSize: number = gl.getParameter(gl.MAX_TEXTURE_SIZE)

  const link = (frag: string): Prog => {
    const program = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, src)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(program)}`)
    const cache = new Map<string, WebGLUniformLocation | null>()
    return { program, u: (name) => (cache.has(name) ? cache.get(name)! : (cache.set(name, gl.getUniformLocation(program, name)), cache.get(name)!)) }
  }

  const texture = (): WebGLTexture => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return tex
  }

  const makeTarget = (w: number, h: number): Target => {
    const tex = texture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const fbo = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fbo, w, h }
  }
  const freeTarget = (t: Target) => {
    gl.deleteTexture(t.tex)
    gl.deleteFramebuffer(t.fbo)
  }

  let progs!: Record<'compose' | 'reduce' | 'bright' | 'blur' | 'variance' | 'main', Prog>
  let sourceTex!: WebGLTexture
  let maskTex!: WebGLTexture
  let backdropTex!: WebGLTexture
  let luts = new Map<string, WebGLTexture>()
  let uploadedMask: PersonMask | null = null
  let targets: Targets | null = null

  /** Builds every GL resource; runs again after a lost context is restored. */
  const init = () => {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    progs = { compose: link(COMPOSE), reduce: link(REDUCE), bright: link(BRIGHT), blur: link(BLUR), variance: link(VARIANCE), main: link(MAIN) }
    sourceTex = texture()
    maskTex = texture()
    backdropTex = texture()
    luts = new Map()
    uploadedMask = null
    targets = null
  }
  init()

  const lutFor = (preset: ColorPreset) => {
    let tex = luts.get(preset.id)
    if (!tex) {
      tex = texture()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, buildToneCurve(preset.curve))
      luts.set(preset.id, tex)
    }
    return tex
  }

  const ensureTargets = (size: Size): Targets => {
    if (targets && targets.size.width === size.width && targets.size.height === size.height) return targets
    if (targets) for (const t of Object.values(targets)) if ('fbo' in t) freeTarget(t)
    const qw = Math.max(1, Math.ceil(size.width / 4))
    const qh = Math.max(1, Math.ceil(size.height / 4))
    targets = {
      size: { ...size }, compose: makeTarget(size.width, size.height),
      reduced: makeTarget(qw, qh), tmp: makeTarget(qw, qh), mean: makeTarget(qw, qh), variance0: makeTarget(qw, qh), variance: makeTarget(qw, qh),
      bright: makeTarget(qw, qh), glow: makeTarget(qw, qh),
    }
    return targets
  }

  /** One full-screen pass. Samplers get texture units in the order given. */
  const pass = (p: Prog, target: Target | null, size: Size, samplers: Record<string, WebGLTexture>, set: () => void = () => {}) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null)
    gl.viewport(0, 0, size.width, size.height)
    gl.useProgram(p.program)
    Object.entries(samplers).forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(p.u(name), i)
    })
    set()
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const blurPass = (from: Target, to: Target, size: Size, horizontal: boolean, sigma = BLUR_SIGMA) => {
    const step = sigma / 1.8
    pass(progs.blur, to, { width: to.w, height: to.h }, { uTex: from.tex }, () =>
      gl.uniform2f(progs.blur.u('uStep'), horizontal ? step : 0, horizontal ? 0 : (step * size.width) / size.height))
  }

  const uploadSource = (source: PipelineInput['source']): boolean => {
    if (source instanceof HTMLVideoElement && (source.readyState < 2 || !source.videoWidth)) return false
    gl.bindTexture(gl.TEXTURE_2D, sourceTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    return true
  }

  /** Runs every pass into `target` (null = the canvas). Returns false when the source is not ready. */
  const render = (input: PipelineInput, size: Size, target: Target | null): boolean => {
    if (gl.isContextLost() || !uploadSource(input.source)) return false
    const preset = presets.find((p) => p.id === input.presetId) ?? presets[0]
    const smooth = smoothingStrength(input.smoothing)
    const blend = !!(input.personMask && input.backdrop)
    const t = ensureTargets(size)

    if (blend) {
      const mask = input.personMask!
      if (mask !== uploadedMask) {
        gl.bindTexture(gl.TEXTURE_2D, maskTex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, mask.width, mask.height, 0, gl.RED, gl.UNSIGNED_BYTE, mask.data)
        uploadedMask = mask
      }
      gl.bindTexture(gl.TEXTURE_2D, backdropTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, input.backdrop!)
    }
    const { crop, sourceSize } = input
    pass(progs.compose, t.compose, size, { uSource: sourceTex, uMask: maskTex, uBackdrop: backdropTex }, () => {
      const p = progs.compose
      gl.uniform4f(p.u('uCrop'), crop.x / sourceSize.width, crop.y / sourceSize.height, crop.width / sourceSize.width, crop.height / sourceSize.height)
      gl.uniform1i(p.u('uMirror'), input.mirror ? 1 : 0)
      gl.uniform1i(p.u('uBlend'), blend ? 1 : 0)
      gl.uniform1i(p.u('uDefringe'), blend && target ? 1 : 0)
      if (blend) {
        const r = input.maskRegion ?? { x: 0, y: 0, width: sourceSize.width, height: sourceSize.height }
        // The texel is in source uv: the mask covers only its region, so one mask pixel spans region / mask size.
        gl.uniform2f(p.u('uMaskTexel'), r.width / sourceSize.width / input.personMask!.width, r.height / sourceSize.height / input.personMask!.height)
        gl.uniform4f(p.u('uMaskRect'), r.x / sourceSize.width, r.y / sourceSize.height, r.width / sourceSize.width, r.height / sourceSize.height)
      }
    })

    const holiday = !!input.glow
    if (smooth > 0 || preset.glow > 0 || preset.halation > 0 || holiday) {
      pass(progs.reduce, t.reduced, { width: t.reduced.w, height: t.reduced.h }, { uTex: t.compose.tex }, () =>
        gl.uniform2f(progs.reduce.u('uTexel'), 1 / size.width, 1 / size.height))
      blurPass(t.reduced, t.tmp, size, true)
      blurPass(t.tmp, t.mean, size, false)
      if (smooth > 0) {
        pass(progs.variance, t.variance0, { width: t.reduced.w, height: t.reduced.h }, { uImage: t.reduced.tex, uMean: t.mean.tex })
        blurPass(t.variance0, t.tmp, size, true)
        blurPass(t.tmp, t.variance, size, false)
      }
    }

    if (holiday) {
      pass(progs.bright, t.bright, { width: t.bright.w, height: t.bright.h }, { uTex: t.reduced.tex })
      blurPass(t.bright, t.tmp, size, true, HOLIDAY_GLOW.sigma)
      blurPass(t.tmp, t.glow, size, false, HOLIDAY_GLOW.sigma)
    }

    pass(progs.main, target, size, { uImage: t.compose.tex, uMean: t.mean.tex, uVar: t.variance.tex, uLut: lutFor(preset), uGlowTex: t.glow.tex }, () => {
      const u = progs.main.u
      gl.uniform1i(u('uHolidayGlow'), holiday ? 1 : 0)
      gl.uniform1i(u('uFlipY'), target ? 1 : 0)
      gl.uniform1f(u('uSmooth'), smooth)
      gl.uniform1f(u('uEps'), GUIDED_EPS)
      gl.uniform1f(u('uSkinLift'), Math.min(0.08, preset.skinLift))
      gl.uniform2f(u('uEdgeStep'), EDGE_STEP, EDGE_STEP * (size.width / size.height))
      gl.uniform1f(u('uTemp'), preset.temperature)
      gl.uniform1f(u('uTint'), preset.tint)
      gl.uniform1f(u('uSat'), preset.saturation)
      gl.uniform1f(u('uRedPink'), preset.redPinkSaturation)
      gl.uniform1f(u('uVibrance'), preset.vibrance)
      gl.uniform3fv(u('uShadowTone'), preset.shadowTone)
      gl.uniform3fv(u('uHighlightTone'), preset.highlightTone)
      gl.uniform1i(u('uMono'), preset.mono ? 1 : 0)
      gl.uniform1f(u('uGrain'), preset.grain)
      gl.uniform1f(u('uVignette'), preset.vignette)
      gl.uniform1f(u('uGlow'), preset.glow)
      gl.uniform1f(u('uHalation'), preset.halation)
      gl.uniform1f(u('uAspect'), size.width / size.height)
    })
    return true
  }

  const roundSize = ({ width, height }: Size): Size => ({ width: Math.round(width), height: Math.round(height) })
  const checkSize = ({ width, height }: Size) => {
    if (!(width >= 1 && height >= 1 && Math.max(width, height) <= maxSize)) throw new RangeError(`pipeline: size ${width}x${height} outside 1..${maxSize}`)
  }

  // While the context is lost render() returns false; on restore everything is rebuilt.
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', init)

  return {
    canvas,
    mode: 'webgl2',
    draw(input, requested) {
      const size = roundSize(requested)
      checkSize(size)
      if (canvas.width !== size.width) canvas.width = size.width
      if (canvas.height !== size.height) canvas.height = size.height
      render(input, size, null)
    },
    exportImage(input, requested) {
      const size = roundSize(requested)
      checkSize(size)
      const out = makeTarget(size.width, size.height)
      try {
        if (!render(input, size, out)) throw new Error('pipeline: source is not ready')
        const px = new Uint8ClampedArray(size.width * size.height * 4)
        gl.readPixels(0, 0, size.width, size.height, gl.RGBA, gl.UNSIGNED_BYTE, px)
        const result = document.createElement('canvas')
        result.width = size.width
        result.height = size.height
        result.getContext('2d')!.putImageData(new ImageData(px, size.width, size.height), 0, 0)
        return result
      } finally {
        freeTarget(out)
      }
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
