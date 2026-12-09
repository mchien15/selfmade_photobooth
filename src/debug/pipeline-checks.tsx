import { useState } from 'react'
import { coverCrop } from '../lib/crop'
import { createPipeline } from '../pipeline/create-pipeline'
import type { ImagePipeline, PipelineInput, Size } from '../contracts'
import { DebugSection } from './debug-section'

const PREVIEW: Size = { width: 960, height: 720 }
const FRAMES = 60

/** 1600x1200 stand-in for a camera frame: noise, checker blocks and a skin patch. */
function samplePhoto(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 1600
  c.height = 1200
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(c.width, c.height)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 24
    img.data.set([120 + n, 130 + n, 140 + n, 255], i)
  }
  ctx.putImageData(img, 0, 0)
  ctx.fillStyle = 'rgba(222,170,146,0.9)'
  ctx.fillRect(400, 300, 800, 600)
  return c
}

function inputFor(source: HTMLCanvasElement, smoothing: number, glow = false): PipelineInput {
  const sourceSize = { width: source.width, height: source.height }
  return { source, sourceSize, crop: coverCrop(sourceSize, PREVIEW.width / PREVIEW.height), mirror: true, presetId: 'warm-film', smoothing, personMask: null, backdrop: null, glow }
}

/** Average ms per draw; reading a pixel at the end waits for the GPU. */
function timeDraws(pipeline: ImagePipeline, input: PipelineInput): number {
  const gl = pipeline.canvas.getContext('webgl2')
  pipeline.draw(input, PREVIEW)
  gl?.finish()
  const start = performance.now()
  for (let i = 0; i < FRAMES; i++) pipeline.draw(input, PREVIEW)
  gl?.finish()
  return (performance.now() - start) / FRAMES
}

function measure(): string {
  const pipeline = createPipeline()
  try {
    const photo = samplePhoto()
    const gl = pipeline.canvas.getContext('webgl2')
    const lines = [`mode: ${pipeline.mode}`, `max texture: ${gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 'n/a'}`]
    const fps = (ms: number) => (1000 / ms).toFixed(1)
    const on = timeDraws(pipeline, inputFor(photo, 60))
    const off = timeDraws(pipeline, inputFor(photo, 0))
    const glow = timeDraws(pipeline, inputFor(photo, 0, true))
    lines.push(`preview ${PREVIEW.width}x${PREVIEW.height}, ${FRAMES} frames, canvas source (no video decode)`)
    lines.push(`smoothing on: ${fps(on)} fps (${on.toFixed(2)} ms)`, `smoothing off: ${fps(off)} fps (${off.toFixed(2)} ms)`, `holiday glow on: ${fps(glow)} fps (${glow.toFixed(2)} ms)`)

    const exportSize = { width: 1800, height: 1350 }
    const t0 = performance.now()
    const exported = pipeline.exportImage(inputFor(photo, 60), exportSize)
    lines.push(`export ${exportSize.width}x${exportSize.height}: ${(performance.now() - t0).toFixed(0)} ms`)

    // Same photo at preview and export size, shrunk to one size: worst channel gap.
    const a = pipeline.exportImage(inputFor(photo, 60), PREVIEW)
    const b = document.createElement('canvas')
    b.width = PREVIEW.width
    b.height = PREVIEW.height
    b.getContext('2d')!.drawImage(exported, 0, 0, b.width, b.height)
    const mean = (c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
      const m = [0, 0, 0]
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k]
      return m.map((v) => v / (d.length / 4))
    }
    const ma = mean(a)
    const mb = mean(b)
    lines.push(`preview vs export: max channel diff ${Math.max(...ma.map((v, k) => Math.abs(v - mb[k]))).toFixed(2)} (of 255, mean color)`)
    return lines.join('\n')
  } finally {
    pipeline.dispose()
  }
}

export function PipelineChecks() {
  const [report, setReport] = useState('not run')
  const run = () => {
    setReport('running...')
    setTimeout(() => {
      try {
        setReport(measure())
      } catch (error) {
        setReport(`error: ${error instanceof Error ? error.message : String(error)}`)
      }
    }, 30)
  }
  return (
    <DebugSection title="Pipeline" report={report}>
      <button onClick={run} className="rounded border px-3 py-1">Đo pipeline</button>
    </DebugSection>
  )
}
