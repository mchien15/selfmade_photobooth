import { useEffect, useRef, useState } from 'react'
import { contentPacks } from '../content'
import { NO_BACKDROP, type FrameDef, type SessionSettings, type Size } from '../contracts'
import { composeFrame } from '../frames/compose'
import { shotCount, validateFrame } from '../frames/frames'
import { createPipeline } from '../pipeline/create-pipeline'
import { createParticleField } from '../particles/particle-field'
import { DebugSection } from './debug-section'

const rawFrames = import.meta.glob<{ default: FrameDef }>('../content/*/frames/*/frame.json', { eager: true })
const BACKDROP_SIZE: Size = { width: 480, height: 320 }
const FRAME_WIDTH = 360

/** Gradient plus a skin-colored circle: a stand-in for a person, never a real photo. */
async function placeholderShot(shotIndex: number) {
  const c = document.createElement('canvas')
  c.width = 800
  c.height = 800
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 800, 800)
  g.addColorStop(0, `hsl(${(shotIndex * 70) % 360} 40% 60%)`)
  g.addColorStop(1, `hsl(${(shotIndex * 70 + 60) % 360} 40% 35%)`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 800, 800)
  ctx.fillStyle = '#e8b896'
  ctx.beginPath()
  ctx.arc(400, 340, 160, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(250, 500, 300, 300)
  return { shotIndex, image: await createImageBitmap(c), mirror: false, mask: null, particles: null }
}

export function ContentGallery() {
  const root = useRef<HTMLDivElement>(null)
  const [report, setReport] = useState('rendering...')

  useEffect(() => {
    let cancelled = false
    const container = root.current!
    const pipeline = createPipeline()
    ;(async () => {
      const lines: string[] = []
      for (const [path, mod] of Object.entries(rawFrames)) {
        for (const e of validateFrame(mod.default)) lines.push(`INVALID ${path}: ${e}`)
      }
      for (const pack of contentPacks()) {
        lines.push(`${pack.id}: ${pack.backdrops.length} backdrops, ${pack.frames.length} frames`)
        for (const b of pack.backdrops) {
          const canvas = document.createElement('canvas')
          canvas.width = BACKDROP_SIZE.width
          canvas.height = BACKDROP_SIZE.height
          const ctx = canvas.getContext('2d')!
          await b.paint(ctx, BACKDROP_SIZE)
          const field = createParticleField(b.particles ?? [])
          field.step(0)
          field.draw(ctx, BACKDROP_SIZE, 'back')
          field.draw(ctx, BACKDROP_SIZE, 'front')
          if (cancelled) return
          container.append(labeled(`${pack.id} / ${b.id}`, canvas))
        }
        for (const frame of pack.frames) {
          const shots = await Promise.all(Array.from({ length: shotCount(frame) }, (_, i) => placeholderShot(i)))
          for (const cw of frame.colorways) {
            const settings: SessionSettings = {
              frameId: frame.id, colorwayId: cw.id, backdropId: NO_BACKDROP, presetId: 'clear', smoothing: 0, mirror: false,
              countdownSeconds: 3, fieldValues: {}, snowEnabled: false, glow: false, stickers: [],
            }
            const canvas = await composeFrame({
              frame, shots, settings, pipeline, date: new Date(), backdrop: null, size: { width: FRAME_WIDTH, height: (FRAME_WIDTH * frame.height) / frame.width },
            })
            if (cancelled) return
            container.append(labeled(`${pack.id} / ${frame.id} / ${cw.id}`, canvas))
          }
        }
      }
      setReport(lines.join('\n'))
    })().catch((e) => setReport(`ERROR ${e instanceof Error ? e.message : e}`))
    return () => {
      cancelled = true
      container.replaceChildren()
      pipeline.dispose()
    }
  }, [])

  return (
    <DebugSection title="Content" report={report}>
      <div ref={root} className="flex flex-wrap gap-3" />
    </DebugSection>
  )
}

function labeled(label: string, canvas: HTMLCanvasElement) {
  const fig = document.createElement('figure')
  const cap = document.createElement('figcaption')
  cap.className = 'text-xs'
  cap.textContent = label
  canvas.style.maxWidth = '100%'
  fig.append(canvas, cap)
  return fig
}
