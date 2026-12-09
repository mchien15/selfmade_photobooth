// Copies the MediaPipe wasm runtime next to the app so it loads from our own origin (CSP: no CDN).
import { cpSync, mkdirSync } from 'node:fs'

mkdirSync('public/mediapipe', { recursive: true })
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe', { recursive: true })
