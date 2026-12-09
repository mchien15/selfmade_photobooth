import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlacedSticker, Size } from '../contracts'
import { StickerArt } from './sticker-art'
import { findSticker, type StickerDef } from './sticker-catalog'

export interface StickerLayerProps {
  sheetSize: Size
  stickers: PlacedSticker[]
  onChange: (stickers: PlacedSticker[]) => void
}

const MIN_SCALE = 0.05
const MAX_SCALE = 1
/** Handle and x button are 44 px (finger size) squares just outside the box, so they never cover the sticker. Center = HANDLE_GAP past the corner. */
const HANDLE_GAP = 24
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

interface ItemProps {
  sticker: PlacedSticker
  def: StickerDef
  selected: boolean
  layer: () => DOMRect
  onSelect: () => void
  onPatch: (patch: Partial<PlacedSticker>) => void
  onRemove: () => void
  onError: () => void
}

type Point = { x: number; y: number }

function Item({ sticker: s, def, selected, layer, onSelect, onPatch, onRemove, onError }: ItemProps) {
  // One finger or the mouse drags; two fingers scale and rotate. Plain pointer events: @use-gesture's pinch never started for two emulated touches.
  const pointers = useRef(new Map<number, Point>())
  const base = useRef({ s, pts: [] as Point[] })
  const rebase = () => (base.current = { s, pts: [...pointers.current.values()] })
  const move = (id: number, p: Point) => {
    if (!pointers.current.has(id)) return
    pointers.current.set(id, p)
    const pts = [...pointers.current.values()]
    const { s: from, pts: start } = base.current
    if (pts.length === 1 && start.length === 1) {
      const r = layer()
      onPatch({ x: clamp(from.x + (p.x - start[0].x) / r.width, 0, 1), y: clamp(from.y + (p.y - start[0].y) / r.height, 0, 1) })
    } else if (pts.length === 2 && start.length === 2) {
      const [d0, d1] = [Math.hypot(start[1].x - start[0].x, start[1].y - start[0].y), Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)]
      const turn = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) - Math.atan2(start[1].y - start[0].y, start[1].x - start[0].x)
      if (d0) onPatch({ scale: clamp((from.scale * d1) / d0, MIN_SCALE, MAX_SCALE), rotation: from.rotation + turn })
    }
  }
  const release = (id: number) => {
    pointers.current.delete(id)
    rebase()
  }
  // Dragging the corner handle scales and rotates around the center (the only way with a mouse, and easier than a pinch on a small sticker).
  const handleMove = (e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = layer()
    const vx = e.clientX - (r.left + s.x * r.width)
    const vy = e.clientY - (r.top + s.y * r.height)
    // The handle's center sits (HANDLE_GAP, HANDLE_GAP) px past the box corner, in the sticker's own frame:
    // |v|^2 = (w/2 + g)^2 + (w/(2*aspect) + g)^2, solved for the width w.
    const k = 1 / def.aspect
    const [qa, qb, qc] = [(1 + k * k) / 4, HANDLE_GAP * (1 + k), 2 * HANDLE_GAP ** 2 - (vx * vx + vy * vy)]
    const width = Math.max(0, (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa))
    onPatch({ scale: clamp(width / r.width, MIN_SCALE, MAX_SCALE), rotation: Math.atan2(vy, vx) - Math.atan2((width * k) / 2 + HANDLE_GAP, width / 2 + HANDLE_GAP) })
  }
  return (
    <div
      data-sticker={s.id}
      className="absolute"
      style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.scale * 100}%`, aspectRatio: def.aspect, transform: `translate(-50%, -50%) rotate(${s.rotation}rad)` }}
    >
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          rebase()
          onSelect()
        }}
        onPointerMove={(e) => move(e.pointerId, { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        className={`size-full cursor-grab touch-none ${selected ? 'outline outline-2 outline-white drop-shadow-[0_0_2px_var(--accent)]' : ''}`}
      >
        <StickerArt def={def} onError={onError} className="pointer-events-none size-full" />
      </div>
      {selected && (
        <>
          <button type="button" aria-label="Xoá sticker" onClick={onRemove} className="absolute -left-[46px] -top-[46px] grid size-11 place-items-center">
            <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-text shadow">×</span>
          </button>
          <div
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={handleMove}
            role="slider"
            aria-label="Kéo để phóng to, xoay"
            aria-valuenow={Math.round(s.scale * 100)}
            className="absolute -bottom-[46px] -right-[46px] grid size-11 cursor-nwse-resize touch-none place-items-center"
          >
            <span className="size-7 rounded-full border-2 border-white bg-accent shadow" />
          </div>
        </>
      )}
    </div>
  )
}

/** Placed stickers over the sheet preview: drag, pinch, corner handle, delete. Positions are 0-1 of the sheet. */
export function StickerLayer({ stickers, onChange }: StickerLayerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const markFailed = useCallback(() => setFailed(true), [])
  const remove = (id: string) => {
    onChange(stickers.filter((s) => s.id !== id))
    setSelectedId(null)
  }

  useEffect(() => {
    if (!selectedId) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        remove(selectedId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div ref={ref} role="group" aria-label="Sticker trên ảnh" className="absolute inset-0" onPointerDown={(e) => e.target === e.currentTarget && setSelectedId(null)}>
      {stickers.map((s) => {
        const def = findSticker(s.stickerId)
        return (
          def && (
            <Item
              key={s.id}
              sticker={s}
              def={def}
              selected={s.id === selectedId}
              layer={() => ref.current!.getBoundingClientRect()}
              onSelect={() => setSelectedId(s.id)}
              onPatch={(patch) => onChange(stickers.map((x) => (x.id === s.id ? { ...x, ...patch } : x)))}
              onRemove={() => remove(s.id)}
              onError={markFailed}
            />
          )
        )
      })}
      {failed && <p role="status" className="absolute inset-x-0 bottom-1 text-center text-xs text-white drop-shadow">Không tải được sticker</p>}
    </div>
  )
}
