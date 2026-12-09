import type { Ctx2D, FramePainter } from '../../../../contracts'
import { fillAll, slotMats } from '../draw'

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** Round postmark: label running along the top arc, capture date in the middle. Also used by the letter and postcard frames. */
export function drawPostmark(ctx: Ctx2D, x: number, y: number, r: number, label: string, date: Date, color = 'rgba(60,40,40,0.78)'): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  for (const [k, w] of [[1, 0.05], [0.68, 0.03]]) {
    ctx.lineWidth = r * w
    ctx.beginPath()
    ctx.arc(x, y, r * k, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `${r * 0.2}px "Yeseva One"`
  const chars = [...label]
  const span = Math.min(Math.PI * 1.4, chars.length * 0.21)
  chars.forEach((ch, i) => {
    const a = -Math.PI / 2 - span / 2 + ((i + 0.5) * span) / chars.length
    ctx.save()
    ctx.translate(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillText(ch, 0, 0)
    ctx.restore()
  })
  ctx.font = `${r * 0.24}px "Yeseva One"`
  ctx.fillText(`${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}`, x, y - r * 0.08)
  ctx.fillText(String(date.getFullYear()), x, y + r * 0.24)
  ctx.restore()
}

/** Check boxes of the NAUGHTY / NICE line; the tick follows `values.list`. */
export const LIST_BOXES = { NAUGHTY: { x: 80, y: 1723, size: 44 }, NICE: { x: 470, y: 1723, size: 44 } } as const

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    slotMats(ctx, slots, colors.border, 14)
    ctx.strokeStyle = colors.ink
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(60, 1612)
    ctx.lineTo(size.width - 60, 1612)
    ctx.moveTo(80, 1688) // line the name is written on
    ctx.lineTo(860, 1688)
    ctx.stroke()
    for (const b of Object.values(LIST_BOXES)) ctx.strokeRect(b.x, b.y, b.size, b.size)
  },
  paintOverlay(ctx, { colors, values, date }) {
    drawPostmark(ctx, 960, 140, 100, 'NORTH POLE', date, colors.ink)
    const box = values.list === 'NAUGHTY' ? LIST_BOXES.NAUGHTY : LIST_BOXES.NICE
    ctx.strokeStyle = colors.ink
    ctx.lineWidth = 8
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(box.x + 8, box.y + 24)
    ctx.lineTo(box.x + 19, box.y + 36)
    ctx.lineTo(box.x + 54, box.y - 10)
    ctx.stroke()
  },
}

export default painter
