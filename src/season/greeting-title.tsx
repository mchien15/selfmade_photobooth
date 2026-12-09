import type { Theme } from './theme'

/** "Wishing you a" rule and the script "Merry Christmas" title, shared by the start screen and the laptop result lockup. */
export function GreetingTitle({ theme }: { theme: Theme }) {
  return (
    <>
      <p className="scene-rule">Wishing you a</p>
      <h1 aria-label="Merry Christmas" className="scene-title">
        {theme === 'pine' ? (
          <>
            <span><i>M</i>erry</span>
            <span><i>C</i>hristmas</span>
          </>
        ) : (
          <>
            <span>Merry</span>
            <span>Christmas</span>
          </>
        )}
      </h1>
    </>
  )
}
