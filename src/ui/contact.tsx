import type { MouseEvent, ReactNode } from 'react'
import { t } from '../i18n'
import { inTauri } from '../notify/native'

export const CONTACT_EMAIL = 'financee0611@gmail.com'
/**
 * WhatsApp para pedir códigos y ayuda, con el código de país y sin espacios (por ejemplo 51987654321).
 * Viene de VITE_WHATSAPP en .env.local, que no se sube al repositorio. Si falta, la app solo muestra el correo.
 */
export const whatsappNumber = (): string => ((import.meta.env.VITE_WHATSAPP as string | undefined) ?? '').replace(/\D/g, '')

/** El número como se lee en Perú: "987 654 321". */
export const whatsappShown = (): string => whatsappNumber().replace(/^51/, '').replace(/(\d{3})(?=\d)/g, '$1 ')

/** Abre el chat con un mensaje ya escrito, en el idioma de la app. */
export const whatsappUrl = (text = t('Hola, quiero activar Finance.')) => `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(text)}`

/** Abre un enlace fuera de la app: en la app instalada, en WhatsApp, el correo o el navegador del equipo. */
export function openExternal(url: string) {
  if (inTauri()) void import('@tauri-apps/plugin-opener').then(m => m.openUrl(url)).catch(() => {})
  else window.open(url, '_blank', 'noopener')
}

export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const open = (e: MouseEvent) => {
    if (!inTauri()) return
    e.preventDefault()
    openExternal(href)
  }
  return <a href={href} className={className} target="_blank" rel="noopener noreferrer" onClick={open}>{children}</a>
}

/** Correo y WhatsApp en una línea, para textos legales y avisos. */
export function ContactLinks() {
  return (
    <>
      <ExternalLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</ExternalLink>
      {whatsappNumber() && <> {t('o por WhatsApp al')} <ExternalLink href={whatsappUrl(t('Hola, tengo una consulta sobre Finance.'))}>{whatsappShown()}</ExternalLink></>}
    </>
  )
}
