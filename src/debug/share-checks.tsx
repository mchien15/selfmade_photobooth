import { useEffect, useState } from 'react'
import { detectBrowserEnvironment } from '../camera/browser-environment'
import { exportJpeg } from '../frames/export'
import { SaveButtons } from '../share/save-buttons'
import { getSaveCaps } from '../share/save-image'
import { DebugSection } from './debug-section'

interface Sample {
  canvas: HTMLCanvasElement
  blob: Blob
  url: string
}

/** 800x1200 gradient with a size label, so a saved file is easy to recognise in Photos. */
async function makeSample(): Promise<Sample> {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 800, 1200)
  g.addColorStop(0, '#d9534f')
  g.addColorStop(1, '#2a6f4f')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 800, 1200)
  ctx.fillStyle = '#fff'
  ctx.font = '64px sans-serif'
  ctx.fillText('share test 800x1200', 60, 600)
  const blob = await exportJpeg(canvas)
  return { canvas, blob, url: URL.createObjectURL(blob) }
}

export function ShareChecks() {
  const [sample, setSample] = useState<Sample>()
  const [error, setError] = useState('')
  useEffect(() => {
    let made: Sample | undefined
    makeSample().then((s) => setSample((made = s)), (e: unknown) => setError(String(e)))
    return () => made && URL.revokeObjectURL(made.url)
  }, [])

  const env = detectBrowserEnvironment()
  const caps = sample && getSaveCaps(sample.blob, 'share-test.jpg')
  const report = error
    ? error
    : [
        `os: ${env.os}, inApp: ${env.inAppName ?? 'none'}`,
        `canShare({files}): ${caps?.canShareFiles ?? '...'}`,
        `ClipboardItem.supports('image/png'): ${typeof ClipboardItem === 'undefined' ? 'no ClipboardItem' : (ClipboardItem.supports?.('image/png') ?? 'supports() missing')}`,
        `(pointer: coarse): ${matchMedia('(pointer: coarse)').matches}`,
        `jpeg bytes: ${sample?.blob.size ?? '...'}`,
      ].join('\n')

  return (
    <DebugSection title="Share" report={report}>
      {sample && (
        <>
          <img src={sample.url} alt="Ảnh thử" className="mb-2 w-48" />
          <SaveButtons blob={sample.blob} canvas={sample.canvas} env={env} />
        </>
      )}
    </DebugSection>
  )
}
