// La presentación se apaga en Ajustes, no con "menos movimiento" del sistema: muchos equipos
// tienen las animaciones apagadas solo para ir más rápido y el logo nunca se vería.
const KEY = 'intro'

export const introOn = () => localStorage.getItem(KEY) !== 'off'
export const setIntro = (on: boolean) => (on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off'))
