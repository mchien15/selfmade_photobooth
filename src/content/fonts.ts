import '@fontsource-variable/fraunces/index.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/charm/latin-400.css'
import '@fontsource/charm/vietnamese-400.css'
import '@fontsource/festive/latin-400.css'
import '@fontsource/festive/vietnamese-400.css'
import '@fontsource/great-vibes/latin-400.css'
import '@fontsource/great-vibes/vietnamese-400.css'
import '@fontsource/yeseva-one/latin-400.css'
import '@fontsource/yeseva-one/vietnamese-400.css'
import '@fontsource/italianno/latin-400.css'
import '@fontsource/italianno/vietnamese-400.css'

export const APP_FONT_FAMILIES = ['Fraunces Variable', 'Be Vietnam Pro', 'Charm', 'Festive', 'Great Vibes', 'Yeseva One', 'Italianno']

export async function loadAppFonts(): Promise<void> {
  // A failed download must not block composing or saving: the CSS fallback font draws instead.
  const results = await Promise.allSettled(APP_FONT_FAMILIES.map((f) => document.fonts.load(`16px "${f}"`, 'Merry Christmas Kỷ niệm ỗữặ')))
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.warn(`font "${APP_FONT_FAMILIES[i]}" failed to load, using fallback`, r.reason)
  })
}
