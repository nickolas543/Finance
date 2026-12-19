type PrintBridge = { print(title: string): void }

/** Imprime la pantalla actual. En Android usa el puente nativo (MainActivity.kt); `title` será el nombre del PDF. */
export function printPage(title: string): void {
  const bridge = (window as { FinancePrint?: PrintBridge }).FinancePrint
  if (bridge) bridge.print(title)
  else window.print()
}
