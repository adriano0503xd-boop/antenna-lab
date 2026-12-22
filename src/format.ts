import { DEG } from './physics/antenna'
/** Número con cifras significativas, sin notación exponencial en rangos habituales. */
export function sig(x: number, n = 4): string {
  if (x === Infinity) return '∞'
  if (x === -Infinity) return '−∞'
  if (!Number.isFinite(x)) return '—'
  if (x === 0) return '0'
  const a = Math.abs(x)
  const s = a >= 1e6 || a < 1e-4 ? x.toExponential(n - 1) : x.toFixed(Math.max(0, n - 1 - Math.floor(Math.log10(a))))
  return s.replace('-', '−')
}
export const fix = (x: number, n = 2) =>
  x === Infinity ? '∞' : x === -Infinity ? '−∞' : (Object.is(+x.toFixed(n), -0) ? (0).toFixed(n) : x.toFixed(n)).replace('-', '−')
export const deg = (rad: number, n = 1) => `${fix(rad * DEG, n)}°`

type Unit = [number, string]
const pick = (x: number, us: Unit[]): Unit => us.find(([m]) => Math.abs(x) >= m * 0.9999) ?? us[us.length - 1]
export const eng = (x: number, us: Unit[], n = 4) => {
  if (x === 0) return `0 ${us[us.length - 1][1]}`
  const [m, u] = pick(x, us)
  return `${sig(x / m, n)} ${u}`
}
export const FREQ: Unit[] = [[1e9, 'GHz'], [1e6, 'MHz'], [1e3, 'kHz'], [1, 'Hz']]
export const LEN: Unit[] = [[1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'µm']]
export const POW: Unit[] = [[1e3, 'kW'], [1, 'W'], [1e-3, 'mW'], [1e-6, 'µW'], [1e-9, 'nW']]
export const CUR: Unit[] = [[1, 'A'], [1e-3, 'mA'], [1e-6, 'µA']]
export const VPM: Unit[] = [[1, 'V/m'], [1e-3, 'mV/m'], [1e-6, 'µV/m']]
export const WM2: Unit[] = [[1, 'W/m²'], [1e-3, 'mW/m²'], [1e-6, 'µW/m²'], [1e-9, 'nW/m²'], [1e-12, 'pW/m²']]
export const fHz = (x: number, n = 4) => eng(x, FREQ, n)
export const fM = (x: number, n = 4) => eng(x, LEN, n)
export const fW = (x: number, n = 4) => eng(x, POW, n)
/** Acepta coma o punto decimal. */
export function parseNum(s: string): number {
  const t = s.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.')
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN
}
export const typeName = (t: 'dipole' | 'monopole') => (t === 'dipole' ? 'Dipolo lineal' : 'Monopolo vertical')
