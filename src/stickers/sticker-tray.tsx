import { useState } from 'react'
import type { PlacedSticker } from '../contracts'
import { StickerArt } from './sticker-art'
import { MAX_STICKERS, stickerCatalog, type StickerDef } from './sticker-catalog'

interface Props {
  stickers: PlacedSticker[]
  onChange: (stickers: PlacedSticker[]) => void
}

const groups = [...new Set(stickerCatalog.map((s) => s.group))]

/** Opens with a button; tapping a sticker adds it to the middle of the sheet. */
export function StickerTray({ stickers, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const full = stickers.length >= MAX_STICKERS
  const add = (def: StickerDef) => onChange([...stickers, { id: crypto.randomUUID(), stickerId: def.id, x: 0.5, y: 0.5, scale: 0.2, rotation: 0 }])
  return (
    <section className="flex flex-col gap-2">
      <h2 className="section-label">Sticker</h2>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="tag-button self-start bg-surface text-sm aria-expanded:border-rose-ring aria-expanded:bg-rose">
        {open ? 'Đóng khay sticker' : 'Mở khay sticker'}
      </button>
      {open && (
        <div className={`flex flex-col gap-3 ${full ? 'opacity-50' : ''}`}>
          {full && <p role="status" className="text-sm">Tối đa {MAX_STICKERS} sticker</p>}
          {groups.map((group) => (
            <div key={group} className="flex flex-col gap-1.5">
              <p className="meta">{group}</p>
              <div className="flex flex-wrap gap-1.5">
                {stickerCatalog.filter((s) => s.group === group).map((def) => (
                  <button key={def.id} type="button" aria-label={def.name} title={def.name} disabled={full} onClick={() => add(def)}
                    className="rounded-xl border border-line bg-surface p-1 hover:border-rose-ring hover:bg-rose">
                    <StickerArt def={def} className="h-10 w-auto" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
