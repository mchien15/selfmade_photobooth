/** "1,5×" for 1.5. */
const label = (level: number) => `${String(level).replace('.', ',')}×`

/** Zoom levels as pills at the bottom of the preview, like the iPhone camera. Renders nothing when only 1× is available. */
export function ZoomPills({ levels, value, onChange }: { levels: number[]; value: number; onChange: (level: number) => void }) {
  if (levels.length < 2) return null
  return (
    <div role="radiogroup" aria-label="Thu phóng" className="absolute inset-x-0 bottom-2 z-10 mx-auto flex w-fit items-center gap-1 rounded-full bg-text/60 p-1 text-sm text-bg">
      {levels.map((level) => (
        <label key={level} className="relative grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-full px-2.5 tabular-nums has-checked:bg-bg has-checked:text-text has-focus-visible:outline-3 has-focus-visible:outline-bg">
          <input type="radio" name="zoom" aria-label={`Thu phóng ${String(level).replace('.', ',')} lần`} checked={value === level} onChange={() => onChange(level)} className="input-cover" />
          {label(level)}
        </label>
      ))}
    </div>
  )
}
