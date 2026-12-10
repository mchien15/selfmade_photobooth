import { shortCameraLabel } from './camera-label'

/** Camera menu; hidden with fewer than 2 cameras. Shows a short name; the full name is the title. */
export function CameraPicker({
  devices,
  deviceId,
  onChange,
}: {
  devices: MediaDeviceInfo[]
  deviceId: string | null
  onChange: (deviceId: string) => void
}) {
  if (devices.length < 2) return null
  return (
    <label className="relative block shrink-0" title={devices.find((d) => d.deviceId === deviceId)?.label}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
        <circle cx="12" cy="13" r="3.2" />
      </svg>
      <select aria-label="Chọn camera" value={deviceId ?? ''} onChange={(e) => onChange(e.target.value)} className="h-10 max-w-[6.5rem] min-[1400px]:max-w-[8.5rem] truncate rounded-full bg-bg pl-9 pr-2 text-sm">
        {devices.map((d, i) => (
          <option key={d.deviceId} value={d.deviceId} title={d.label}>
            {shortCameraLabel(d.label) || `Camera ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  )
}
