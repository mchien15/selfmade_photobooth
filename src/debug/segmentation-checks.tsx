import { useRef, useState } from 'react'
import { createPersonSegmenter, type SegmenterVariant } from '../segmentation/person-segmenter'
import type { PersonMask } from '../contracts'
import { DebugSection } from './debug-section'

const RUNS = 30

/** 640x360 stand-in for a camera frame: a head and shoulders blob on a flat background. */
function sampleFrame(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 360
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#4a6'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#dca'
  ctx.beginPath()
  ctx.ellipse(320, 160, 80, 100, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(200, 250, 240, 110)
  return c
}

export function SegmentationChecks() {
  const [report, setReport] = useState('not run')
  const [variant, setVariant] = useState<SegmenterVariant>('landscape')
  const maskCanvas = useRef<HTMLCanvasElement>(null)
  const [mask, setMask] = useState<PersonMask | null>(null)
  const [showMask, setShowMask] = useState(false)

  const run = async () => {
    setReport('running...')
    setShowMask(false)
    try {
      const segmenter = await createPersonSegmenter({ variant })
      const frame = sampleFrame()
      // segmentStill waits for the result (live segment() returns the previous frame's mask), so it times a real run.
      const run1 = async () => (segmenter.segmentStill ? segmenter.segmentStill(frame) : segmenter.segment(frame, performance.now()))
      let last: PersonMask | null = await run1()
      const start = performance.now()
      for (let i = 0; i < RUNS; i++) last = await run1()
      const avg = (performance.now() - start) / RUNS
      setMask(last)
      setReport(
        [
          `model: ${segmenter.backend} ${segmenter.variant}`,
          `delegate: ${segmenter.delegate}`,
          `load: ${segmenter.loadMs.toFixed(0)} ms`,
          `segment: ${avg.toFixed(1)} ms avg of ${RUNS} (${frame.width}x${frame.height} canvas source)`,
          `mask: ${last ? `${last.width}x${last.height}` : 'null'}`,
          `error: ${segmenter.lastError ?? 'none'}`,
        ].join('\n'),
      )
      // Variants load separately; release so the next run measures a fresh load.
      segmenter.close()
    } catch (error) {
      setReport(`error: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const view = () => {
    setShowMask(true)
    requestAnimationFrame(() => {
      const canvas = maskCanvas.current
      if (!canvas || !mask) return
      canvas.width = mask.width
      canvas.height = mask.height
      const image = new ImageData(mask.width, mask.height)
      for (let i = 0; i < mask.data.length; i++) image.data.set([mask.data[i], mask.data[i], mask.data[i], 255], i * 4)
      canvas.getContext('2d')!.putImageData(image, 0, 0)
    })
  }

  return (
    <DebugSection title="Segmentation" report={report}>
      <select value={variant} onChange={(e) => setVariant(e.target.value as SegmenterVariant)} className="mr-2 rounded border px-2 py-1">
        <option value="landscape">landscape (256x144)</option>
        <option value="square">square (256x256)</option>
      </select>
      <button onClick={run} className="mr-2 rounded border px-3 py-1">Đo tách nền</button>
      <button onClick={view} disabled={!mask} className="rounded border px-3 py-1">Xem mask</button>
      {showMask && <canvas ref={maskCanvas} className="mt-2 max-w-xs border" />}
    </DebugSection>
  )
}
