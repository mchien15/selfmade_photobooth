/** Short name for the camera menu: no vendor id, no "Built-in", no trailing "Camera". The full name stays in the title. */
export function shortCameraLabel(label: string): string {
  const short = label
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\bbuilt-in\b\s*/gi, '')
    .replace(/\s+camera$/i, '')
    .trim()
  return short || label.trim()
}
