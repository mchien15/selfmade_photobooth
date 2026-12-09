// Fallback when WebGL2 is missing: color only, no smoothing, no backdrop.
// Preview is a CSS filter on the canvas (approximate); export applies the preset per pixel in JS.
// Drop this file and the createPipeline fallback if the owner picks "plain photo".
import type { ImagePipeline, PipelineInput, PresetId, Size } from '../contracts'
import { buildToneCurve, colorPresets } from './presets'

const CSS_FILTER: Record<PresetId, string> = {
  'warm-film': 'sepia(0.18) saturate(0.9) contrast(0.92) brightness(1.04)',
  'rosy-bright': 'brightness(1.1) contrast(0.95) saturate(0.97) hue-rotate(-4deg)',
  clear: 'saturate(1.05) contrast(1.02)',
  'classic-bw': 'grayscale(1) contrast(1.1)',
}

function drawInput(ctx: CanvasRenderingContext2D, input: PipelineInput, size: Size) {
  const { crop, mirror, source } = input
  ctx.save()
  if (mirror) {
    ctx.translate(size.width, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height)
  ctx.restore()
}

function resize(canvas: HTMLCanvasElement, size: Size) {
  if (canvas.width !== size.width) canvas.width = size.width
  if (canvas.height !== size.height) canvas.height = size.height
}

/** Same math as the MAIN shader, minus smoothing, glow, halation and grain (they need neighbors or noise). */
function applyPreset(ctx: CanvasRenderingContext2D, size: Size, presetId: PresetId) {
  const preset = colorPresets.find((p) => p.id === presetId) ?? colorPresets[0]
  const lut = buildToneCurve(preset.curve)
  const img = ctx.getImageData(0, 0, size.width, size.height)
  const d = img.data
  const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const i = (y * size.width + x) * 4
      let [r, g, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]
      if (preset.skinLift) {
        const cb = -0.1687 * r - 0.3313 * g + 0.5 * b + 0.5
        const cr = 0.5 * r - 0.4187 * g - 0.0813 * b + 0.5
        const skin = smooth(0.272, 0.332, cb) * (1 - smooth(0.468, 0.528, cb)) * smooth(0.492, 0.552, cr) * (1 - smooth(0.648, 0.708, cr))
        const lift = 1 + Math.min(0.08, preset.skinLift) * skin
        r *= lift
        g *= lift
        b *= lift
      }
      if (preset.mono) r = g = b = 0.45 * r + 0.45 * g + 0.1 * b
      r = lut[Math.round(clamp(r) * 255)] / 255
      g = lut[Math.round(clamp(g) * 255)] / 255
      b = lut[Math.round(clamp(b) * 255)] / 255
      r += preset.temperature * 0.004
      b -= preset.temperature * 0.004
      g -= preset.tint * 0.004
      let l = luma(r, g, b)
      const sh = (1 - l) ** 2
      const hl = l * l
      r += (preset.shadowTone[0] * sh + preset.highlightTone[0] * hl) / 255
      g += (preset.shadowTone[1] * sh + preset.highlightTone[1] * hl) / 255
      b += (preset.shadowTone[2] * sh + preset.highlightTone[2] * hl) / 255

      const mx = Math.max(r, g, b)
      const mn = Math.min(r, g, b)
      const range = mx - mn
      let hue = 0
      if (range >= 1e-4) hue = (mx === r ? (((g - b) / range) % 6 + 6) % 6 : mx === g ? (b - r) / range + 2 : (r - g) / range + 4) / 6
      const hd = Math.abs((((hue - 0.986 + 0.5) % 1) + 1) % 1 - 0.5)
      const redPink = (1 - smooth(0.06, 0.09, hd)) * smooth(0.03, 0.15, range)
      const sat = 1 + (preset.saturation + preset.redPinkSaturation * redPink) / 100 + (preset.vibrance / 100) * (1 - range / Math.max(mx, 1e-3))
      l = luma(r, g, b)
      const k = Math.max(sat, 0)
      const vig = preset.vignette ? 1 - preset.vignette * smooth(0.5, 1, Math.hypot(x / size.width - 0.5, y / size.height - 0.5) * 1.414) : 1
      d[i] = clamp((l + (r - l) * k) * vig) * 255
      d[i + 1] = clamp((l + (g - l) * k) * vig) * 255
      d[i + 2] = clamp((l + (b - l) * k) * vig) * 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function createBasicPipeline(): ImagePipeline {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  return {
    canvas,
    mode: 'basic',
    draw(input, size) {
      resize(canvas, size)
      canvas.style.filter = CSS_FILTER[input.presetId]
      drawInput(ctx, input, size)
    },
    exportImage(input, size) {
      const out = document.createElement('canvas')
      resize(out, size)
      const outCtx = out.getContext('2d')!
      drawInput(outCtx, input, size)
      applyPreset(outCtx, size, input.presetId)
      return out
    },
    dispose() {},
  }
}
