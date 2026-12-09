// Phase 10 adds the Noel fonts.
import '@fontsource-variable/fraunces/index.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/charm/latin-400.css'
import '@fontsource/charm/vietnamese-400.css'

export const APP_FONT_FAMILIES = ['Fraunces Variable', 'Be Vietnam Pro', 'Charm']

export async function loadAppFonts(): Promise<void> {
  await Promise.all(APP_FONT_FAMILIES.map((f) => document.fonts.load(`16px "${f}"`, 'Việt')))
}
