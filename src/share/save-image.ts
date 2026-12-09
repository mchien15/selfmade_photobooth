// Stub, owned by Phase 06: plain <a download>.
export async function saveImage(canvas: HTMLCanvasElement, filename = 'photobooth.jpg'): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
  if (!blob) throw new Error('saveImage: canvas.toBlob returned null')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
