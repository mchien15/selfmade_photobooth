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
    <select aria-label="Chọn camera" title={devices.find((d) => d.deviceId === deviceId)?.label} value={deviceId ?? ''} onChange={(e) => onChange(e.target.value)} className="h-10 w-24 shrink-0 truncate rounded-full bg-bg px-3 text-sm">
      {devices.map((d, i) => (
        <option key={d.deviceId} value={d.deviceId}>
          {d.label || `Camera ${i + 1}`}
        </option>
      ))}
    </select>
  )
}
