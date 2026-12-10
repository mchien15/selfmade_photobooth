import { useEffect, useRef, type CSSProperties } from 'react'
import type { BackdropDef, CapturedShot, LoadedFrame, SessionSettings } from '../contracts'
import { drawEmptySlot } from './thumbnails'
import { useSheet } from './use-sheet'

/** Sheet pixels per CSS pixel of column width: sharp on retina screens. */
const SHEET_WIDTH = 320

/** The real frame drawn with the shots so far. Slots of the current shot are ringed in rose; the first slot of each shot retakes it. */
export function StripProgress({ frame, shots, settings, backdrop, date, activeIndex, onSelect }: {
  frame: LoadedFrame
  shots: (CapturedShot | null)[]
  settings: SessionSettings
  backdrop: BackdropDef | null
  date: Date
  activeIndex: number
  onSelect: (index: number) => void
}) {
  const { sheet } = useSheet({ frame, shots, settings, backdrop, date, longEdge: (SHEET_WIDTH * Math.max(frame.width, frame.height)) / frame.width, delayMs: 150, emptySlot: drawEmptySlot })
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (sheet.status !== 'ready') return
    const target = canvas.current!
    target.width = sheet.canvas.width
    target.height = sheet.canvas.height
    target.getContext('2d')!.drawImage(sheet.canvas, 0, 0)
  }, [sheet])

  const firstSlotOfShot = new Set<number>()
  return (
    <div className="strip-box grid min-h-0 w-full flex-1 place-items-center">
      <ol aria-label="Ảnh đã chụp" style={{ '--aspect': frame.width / frame.height } as CSSProperties} className="strip-frame relative overflow-hidden rounded-xl bg-bg">
        <canvas ref={canvas} aria-hidden="true" className="size-full" hidden={sheet.status !== 'ready'} />
        {frame.slots.map((slot, i) => {
          const shotIndex = slot.shotIndex ?? i
          const first = !firstSlotOfShot.has(shotIndex)
          firstSlotOfShot.add(shotIndex)
          const box: CSSProperties = {
            left: `${(slot.x / frame.width) * 100}%`,
            top: `${(slot.y / frame.height) * 100}%`,
            width: `${(slot.width / frame.width) * 100}%`,
            height: `${(slot.height / frame.height) * 100}%`,
          }
          const ring = `absolute ${slot.shape === 'oval' ? 'rounded-full' : 'rounded-sm'} ${shotIndex === activeIndex ? 'outline-[3px] outline-offset-1 outline-rose-ring' : ''}`
          return first ? (
            <li key={i}>
              <button
                type="button"
                data-filled={shots[shotIndex] ? 'true' : 'false'}
                aria-label={shots[shotIndex] ? `Chụp lại tấm ${shotIndex + 1}` : `Tấm ${shotIndex + 1}`}
                aria-current={shotIndex === activeIndex}
                onClick={() => onSelect(shotIndex)}
                style={box}
                className={ring}
              />
            </li>
          ) : (
            <li key={i} aria-hidden="true" style={box} className={ring} />
          )
        })}
      </ol>
    </div>
  )
}
