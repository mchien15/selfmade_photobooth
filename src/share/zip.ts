// Store-only ZIP (no compression): JPEGs are already compressed. Limit: no ZIP64, so under 4 GB and 65,535 files.
const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (const b of data) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export interface ZipEntry {
  name: string
  data: Uint8Array
}

/** Little-endian record: [byte length, value] pairs. */
const record = (...fields: [number, number][]) => {
  const out = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)))
  let at = 0
  for (const [size, value] of fields) {
    if (size === 4) out.setUint32(at, value, true)
    else out.setUint16(at, value, true)
    at += size
  }
  return new Uint8Array(out.buffer)
}

/** DOS date and time (local, 2-second steps) as ZIP stores them. */
export function dosDateTime(d: Date) {
  return {
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
  }
}

export function zipStore(entries: ZipEntry[], modified = new Date()): Blob {
  const { date, time } = dosDateTime(modified)
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const { name, data } of entries) {
    const nameBytes = new TextEncoder().encode(name)
    const common: [number, number][] = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc32(data)], [4, data.length], [4, data.length], [2, nameBytes.length], [2, 0]] // 0x0800 = UTF-8 names
    const local = [record([4, 0x04034b50], ...common), nameBytes, data]
    central.push(
      record([4, 0x02014b50], [2, 20], ...common.slice(0, 8), ...([[2, nameBytes.length], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]] as [number, number][])),
      nameBytes,
    )
    parts.push(...local)
    offset += local.reduce((n, p) => n + p.length, 0)
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0)
  const end = record([4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, cdSize], [4, offset], [2, 0])
  return new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' })
}
