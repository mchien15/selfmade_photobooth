import './noel-theme.css'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const SPARKLES = [
  { x: 12, y: 18, r: 14 },
  { x: 84, y: 14, r: 18 },
  { x: 24, y: 76, r: 12 },
  { x: 74, y: 70, r: 16 },
  { x: 50, y: 40, r: 10 },
]

/** Gold 4-point stars flash for 600 ms each time `burst` (a counter that bumps at each shot) changes. Renders nothing outside the season. */
export function ShutterSparkle({ burst }: { burst: number }) {
  if (burst === 0 || reducedMotion() || document.documentElement.dataset.season !== 'noel') return null
  return (
    <div key={burst} aria-hidden="true" data-season-sparkle className="pointer-events-none absolute inset-0">
      {SPARKLES.map((s, i) => (
        <svg key={i} viewBox="0 0 24 24" className="season-sparkle absolute fill-[#D4AF37]" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r * 2, animationDelay: `${i * 60}ms` }}>
          <path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5Z" />
        </svg>
      ))}
    </div>
  )
}
