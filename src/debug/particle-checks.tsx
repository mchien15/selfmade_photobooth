import { useEffect, useRef, useState } from 'react'
import { APP_FONT_FAMILIES } from '../content/fonts'
import { drawAntlers, drawBell, drawBow, drawCandyCane, drawHolly, drawOrnament, drawPlaid, drawSantaHat, drawSnowflake, drawStar4, drawStar5, drawStringLights } from '../content/motifs'
import type { Ctx2D, ParticleSpec } from '../contracts'
import { SNOW_SPEC, createParticleField } from '../particles/particle-field'
import { DebugSection } from './debug-section'

const SIZE = { width: 640, height: 360 }
const BOKEH: ParticleSpec = { kind: 'bokeh', count: 40, layer: 'back', colors: ['#FFD9A0', '#F6C27A'], sizeRange: [0.1, 0.3], speedRange: [0, 0], opacityRange: [0.25, 0.6], seed: 7 }
const SPARKLE: ParticleSpec = { kind: 'sparkle', count: 12, layer: 'front', colors: ['#FFF8F0'], sizeRange: [0.015, 0.035], speedRange: [0, 0], seed: 9 }
const FONT_SAMPLE = 'Merry Christmas Kỷ niệm ỗữặ'

const MOTIFS: [string, (c: Ctx2D, x: number, y: number) => void][] = [
  ['star5', (c, x, y) => drawStar5(c, x, y, 30)],
  ['star4', (c, x, y) => drawStar4(c, x, y, 30, '#FFF8F0')],
  ['bow', (c, x, y) => drawBow(c, x, y, 70)],
  ['holly', (c, x, y) => drawHolly(c, x, y, 50)],
  ['snowflake', (c, x, y) => drawSnowflake(c, x, y, 30)],
  ['bell', (c, x, y) => drawBell(c, x, y, 60)],
  ['candyCane', (c, x, y) => drawCandyCane(c, x, y, 70)],
  ['ornament', (c, x, y) => drawOrnament(c, x, y + 5, 26)],
  ['santaHat', (c, x, y) => drawSantaHat(c, x, y + 20, 70)],
  ['antlers', (c, x, y) => drawAntlers(c, x, y + 15, 80)],
  ['lights', (c, x, y) => drawStringLights(c, { x: x - 45, y: y - 15 }, { x: x + 45, y: y - 15 }, 25, 5, 7, ['#FFD27A', '#E8574F', '#7FC8A9'])],
  ['plaid', (c, x, y) => drawPlaid(c, { x: x - 35, y: y - 35, width: 70, height: 70 }, { base: '#7A1F24', color: '#FFF8F0', step: 14, width: 5 })],
]

function MotifPreview() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.fillStyle = '#2A1712'
    ctx.fillRect(0, 0, 640, 280)
    ctx.fillStyle = '#FFF8F0'
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'center'
    MOTIFS.forEach(([name, draw], i) => {
      const x = 55 + (i % 6) * 106
      const y = 55 + Math.floor(i / 6) * 130
      draw(ctx, x, y)
      ctx.fillStyle = '#FFF8F0'
      ctx.fillText(name, x, y + 60)
    })
  }, [])
  return <canvas ref={ref} width={640} height={280} className="mt-2 w-full max-w-xl" />
}

export function ParticleChecks() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [fps, setFps] = useState(0)
  const [camera, setCamera] = useState('off')

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    const field = createParticleField([SNOW_SPEC, BOKEH, SPARKLE])
    let raf = 0
    let frames = 0
    let since = performance.now()
    const tick = (now: number) => {
      const v = video.current
      ctx.fillStyle = '#201010'
      ctx.fillRect(0, 0, SIZE.width, SIZE.height)
      if (v && v.readyState >= 2) ctx.drawImage(v, 0, 0, SIZE.width, SIZE.height)
      field.step(now)
      field.draw(ctx, SIZE, 'back')
      field.draw(ctx, SIZE, 'front')
      frames++
      if (now - since >= 1000) {
        setFps(Math.round((frames * 1000) / (now - since)))
        frames = 0
        since = now
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      video.current!.srcObject = stream
      setCamera('on')
    } catch (e) {
      setCamera(`error: ${(e as Error).name}`)
    }
  }

  return (
    <DebugSection title="Particles" report={`particleFps: ${fps}\ncamera: ${camera}\nfonts: ${APP_FONT_FAMILIES.join(', ')}`}>
      <button onClick={() => void startCamera()} className="rounded border px-3 py-1">Xem hạt trên camera</button>
      <video ref={video} autoPlay muted playsInline className="hidden" />
      <canvas ref={canvas} width={SIZE.width} height={SIZE.height} className="mt-2 w-full max-w-xl" />
      <MotifPreview />
      <ul className="mt-2 text-3xl">
        {APP_FONT_FAMILIES.slice(3).map((f) => (
          <li key={f} style={{ fontFamily: `"${f}"` }}>{FONT_SAMPLE} <small className="font-sans text-xs">{f}</small></li>
        ))}
      </ul>
    </DebugSection>
  )
}
