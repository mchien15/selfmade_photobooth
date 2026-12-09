import type { Ctx2D } from '../contracts'

/** Default colors, from the Noel palette. */
export const MOTIF_COLORS = {
  star: '#D4AF37',
  bow: '#6B1A1E',
  leaf: '#2F4A33',
  berry: '#8A2A2E',
  snow: '#FFF8F0',
  bulb: '#FFD27A',
} as const

/** Small seeded PRNG (mulberry32): same seed, same sequence. Returns floats in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function polygon(ctx: Ctx2D, cx: number, cy: number, points: number, outer: number, inner: number, color: string) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = -Math.PI / 2 + (i * Math.PI) / points
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/** Plump 5-point star, r = outer radius. */
export function drawStar5(ctx: Ctx2D, cx: number, cy: number, r: number, color: string = MOTIF_COLORS.star): void {
  polygon(ctx, cx, cy, 5, r, r * 0.45, color)
}

/** Thin 4-point sparkle, r = outer radius. */
export function drawStar4(ctx: Ctx2D, cx: number, cy: number, r: number, color: string = MOTIF_COLORS.snow): void {
  polygon(ctx, cx, cy, 4, r, r * 0.2, color)
}

/** Bow with two loops, two tails and a knot; w = total width. */
export function drawBow(ctx: Ctx2D, cx: number, cy: number, w: number, color: string = MOTIF_COLORS.bow, knot: string = color): void {
  const h = w * 0.5
  ctx.fillStyle = color
  for (const s of [-1, 1]) {
    ctx.beginPath() // loop
    ctx.moveTo(cx, cy)
    ctx.bezierCurveTo(cx + s * w * 0.2, cy - h * 0.9, cx + s * w * 0.5, cy - h * 0.7, cx + s * w * 0.5, cy)
    ctx.bezierCurveTo(cx + s * w * 0.5, cy + h * 0.7, cx + s * w * 0.2, cy + h * 0.9, cx, cy)
    ctx.fill()
    ctx.beginPath() // tail
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + s * w * 0.28, cy + h * 1.1)
    ctx.lineTo(cx + s * w * 0.1, cy + h * 0.95)
    ctx.lineTo(cx + s * w * 0.02, cy + h * 0.2)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = knot
  ctx.beginPath()
  ctx.ellipse(cx, cy, w * 0.09, h * 0.22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'
  ctx.lineWidth = Math.max(1, w * 0.012)
  ctx.stroke()
}

/** Holly sprig: two spiky leaves and three berries; size = leaf length. */
export function drawHolly(ctx: Ctx2D, cx: number, cy: number, size: number, leaf: string = MOTIF_COLORS.leaf, berry: string = MOTIF_COLORS.berry): void {
  ctx.fillStyle = leaf
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(s * 0.55)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    const n = 5
    for (let i = 1; i <= n; i++) { // spiky edge out, smooth edge back
      const x = (size * i) / n
      ctx.lineTo(x - size * 0.05, -size * 0.2 * (1 - i / (n + 1)))
      ctx.lineTo(x, -size * 0.09)
    }
    ctx.quadraticCurveTo(size * 0.5, size * 0.3, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = berry
  for (const [dx, dy] of [[-0.5, 0.5], [0.5, 0.5], [0, 0.9]]) {
    ctx.beginPath()
    ctx.arc(cx + dx * size * 0.22, cy + dy * size * 0.22 - size * 0.05, size * 0.12, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** 6-arm snowflake with side branches; r = arm length. */
export function drawSnowflake(ctx: Ctx2D, cx: number, cy: number, r: number, color: string = MOTIF_COLORS.snow): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, r * 0.09)
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(r, 0)
    for (const t of [0.45, 0.7]) {
      ctx.moveTo(r * t, 0)
      ctx.lineTo(r * (t + 0.18), -r * 0.2)
      ctx.moveTo(r * t, 0)
      ctx.lineTo(r * (t + 0.18), r * 0.2)
    }
    ctx.stroke()
  }
  ctx.restore()
}

/** Wire sagging between two points with glowing bulbs; sag = drop of the middle. */
export function drawStringLights(
  ctx: Ctx2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  sag: number,
  count: number,
  bulbSize: number,
  colors: string[] = [MOTIF_COLORS.bulb],
  wire = '#2a2a2a',
): void {
  const mx = (from.x + to.x) / 2
  const my = (from.y + to.y) / 2 + sag * 2 // control point; the curve dips by `sag`
  const at = (t: number) => ({
    x: (1 - t) ** 2 * from.x + 2 * (1 - t) * t * mx + t * t * to.x,
    y: (1 - t) ** 2 * from.y + 2 * (1 - t) * t * my + t * t * to.y,
  })
  ctx.strokeStyle = wire
  ctx.lineWidth = Math.max(1, bulbSize * 0.12)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.quadraticCurveTo(mx, my, to.x, to.y)
  ctx.stroke()
  for (let i = 0; i < count; i++) {
    const p = at((i + 0.5) / count)
    const color = colors[i % colors.length]
    const glow = ctx.createRadialGradient(p.x, p.y + bulbSize * 0.5, 0, p.x, p.y + bulbSize * 0.5, bulbSize * 2.2)
    glow.addColorStop(0, color)
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.save()
    ctx.globalAlpha *= 0.45
    ctx.fillStyle = glow
    ctx.fillRect(p.x - bulbSize * 2.2, p.y - bulbSize * 1.7, bulbSize * 4.4, bulbSize * 4.4)
    ctx.restore()
    ctx.fillStyle = wire // socket
    ctx.fillRect(p.x - bulbSize * 0.18, p.y, bulbSize * 0.36, bulbSize * 0.35)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(p.x, p.y + bulbSize * 0.7, bulbSize * 0.38, bulbSize * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Bell with a clapper; size = height. */
export function drawBell(ctx: Ctx2D, cx: number, cy: number, size: number, color: string = MOTIF_COLORS.star): void {
  const w = size * 0.8
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.12, cy - size * 0.4)
  ctx.bezierCurveTo(cx - w * 0.5, cy - size * 0.4, cx - w * 0.3, cy + size * 0.1, cx - w * 0.55, cy + size * 0.3)
  ctx.lineTo(cx + w * 0.55, cy + size * 0.3)
  ctx.bezierCurveTo(cx + w * 0.3, cy + size * 0.1, cx + w * 0.5, cy - size * 0.4, cx + w * 0.12, cy - size * 0.4)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy + size * 0.36, size * 0.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy - size * 0.43, size * 0.06, 0, Math.PI * 2)
  ctx.fill()
}

/** Candy cane with diagonal stripes; h = height. */
export function drawCandyCane(ctx: Ctx2D, cx: number, cy: number, h: number, red = '#B3262E', white = '#FFF8F0'): void {
  const lw = h * 0.14
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(cx - h * 0.18, cy + h / 2)
    ctx.lineTo(cx - h * 0.18, cy - h * 0.2)
    ctx.arc(cx, cy - h * 0.2, h * 0.18, Math.PI, 0)
    ctx.lineTo(cx + h * 0.18, cy - h * 0.1)
  }
  ctx.lineCap = 'butt'
  ctx.lineWidth = lw
  ctx.strokeStyle = white
  path()
  ctx.stroke()
  ctx.save()
  ctx.strokeStyle = red
  ctx.setLineDash([lw * 0.7, lw * 1.3])
  path()
  ctx.stroke()
  ctx.restore()
}

/** Christmas ball with cap and a highlight; r = radius. */
export function drawOrnament(ctx: Ctx2D, cx: number, cy: number, r: number, color: string = MOTIF_COLORS.berry, cap: string = MOTIF_COLORS.star): void {
  ctx.fillStyle = cap
  ctx.fillRect(cx - r * 0.2, cy - r * 1.2, r * 0.4, r * 0.3)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath()
  ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.2, r * 0.12, -0.7, 0, Math.PI * 2)
  ctx.fill()
}

export interface PlaidStripes {
  /** Optional solid background. */
  base?: string
  color: string
  /** Distance between stripe starts, px. */
  step: number
  /** Stripe width, px. */
  width: number
}

/** Tartan or gingham: one vertical and one horizontal layer of 50%-opaque stripes (crossings get darker). */
export function drawPlaid(ctx: Ctx2D, rect: { x: number; y: number; width: number; height: number }, stripes: PlaidStripes): void {
  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, rect.width, rect.height)
  ctx.clip()
  if (stripes.base) {
    ctx.fillStyle = stripes.base
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  }
  ctx.fillStyle = stripes.color
  ctx.globalAlpha *= 0.5
  for (let x = rect.x; x < rect.x + rect.width; x += stripes.step) ctx.fillRect(x, rect.y, stripes.width, rect.height)
  for (let y = rect.y; y < rect.y + rect.height; y += stripes.step) ctx.fillRect(rect.x, y, rect.width, stripes.width)
  ctx.restore()
}

/** Santa hat tilted by `tilt` radians; w = brim width, (cx, cy) = middle of the brim. */
export function drawSantaHat(ctx: Ctx2D, cx: number, cy: number, w: number, red = '#B3262E', trim = '#FFF8F0', tilt = 0): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.fillStyle = red
  ctx.beginPath()
  ctx.moveTo(-w * 0.45, 0)
  ctx.bezierCurveTo(-w * 0.45, -w * 0.5, -w * 0.1, -w * 0.7, w * 0.3, -w * 0.55)
  ctx.bezierCurveTo(w * 0.5, -w * 0.45, w * 0.55, -w * 0.3, w * 0.55, -w * 0.15)
  ctx.lineTo(w * 0.45, 0)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = trim
  ctx.beginPath()
  ctx.roundRect(-w * 0.52, -w * 0.08, w * 1.04, w * 0.16, w * 0.08)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(w * 0.55, -w * 0.15, w * 0.09, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Reindeer antlers on a headband; w = total width, (cx, cy) = middle of the band. */
export function drawAntlers(ctx: Ctx2D, cx: number, cy: number, w: number, color = '#7A5230'): void {
  ctx.strokeStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(2, w * 0.035)
  for (const s of [-1, 1]) {
    const x = (dx: number) => cx + s * w * dx
    ctx.beginPath()
    ctx.moveTo(x(0.12), cy)
    ctx.quadraticCurveTo(x(0.3), cy - w * 0.1, x(0.4), cy - w * 0.38)
    ctx.moveTo(x(0.27), cy - w * 0.08) // lower tine
    ctx.lineTo(x(0.4), cy - w * 0.12)
    ctx.moveTo(x(0.33), cy - w * 0.22) // upper tine
    ctx.lineTo(x(0.2), cy - w * 0.3)
    ctx.stroke()
  }
}
