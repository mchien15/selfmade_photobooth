import { NO_BACKDROP, type BackdropDef, type Size } from '../contracts'

// Painted canvases are shared (compose draws them onto copies): never mutate one after returning it.
const cache = new Map<string, Promise<HTMLCanvasElement>>()
const canvases: HTMLCanvasElement[] = []

/** Static backdrop layer (no particles), painted once per (id, size). Null for "real room". */
export function paintBackdrop(backdrop: BackdropDef | null, size: Size): Promise<HTMLCanvasElement | null> {
  if (!backdrop || backdrop.id === NO_BACKDROP) return Promise.resolve(null)
  const key = `${backdrop.id}@${size.width}x${size.height}`
  let entry = cache.get(key)
  if (!entry) {
    entry = (async () => {
      const canvas = document.createElement('canvas')
      canvases.push(canvas)
      canvas.width = size.width
      canvas.height = size.height
      await backdrop.paint(canvas.getContext('2d')!, size)
      return canvas
    })()
    cache.set(key, entry)
    entry.catch(() => cache.delete(key))
  }
  return entry
}

export function clearBackdropCache(): void {
  for (const canvas of canvases.splice(0)) canvas.width = 0
  cache.clear()
}
