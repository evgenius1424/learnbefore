import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/fonts.css'
import './app/styles.css'
import { App } from './app/App'

void Promise.race([
  Promise.all(['400 16px "Inter Variable"', '600 16px "Inter Variable"', '400 16px "Source Serif 4 Variable"'].map((font) => document.fonts.load(font))),
  new Promise((resolve) => setTimeout(resolve, 1000)),
]).finally(() => requestAnimationFrame(() => document.body.classList.add('ready')))

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
