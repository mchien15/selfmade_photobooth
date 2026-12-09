import { expect, it } from 'vitest'
import { crc32, dosDateTime, zipStore } from './zip'

const bytes = (s: string) => new TextEncoder().encode(s)

it('crc32 matches the standard check value', () => {
  expect(crc32(bytes('123456789'))).toBe(0xcbf43926)
})

it('writes local headers, a central directory and an end record', async () => {
  const files = [
    { name: 'a.jpg', data: bytes('123456789') },
    { name: 'b.jpg', data: bytes('hello') },
  ]
  const zip = await zipStore(files).arrayBuffer()
  const v = new DataView(zip)
  // End record is last: no comment, 2 entries.
  const end = zip.byteLength - 22
  expect(v.getUint32(end, true)).toBe(0x06054b50)
  expect(v.getUint16(end + 10, true)).toBe(2)
  // Central directory entries point at local headers that hold the same name, size and CRC.
  let cd = v.getUint32(end + 16, true)
  for (const f of files) {
    expect(v.getUint32(cd, true)).toBe(0x02014b50)
    expect(v.getUint16(cd + 10, true)).toBe(0) // stored, not deflated
    expect(v.getUint32(cd + 16, true)).toBe(crc32(f.data))
    expect(v.getUint32(cd + 20, true)).toBe(f.data.length)
    const local = v.getUint32(cd + 42, true)
    expect(v.getUint32(local, true)).toBe(0x04034b50)
    expect(v.getUint32(local + 14, true)).toBe(crc32(f.data))
    const nameLength = v.getUint16(local + 26, true)
    expect(new TextDecoder().decode(new Uint8Array(zip, local + 30, nameLength))).toBe(f.name)
    expect(new Uint8Array(zip, local + 30 + nameLength, f.data.length)).toEqual(f.data)
    cd += 46 + v.getUint16(cd + 28, true)
  }
  expect(cd).toBe(end)
})

it('writes the given local date and time in DOS format', async () => {
  expect(dosDateTime(new Date(2026, 11, 9, 17, 31, 6))).toEqual({ date: ((2026 - 1980) << 9) | (12 << 5) | 9, time: (17 << 11) | (31 << 5) | 3 })
  const v = new DataView(await zipStore([{ name: 'a', data: bytes('x') }], new Date(2026, 11, 9, 17, 31, 6)).arrayBuffer())
  expect(v.getUint16(10, true)).toBe((17 << 11) | (31 << 5) | 3)
  expect(v.getUint16(12, true)).toBe(((2026 - 1980) << 9) | (12 << 5) | 9)
})
