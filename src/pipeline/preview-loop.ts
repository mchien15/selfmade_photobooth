// Stub, owned by Phase 03. Returns a stop function.
export function startPreviewLoop(frame: (nowMs: number) => void): () => void {
  let id = requestAnimationFrame(function tick(now) {
    frame(now)
    id = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(id)
}
