const EASE = 'cubic-bezier(.2,.7,.2,1)'
/** The running reveal: Chrome crashes if a new view transition starts while it still animates. */
let reveal: Animation | undefined
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs `update` (a synchronous DOM change) with a circular reveal of the new look from the centre of `from`. No View Transitions: a 250 ms fade of the page. Reduced motion: instant. */
export function revealTheme(from: HTMLElement | undefined, update: () => void) {
  if (reduced()) return update()
  if (!document.startViewTransition) {
    update()
    document.getElementById('root')?.animate({ opacity: [0.55, 1] }, { duration: 250, easing: 'ease-out' })
    return
  }
  const r = from?.getBoundingClientRect()
  const x = r ? r.x + r.width / 2 : innerWidth / 2
  const y = r ? r.y + r.height / 2 : innerHeight / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  reveal?.cancel()
  const t = document.startViewTransition(update)
  // A skipped transition rejects `ready`; nothing to do then.
  t.ready.then(
    () => {
      reveal = document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: EASE, pseudoElement: '::view-transition-new(root)' },
      )
    },
    () => {},
  )
}
