import type { BrowserEnvironment } from '../contracts'

export type SaveAction = 'download' | 'copy' | 'send-to-phone' | 'share'
export interface SaveCaps {
  coarsePointer: boolean
  canShareFiles: boolean
  canCopyImage: boolean
}
export type ShareResult = 'shared' | 'cancelled' | 'failed'

/** Buttons to show, in display order. Pure: all browser facts come from `env` and `caps`. */
export function saveActions(env: BrowserEnvironment, caps: SaveCaps): SaveAction[] {
  if (!caps.coarsePointer) {
    return ['download', ...(caps.canCopyImage ? (['copy'] as const) : []), ...(caps.canShareFiles ? (['send-to-phone'] as const) : [])]
  }
  return [...(caps.canShareFiles ? (['share'] as const) : []), ...(env.inAppName ? [] : (['download'] as const))]
}

const jpegFile = (blob: Blob, fileName: string) => new File([blob], fileName, { type: 'image/jpeg' })

export function getSaveCaps(blob: Blob, fileName: string): SaveCaps {
  return {
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    canShareFiles: !!navigator.canShare?.({ files: [jpegFile(blob, fileName)] }),
    canCopyImage: typeof ClipboardItem !== 'undefined' && (ClipboardItem.supports?.('image/png') ?? true) && !!navigator.clipboard?.write,
  }
}

export function downloadImage(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Clipboard takes PNG only. The Promise keeps the tap alive in Safari while the PNG encodes. */
export function copyImage(canvas: HTMLCanvasElement): Promise<void> {
  const png = new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('copyImage: canvas.toBlob returned null'))), 'image/png'),
  )
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}

/** Call straight from the tap handler with a ready blob: Safari rejects `share` after any await. */
export function shareImage(blob: Blob, fileName: string): Promise<ShareResult> {
  return navigator.share({ files: [jpegFile(blob, fileName)] }).then(
    () => 'shared' as const,
    (e: unknown) => (e instanceof DOMException && e.name === 'AbortError' ? ('cancelled' as const) : ('failed' as const)),
  )
}
