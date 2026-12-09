import { createRoot } from 'react-dom/client'
import '@fontsource-variable/lexend/index.css'
import './styles/app.css'
import { App } from './app'
import { DebugScreen } from './debug/debug-screen'
import { loadAppFonts } from './content/fonts'

void loadAppFonts()
// No router: iOS 17.4 turns the camera black on URL changes. /debug is detected once at load.
const Root = location.pathname === '/debug' ? DebugScreen : App
createRoot(document.getElementById('root')!).render(<Root />)
