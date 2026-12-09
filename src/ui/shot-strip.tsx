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

/** The shots of the session: filled ones show the photo; clicking one retakes that slot. */
export function ShotStrip({ frame, shots, activeIndex, onSelect, row }: { frame: FrameDef; shots: (CapturedShot | null)[]; activeIndex: number; onSelect: (index: number) => void; /** Always a row of small thumbnails, also on laptops. */ row?: boolean }) {
  return (
    <ol aria-label="Ảnh đã chụp" className={`flex gap-2 overflow-auto p-2 ${row ? '' : 'lg:flex-col lg:p-3'}`}>
      {shots.map((shot, i) => {
        const aspect = slotAspect(frame, i)
        return (
          <li key={i} className={`w-28 shrink-0 ${row ? '' : 'lg:w-full'}`}>
            <button
              type="button"
              data-filled={shot ? 'true' : 'false'}
              aria-label={shot ? `Chụp lại ô ${i + 1}` : `Ô ${i + 1}`}
              aria-current={i === activeIndex}
              onClick={() => onSelect(i)}
              style={{ aspectRatio: aspect }}
              className={`relative block w-full overflow-hidden rounded-sm bg-surface ${i === activeIndex ? 'outline-3 outline-accent' : 'border border-dashed border-line'}`}
            >
              {shot ? <Thumb shot={shot} aspect={aspect} /> : <span className="grid h-full place-items-center font-display text-lg text-muted">{i + 1}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
