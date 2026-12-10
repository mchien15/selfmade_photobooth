# Photobooth

A browser webcam photobooth. Capture a few shots, pick a backdrop, color preset and frame, then save the sheet. Everything runs in the browser; photos are never uploaded.

## Run

```
pnpm install
pnpm run dev        # http://localhost:5173 (camera works on localhost)
pnpm run check      # typecheck + unit tests + build
pnpm run e2e        # Playwright, fake camera (E2E_PORT=5391 to pick another port)
```

`/debug` shows camera and pipeline checks.

## Add a backdrop or frame

Content is discovered by folder; no list to edit.

- Backdrop: add `src/content/<pack>/backdrops/NN-name.ts` (default export a `BackdropDef`). `NN` sets the order.
- Frame: add a folder `src/content/<pack>/frames/NN-name/` with `frame.json`, and optionally `paint.ts` or `background.png`.

Shared types and the draw order are in `src/contracts.ts`.

## License

Code: MIT. Assets under `src/content/`: see each frame's `credits` field. Fonts: SIL OFL (Fontsource). Emoji stickers: Fluent Emoji, MIT. Noel start screen images in `src/season/assets/`: generated with Qwen-Image and Qwen-Image-Lightning (both Apache-2.0), background removed with macOS Vision.
