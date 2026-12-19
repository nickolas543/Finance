type FileBridge = { shareText(name: string, mime: string, text: string): void }

/** Guarda un archivo de texto. En Android se abre "Compartir" (Drive, WhatsApp, Archivos…); en la PC va a Descargas. */
export function saveTextFile(name: string, mime: string, text: string): void {
  const bridge = (window as { FinanceFiles?: FileBridge }).FinanceFiles
  if (bridge) return bridge.shareText(name, mime, text)
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
