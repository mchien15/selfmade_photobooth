import type { PresetId } from '../contracts'

type Rgb = [number, number, number]

/**
 * UI reads `id`, `name`, `defaultSmoothing`; the pipeline reads the rest.
 * Starting values from the beauty report; Phase 14 and 17 tune them on real photos.
 */
export interface ColorPreset {
  id: PresetId
  name: string
  defaultSmoothing: number
  /** Tone curve control points, input to output, 0-255. */
  curve: [number, number][]
  /** Positive = warmer. */
  temperature: number
  /** Positive = pinker. */
  tint: number
  /** Percent, all colors. */
  saturation: number
  /** Percent, extra on red-pink hues (330 to 20 degrees) so lipstick survives. */
  redPinkSaturation: number
  /** Percent, boosts dull colors more than vivid ones. */
  vibrance: number
  /** Brightness gain inside the skin mask, 0-0.08. */
  skinLift: number
  /** 0-255 offsets added in shadows and highlights. */
  shadowTone: Rgb
  highlightTone: Rgb
  /** Gray = 0.45 R + 0.45 G + 0.10 B. */
  mono: boolean
  /** Standard deviation, 0-1 scale. */
  grain: number
  vignette: number
  glow: number
  halation: number
}

const flat: Omit<ColorPreset, 'id' | 'name' | 'defaultSmoothing' | 'curve'> = { temperature: 0, tint: 0, saturation: 0, redPinkSaturation: 0, vibrance: 0, skinLift: 0, shadowTone: [0, 0, 0], highlightTone: [0, 0, 0], mono: false, grain: 0, vignette: 0, glow: 0, halation: 0 }

export const colorPresets: ColorPreset[] = [
  {
    ...flat, id: 'warm-film', name: 'Film ấm', defaultSmoothing: 10,
    curve: [[0, 18], [64, 70], [128, 135], [192, 200], [255, 242]],
    temperature: 8, tint: 2, saturation: -12, redPinkSaturation: 12,
    shadowTone: [5, 2, -6], highlightTone: [3, 2, -3], grain: 0.035, vignette: 0.2, halation: 0.06,
  },
  {
    ...flat, id: 'rosy-bright', name: 'Trắng hồng', defaultSmoothing: 45,
    curve: [[0, 0], [64, 74], [128, 150], [192, 214], [255, 248]],
    temperature: -3, tint: 4, saturation: -5, redPinkSaturation: 12, skinLift: 0.05, glow: 0.15,
  },
  {
    ...flat, id: 'clear', name: 'Trong trẻo', defaultSmoothing: 20,
    curve: [[0, 0], [64, 62], [192, 196], [255, 255]],
    temperature: -3, vibrance: 5,
  },
  {
    ...flat, id: 'classic-bw', name: 'Đen trắng cổ điển', defaultSmoothing: 15,
    curve: [[0, 0], [40, 22], [128, 128], [210, 232], [255, 255]],
    mono: true, grain: 0.025, vignette: 0.12,
  },
]

/** 256-entry table from control points: monotone cubic (Fritsch-Butland), flat outside the first and last point. */
export function buildToneCurve(points: [number, number][]): Uint8Array {
  const pts = [...new Map(points.map((p) => [p[0], p])).values()].sort((a, b) => a[0] - b[0])
  const n = pts.length
  const h = pts.slice(1).map((p, i) => p[0] - pts[i][0])
  const d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / h[i])
  const m = pts.map((_, i) => {
    if (i === 0) return d[0] ?? 0
    if (i === n - 1) return d[n - 2]
    if (d[i - 1] * d[i] <= 0) return 0
    return (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])
  })
  const lut = new Uint8Array(256)
  let seg = 0
  let floor = 0
  for (let x = 0; x < 256; x++) {
    let y: number
    if (x <= pts[0][0]) y = pts[0][1]
    else if (x >= pts[n - 1][0]) y = pts[n - 1][1]
    else {
      while (x > pts[seg + 1][0]) seg++
      const t = (x - pts[seg][0]) / h[seg]
      const t2 = t * t
      const t3 = t2 * t
      y = (2 * t3 - 3 * t2 + 1) * pts[seg][1] + (t3 - 2 * t2 + t) * h[seg] * m[seg] + (-2 * t3 + 3 * t2) * pts[seg + 1][1] + (t3 - t2) * h[seg] * m[seg + 1]
    }
    floor = Math.max(floor, Math.round(Math.min(255, Math.max(0, y))))
    lut[x] = floor
  }
  return lut
}

/** Slider 0-100 to blend ratio; at 100 at least 35% of fine detail stays. */
export function smoothingStrength(slider: number): number {
  return (0.65 * Math.min(100, Math.max(0, slider))) / 100
}
