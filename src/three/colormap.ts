type RGB = [number, number, number]
/** Aproximación polinómica de Turbo (Google, 2019) */
function turbo(x: number): RGB {
  const p = (c: number[]) => c.reduceRight((s, k) => s * x + k, 0)
  return [
    p([0.13572138, 4.6153926, -42.66032258, 132.13108234, -152.94239396, 59.28637943]),
    p([0.09140261, 2.19418839, 4.84296658, -14.18503333, 4.27729857, 2.82956604]),
    p([0.1066733, 12.64194608, -60.58204836, 110.36276771, -89.90310912, 27.34824973]),
  ]
}
const V: RGB[] = [[68, 1, 84], [72, 40, 120], [62, 74, 137], [49, 104, 142], [38, 130, 142], [31, 158, 137], [53, 183, 121], [109, 205, 89], [180, 222, 44], [253, 231, 37]]
function viridis(x: number): RGB {
  const t = x * (V.length - 1), i = Math.min(V.length - 2, Math.floor(t)), f = t - i
  return [0, 1, 2].map((k) => (V[i][k] * (1 - f) + V[i + 1][k] * f) / 255) as RGB
}
export function cmap(name: 'turbo' | 'viridis', x: number): RGB {
  const t = Math.max(0, Math.min(1, x))
  return (name === 'turbo' ? turbo(0.05 + 0.88 * t) // sin los extremos casi negros
     : viridis(t)).map((v) => Math.max(0, Math.min(1, v))) as RGB
}
export const css = ([r, g, b]: RGB) => `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`
export const stops = (name: 'turbo' | 'viridis', n = 12) => Array.from({ length: n + 1 }, (_, i) => css(cmap(name, i / n)))
