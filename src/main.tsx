import { createRoot } from 'react-dom/client'
import '@fontsource-variable/playfair-display/index.css'
import '@fontsource-variable/playfair-display/wght-italic.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import './styles/app.css'
import { App } from './app'
import { DebugScreen } from './debug/debug-screen'
import { loadAppFonts } from './content/fonts'

void loadAppFonts()
// No router: iOS 17.4 turns the camera black on URL changes. /debug is detected once at load.
const Root = location.pathname === '/debug' ? DebugScreen : App
createRoot(document.getElementById('root')!).render(<Root />)
