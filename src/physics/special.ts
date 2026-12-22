/** Integrales seno y coseno, por regla de Simpson compuesta sobre integrandos regulares. */
const EULER = 0.5772156649015329

export function simpson(f: (x: number) => number, a: number, b: number, n: number): number {
  const m = n % 2 ? n + 1 : n
  const h = (b - a) / m
  let s = f(a) + f(b)
  for (let i = 1; i < m; i++) s += (i % 2 ? 4 : 2) * f(a + i * h)
  return (s * h) / 3
}

const steps = (x: number) => Math.max(200, Math.ceil(x * 40))

/** Si(x) = ∫₀ˣ sen(t)/t dt */
export const Si = (x: number) =>
  simpson((t) => (t < 1e-8 ? 1 : Math.sin(t) / t), 0, x, steps(x))

/** Cin(x) = ∫₀ˣ (1 − cos t)/t dt */
export const Cin = (x: number) =>
  simpson((t) => (t < 1e-8 ? 0 : (2 * Math.sin(t / 2) ** 2) / t), 0, x, steps(x))

/** Ci(x) = γ + ln x − Cin(x) */
export const Ci = (x: number) => EULER + Math.log(x) - Cin(x)
export { EULER }
