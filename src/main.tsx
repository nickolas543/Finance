import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles/app.css'
import App from './ui/App'
import { Intro } from './ui/Intro'
import { introOn } from './ui/introSetting'
import { inTauri } from './notify/native'
import { initLang } from './i18n'

// Copia para usar la web sin internet. La app instalada ya trae sus archivos: ahí solo mostraría una versión vieja al actualizar.
if (import.meta.env.PROD && !inTauri() && 'serviceWorker' in navigator)
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}))

// Mantener el dedo sobre un botón del menú no debe "despegar" un enlace ni abrir el menú del navegador.
document.addEventListener('dragstart', e => e.preventDefault())
document.addEventListener('contextmenu', e => {
  if (e.target instanceof Element && e.target.closest('a[href^="/"], button')) e.preventDefault()
})

if (!introOn()) document.documentElement.classList.add('calm')

void initLang().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <Intro />
    </StrictMode>,
  ),
)
