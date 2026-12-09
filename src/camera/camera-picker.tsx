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
    <select aria-label="Chọn camera" value={deviceId ?? ''} onChange={(e) => onChange(e.target.value)} className="rounded border px-2 py-1">
      {devices.map((d, i) => (
        <option key={d.deviceId} value={d.deviceId}>
          {d.label || `Camera ${i + 1}`}
        </option>
      ))}
    </select>
  )
}
