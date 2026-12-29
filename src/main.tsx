import '@fontsource-variable/manrope'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { applyTheme, savedTheme } from './lib/themes'
import './styles.css'

const theme = savedTheme()
applyTheme(theme) // before the first paint, so the page never flashes the wrong colors

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App initialTheme={theme} />
  </StrictMode>,
)
