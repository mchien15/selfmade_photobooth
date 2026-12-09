/** Big number over the preview. Renders nothing when no countdown runs. */
export function CountdownOverlay({ count }: { count: number | null }) {
  return (
    <div aria-live="assertive" className="pointer-events-none absolute inset-0 grid place-items-center">
      {count !== null && count > 0 && (
        <span key={count} className="countdown-number font-display text-[min(40vh,14rem)] leading-none text-accent-text">
          {count}
        </span>
      )}
    </div>
  )
}
