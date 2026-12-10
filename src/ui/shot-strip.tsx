import { useEffect, useRef } from 'react'
import type { CapturedShot, FrameDef } from '../contracts'
import { slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'

const THUMB_WIDTH = 160
const SLOT = 'relative block h-[52px] overflow-hidden rounded-lg bg-surface'

export function Thumb({ shot, aspect }: { shot: CapturedShot; aspect: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const c = coverCrop({ width: shot.image.width, height: shot.image.height }, aspect)
    ctx.save()
    if (shot.mirror) ctx.transform(-1, 0, 0, 1, canvas.width, 0)
    ctx.drawImage(shot.image, c.x, c.y, c.width, c.height, 0, 0, canvas.width, canvas.height)
    ctx.restore()
  }, [shot, aspect])
  return <canvas ref={ref} width={THUMB_WIDTH} height={Math.round(THUMB_WIDTH / aspect)} className="h-full w-full" />
}

/** A row of the session's slots: filled ones are buttons that retake that slot; empty ones are just numbered. */
export function ShotStrip({ frame, shots, activeIndex, onSelect }: { frame: FrameDef; shots: (CapturedShot | null)[]; activeIndex: number; onSelect: (index: number) => void }) {
  return (
    <ol aria-label="Ảnh đã chụp" className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto p-1">
      {shots.map((shot, i) => {
        const aspect = slotAspect(frame, i)
        const ring = i === activeIndex ? 'outline-2 outline-rose-ring' : ''
        return (
          <li key={i} className="shrink-0">
            {shot ? (
              <button type="button" data-filled="true" aria-label={`Chụp lại tấm ${i + 1}`} aria-current={i === activeIndex} onClick={() => onSelect(i)} style={{ aspectRatio: aspect }} className={`${SLOT} ${ring}`}>
                <Thumb shot={shot} aspect={aspect} />
              </button>
            ) : (
              <span data-filled="false" aria-current={i === activeIndex} style={{ aspectRatio: aspect }} className={`${SLOT} ${ring} grid place-items-center text-sm font-medium text-muted`}>{i + 1}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
