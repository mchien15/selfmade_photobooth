import type { Ctx2D, FramePainter } from '../../../../contracts'
import { fillAll } from '../draw'

// 9x9 knit charts: '#' = contrast stitch
const SNOWFLAKE = ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....']
const TREE = ['....#....', '...###...', '..#####..', '...###...', '..#####..', '.#######.', '....#....', '....#....', '.........']
const REINDEER = ['#.#...#.#', '#.#...#.#', '.###.###.', '..#####..', '..#.#.#..', '..#####..', '...###...', '....#....', '....#....']
const MOTIFS = [SNOWFLAKE, TREE, REINDEER]
const CELL = 14
const GAP = 2 // blank columns between motifs

/** One knitted band: checker edge, solid line, blank, 9 motif rows, blank, solid line, checker edge. */
function knitBand(ctx: Ctx2D, y: number, width: number, fg: string, accent: string) {
  const cols = Math.ceil(width / CELL)
  const stitch = (col: number, row: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(col * CELL, y + row * CELL, CELL, CELL)
  }
  for (let c = 0; c < cols; c++) {
    if (c % 2 === 0) for (const r of [0, 14]) stitch(c, r, accent)
    for (const r of [1, 13]) stitch(c, r, fg)
    const m = Math.floor(c / (9 + GAP))
    const local = c % (9 + GAP)
    if (local >= 9) continue
    MOTIFS[m % MOTIFS.length].forEach((line, i) => {
      if (line[local] === '#') stitch(c, 3 + i, fg)
    })
  }
}

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    fillAll(ctx, size, colors.bg)
    knitBand(ctx, 0, size.width, colors.fg, colors.accent)
    knitBand(ctx, 1590, size.width, colors.fg, colors.accent)
  },
}

export default painter
