import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles/app.css'
import App from './ui/App'
import { Intro } from './ui/Intro'
import { inTauri } from './notify/native'

// Copia para usar la web sin internet. La app instalada ya trae sus archivos: ahí solo mostraría una versión vieja al actualizar.
if (import.meta.env.PROD && !inTauri() && 'serviceWorker' in navigator)
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Intro />
  </StrictMode>,
)
