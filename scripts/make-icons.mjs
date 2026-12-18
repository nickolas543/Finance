// Genera los PNG del manifest a partir de public/favicon.svg usando Chromium de Playwright.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const svg = readFileSync('public/favicon.svg', 'utf8')
const maskable = svg.replace('rx="112"', 'rx="0"').replace('<path', '<g transform="translate(51 51) scale(0.8)"><path').replace('</svg>', '</g></svg>').replace(/(<text[^>]*>S\/<\/text>)/, '$1')
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, src, size] of [['icon-192.png', svg, 192], ['icon-512.png', svg, 512], ['maskable-512.png', maskable, 512], ['apple-touch-icon.png', maskable, 180]]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
  await page.screenshot({ path: `public/icons/${name}`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
}
await browser.close()
console.log('iconos listos')
