const THRESHOLD = 128
/** A region over this share of the mask area counts as real. */
const MIN_AREA = 0.02
/** Soft alpha this many mask pixels beyond the kept region survives (hair rim). */
const RIM = 3
/** Per-pixel alpha change above this is motion: take the new value, no blending. */
const MOTION = 48

/** Labels 4-connected runs of `inside` pixels. Returns the label per pixel (0 = outside) and each label's size. */
function label(inside: Uint8Array, w: number, h: number) {
  const labels = new Int32Array(w * h)
  const sizes = [0]
  const stack: number[] = []
  for (let start = 0; start < inside.length; start++) {
    if (!inside[start] || labels[start]) continue
    const id = sizes.length
    sizes.push(0)
    labels[start] = id
    stack.push(start)
    while (stack.length) {
      const p = stack.pop()!
      const x = p % w
      const y = (p - x) / w
      sizes[id]++
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && inside[q] && !labels[q]) {
          labels[q] = id
          stack.push(q)
        }
      }
    }
  }
  return { labels, sizes }
}

/** Box dilation by `r`, separable. */
function dilate(src: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const pass = (from: Uint8Array, horizontal: boolean) => {
    const to = new Uint8Array(from.length)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let d = -r; d <= r && !to[y * w + x]; d++) {
          const sx = horizontal ? x + d : x
          const sy = horizontal ? y : y + d
          if (sx >= 0 && sy >= 0 && sx < w && sy < h && from[sy * w + sx]) to[y * w + x] = 1
        }
      }
    }
    return to
  }
  return pass(pass(src, true), false)
}

/**
 * Keeps the largest region and any region over 2% of the area, and uses that shape to gate the soft alpha.
 * Drops room blobs and other people; edges stay soft. Returns a new array.
 */
export function cleanMask(alpha: Uint8Array, w: number, h: number): Uint8Array {
  const area = w * h
  const fg = alpha.map((v) => (v >= THRESHOLD ? 1 : 0))
  const regions = label(fg, w, h)
  const largest = Math.max(0, ...regions.sizes)
  const keepRegion = (id: number) => regions.sizes[id] === largest || regions.sizes[id] > area * MIN_AREA
  const kept = fg.map((_, i) => (regions.labels[i] && keepRegion(regions.labels[i]) ? 1 : 0))

  // No hole fill: the matting model has no false holes, and a filled gap (inside an arm loop) would show the real room.
  const reach = dilate(kept, w, h, RIM)
  return alpha.map((v, i) => (reach[i] ? v : 0))
}

/** Live alpha: blends with the last frame where little changed, passes motion through so nothing ghosts. Returns a new array. */
export function smoothAlpha(prev: Uint8Array, next: Uint8Array): Uint8Array {
  return next.map((v, i) => (Math.abs(v - prev[i]) > MOTION ? v : (v + prev[i] + 1) >> 1))
}

/** Under this share of the area above alpha 0.5, the mask found nobody. */
const MIN_PERSON_AREA = 0.015

/** Whether a mask holds a person. A backdrop over an empty mask would leave only the backdrop in the photo. */
export function hasPerson(mask: { data: Uint8Array; width: number; height: number }): boolean {
  let count = 0
  for (const v of mask.data) if (v >= THRESHOLD) count++
  return count >= mask.width * mask.height * MIN_PERSON_AREA
}
