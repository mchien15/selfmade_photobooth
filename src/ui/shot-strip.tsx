import { useEffect, useRef } from 'react'
import type { CapturedShot, FrameDef } from '../contracts'
import { slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'

const THUMB_WIDTH = 160

function Thumb({ shot, aspect }: { shot: CapturedShot; aspect: number }) {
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

/** A row of the session's slots: filled ones show the photo; pressing one retakes that slot. */
export function ShotStrip({ frame, shots, activeIndex, onSelect }: { frame: FrameDef; shots: (CapturedShot | null)[]; activeIndex: number; onSelect: (index: number) => void }) {
  return (
    <ol aria-label="Ảnh đã chụp" className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto p-1">
      {shots.map((shot, i) => {
        const aspect = slotAspect(frame, i)
        return (
          <li key={i} className="shrink-0">
            <button
              type="button"
              data-filled={shot ? 'true' : 'false'}
              aria-label={shot ? `Chụp lại tấm ${i + 1}` : `Tấm ${i + 1}`}
              aria-current={i === activeIndex}
              onClick={() => onSelect(i)}
              style={{ aspectRatio: aspect }}
              className={`relative block h-[52px] overflow-hidden rounded-lg bg-surface ${i === activeIndex ? 'outline-2 outline-rose-ring' : ''}`}
            >
              {shot ? <Thumb shot={shot} aspect={aspect} /> : <span className="grid h-full place-items-center text-sm font-medium text-muted">{i + 1}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
