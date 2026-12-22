export interface Cx { re: number; im: number }
export const cx = (re: number, im = 0): Cx => ({ re, im })
export const add = (a: Cx, b: Cx) => cx(a.re + b.re, a.im + b.im)
export const sub = (a: Cx, b: Cx) => cx(a.re - b.re, a.im - b.im)
export const mul = (a: Cx, b: Cx) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re)
export function div(a: Cx, b: Cx): Cx {
  const d = b.re * b.re + b.im * b.im
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d)
}
export const abs = (a: Cx) => Math.hypot(a.re, a.im)
export const phaseDeg = (a: Cx) => (Math.atan2(a.im, a.re) * 180) / Math.PI

/** Γ = (Z_A − Z₀)/(Z_A + Z₀), con Z₀ real */
export const gammaFromZ = (z: Cx, z0: number) => div(sub(z, cx(z0)), add(z, cx(z0)))
/** Z = Z₀(1 + Γ)/(1 − Γ) */
export const zFromGamma = (g: Cx, z0: number) => {
  const z = div(add(cx(1), g), sub(cx(1), g))
  return cx(z.re * z0, z.im * z0)
}

export interface MatchResult {
  gamma: Cx; mag: number; phase: number; vswr: number
  /** Pérdida de retorno, dB (positiva) */
  rl: number
  /** Fracción de potencia aceptada, 1 − |Γ|² */
  accepted: number
  /** Pérdida por desadaptación, dB (positiva) */
  mismatchDb: number
  z: Cx
}
export function analyzeMatch(R: number, X: number, z0: number): MatchResult {
  const gamma = gammaFromZ(cx(R, X), z0)
  const mag = Math.min(abs(gamma), 1)
  const accepted = 1 - mag * mag
  return {
    gamma, mag, accepted,
    phase: mag < 1e-12 ? 0 : phaseDeg(gamma),
    vswr: mag >= 1 ? Infinity : (1 + mag) / (1 - mag),
    rl: mag < 1e-12 ? Infinity : -20 * Math.log10(mag),
    mismatchDb: accepted <= 0 ? Infinity : -10 * Math.log10(accepted),
    z: cx(R / z0, X / z0),
  }
}
