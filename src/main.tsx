import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles/app.css'
import App from './ui/App'
import { Intro } from './ui/Intro'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Intro />
  </StrictMode>,
)
