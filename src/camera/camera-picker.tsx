/** Camera menu; hidden with fewer than 2 cameras. */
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
    <select aria-label="Chọn camera" value={deviceId ?? ''} onChange={(e) => onChange(e.target.value)} className="h-10 max-w-48 shrink-0 rounded-full bg-bg px-3 text-sm">
      {devices.map((d, i) => (
        <option key={d.deviceId} value={d.deviceId}>
          {d.label || `Camera ${i + 1}`}
        </option>
      ))}
    </select>
  )
}
