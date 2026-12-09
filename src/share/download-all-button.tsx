import { useEffect, useMemo, useState } from 'react'
import type { BackdropDef, BrowserEnvironment, CapturedShot, FrameDef, SessionSettings } from '../contracts'
import { createPipeline } from '../pipeline/create-pipeline'
import type { DiscardedShot } from '../session/capture-session'
import { exportAllShots, zipFileName, zipShots } from './export-shots'
import { canShareFiles, downloadAllAction, downloadImage, shareFiles } from './save-image'

interface Props {
  kept: CapturedShot[]
  discarded: DiscardedShot[]
  frame: FrameDef
  settings: SessionSettings
  backdrop: BackdropDef | null
  env: BrowserEnvironment
}

/** Exports every photo ever taken when the screen opens (Safari rejects `share` after an await), then enables the button. */
export function DownloadAllButton({ kept, discarded, frame, settings, backdrop, env }: Props) {
  const [ready, setReady] = useState<{ files: File[]; zip: Blob | null }>()
  const coarsePointer = useMemo(() => matchMedia('(pointer: coarse)').matches, [])
  const fileName = useMemo(() => zipFileName(new Date()), [])

  useEffect(() => {
    let cancelled = false
    const pipeline = createPipeline()
    void (async () => {
      const list = await exportAllShots(kept, discarded, { frame, settings, backdrop, pipeline })
      const files = list.map((f) => new File([f.blob], f.name, { type: 'image/jpeg' }))
      const zip = downloadAllAction(env, { coarsePointer, canShareFiles: canShareFiles(files) }) === 'zip' ? await zipShots(list) : null
      if (!cancelled) setReady({ files, zip })
    })()
      .catch((e) => console.error('export all photos failed', e))
      .finally(() => pipeline.dispose())
    return () => {
      cancelled = true
    }
  }, [kept, discarded, frame, settings, backdrop, env, coarsePointer])

  const action = downloadAllAction(env, { coarsePointer, canShareFiles: !!ready && canShareFiles(ready.files) })
  if (!action) return null
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={() => (action === 'share' ? void shareFiles(ready!.files) : downloadImage(ready!.zip!, fileName))}
      className="min-h-11 rounded-full border border-line bg-surface px-5 py-2 disabled:opacity-50"
    >
      Tải {kept.length + discarded.length} ảnh đã chụp
    </button>
  )
}
