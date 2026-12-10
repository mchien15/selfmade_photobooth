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
  // The iOS share sheet saves to Photos, so "Tải ảnh" (it lands in the Files app) only confuses. Android's sheet has no reliable gallery target.
  const iosShare = caps.canShareFiles && env.os === 'ios'
  return [...(caps.canShareFiles ? (['share'] as const) : []), ...(env.inAppName || iosShare ? [] : (['download'] as const))]
}

const MAX_SHARE_FILES = 10
export type DownloadAllAction = 'share' | 'zip'

/** The "Tải N ảnh" action. Laptops always get a ZIP; phones share the files to Photos, else get a ZIP. Null: nothing can save (in-app browser without file share). */
export function downloadAllAction(env: BrowserEnvironment, caps: Pick<SaveCaps, 'coarsePointer' | 'canShareFiles'>, fileCount: number): DownloadAllAction | null {
  if (!caps.coarsePointer) return 'zip'
  // Chromium rejects share() with more than 10 files even when canShare() says yes.
  if (caps.canShareFiles && (fileCount <= MAX_SHARE_FILES || env.os === 'ios')) return 'share'
  return env.inAppName ? null : 'zip'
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

export const canShareFiles = (files: File[]) => !!navigator.canShare?.({ files })

/** Call straight from the tap handler with ready files: Safari rejects `share` after any await. */
export function shareFiles(files: File[]): Promise<ShareResult> {
  return navigator.share({ files }).then(
    () => 'shared' as const,
    (e: unknown) => (e instanceof DOMException && e.name === 'AbortError' ? ('cancelled' as const) : ('failed' as const)),
  )
}

export const shareImage = (blob: Blob, fileName: string) => shareFiles([jpegFile(blob, fileName)])
