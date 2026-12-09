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
  // Mouse has no two-finger pinch (fingers pinch, so the handle is hidden on touch screens): dragging the corner handle scales and rotates around the center.
  const handleMove = (e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = layer()
    const vx = e.clientX - (r.left + s.x * r.width)
    const vy = e.clientY - (r.top + s.y * r.height)
    const width = (2 * Math.hypot(vx, vy)) / Math.hypot(1, 1 / def.aspect)
    onPatch({ scale: clamp(width / r.width, MIN_SCALE, MAX_SCALE), rotation: Math.atan2(vy, vx) - Math.atan2(1 / def.aspect, 1) })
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
          <button type="button" aria-label="Xoá sticker" onClick={onRemove} className="absolute -left-3 -top-3 grid size-7 place-items-center rounded-full bg-accent text-accent-text shadow">×</button>
          <div onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={handleMove} role="slider" aria-label="Kéo để phóng to, xoay" aria-valuenow={Math.round(s.scale * 100)} className="absolute -bottom-3 -right-3 hidden size-7 cursor-nwse-resize pointer-fine:block touch-none rounded-full border-2 border-white bg-accent shadow" />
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
