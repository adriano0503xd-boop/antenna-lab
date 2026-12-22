/**
 * Modelo analítico de antenas lineales delgadas con distribución de corriente sinusoidal.
 * Dipolo de longitud l en el espacio libre y monopolo de altura h sobre un plano
 * conductor perfecto e infinito (principio de las imágenes: dipolo equivalente l = 2h).
 * Unidades SI en todas las funciones; ángulos en radianes salvo que se indique.
 */
import { simpson, Si, Ci, EULER } from './special'

export const C0 = 299792458 // m/s, exacta por definición del SI
export const ETA0 = 376.730313668 // Ω, impedancia intrínseca del vacío
export const DEG = 180 / Math.PI

export type AntennaType = 'dipole' | 'monopole'

export interface AntennaParams {
  type: AntennaType
  /** Frecuencia, Hz */
  freq: number
  /** Longitud total l del dipolo o altura h del monopolo, m */
  length: number
  /** Potencia aceptada en los terminales, W */
  pAcc: number
  /** Eficiencia de radiación, 0..1 */
  eff: number
}

export interface Lobe {
  /** Ángulo polar del máximo, rad */
  theta: number
  /** Nivel de potencia relativo al máximo absoluto, dB */
  db: number
  main: boolean
}

export interface AntennaResult {
  params: AntennaParams
  lambda: number
  k: number
  /** Longitud eléctrica: l/λ (dipolo) o h/λ (monopolo) */
  elec: number
  /** k·l/2 (dipolo) o k·h (monopolo) */
  kh: number
  fMax: number
  /** ∫ f² senθ dθ en la región donde existe radiación */
  Q: number
  D: number
  DdBi: number
  G: number
  GdBi: number
  pRad: number
  pLoss: number
  /** Resistencia de radiación referida al máximo de corriente, Ω */
  Rr: number
  /** Resistencia de radiación referida a la entrada; null si la corriente de entrada tiende a cero */
  Rin: number | null
  /** Amplitud (pico) del máximo de corriente, A */
  I0: number
  Umax: number
  eirp: number
  /** Ancho de haz de media potencia en el plano E, rad */
  hpbw: number
  hpbwEdges: [number, number]
  /** El haz está recortado por el plano de tierra */
  hpbwTruncated: boolean
  lobes: Lobe[]
  mainDirs: number[]
  nulls: number[]
  /** Distancia mínima de campo lejano, m */
  rFar: number
}

/** Rango de longitud eléctrica admitido por la interfaz */
export const ELEC_MIN = 0.001
export const ELEC_MAX = 10

export const wavelength = (f: number) => C0 / f
export const wavenumber = (f: number) => (2 * Math.PI * f) / C0
export const halfWaveLength = (f: number) => C0 / (2 * f)
export const quarterWaveLength = (f: number) => C0 / (4 * f)
export const toDb = (x: number) => (x > 0 ? 10 * Math.log10(x) : -Infinity)

/**
 * Factor de campo f(θ) = [cos(kh·cosθ) − cos(kh)] / senθ.
 * Se evalúa como producto de senos para evitar la cancelación numérica con kh pequeño.
 */
export function fieldFactor(theta: number, kh: number): number {
  const s = Math.sin(theta)
  if (Math.abs(s) < 1e-9) return 0
  const c = Math.cos(theta)
  return (2 * Math.sin((kh * (1 + c)) / 2) * Math.sin((kh * (1 - c)) / 2)) / s
}

/** Integral Q completa (0..π) por cuadratura numérica. */
export function patternIntegral(kh: number, n = 2000): number {
  // El integrando es simétrico respecto de θ = 90°
  return 2 * simpson((t) => fieldFactor(t, kh) ** 2 * Math.sin(t), 0, Math.PI / 2, n)
}

/** Forma cerrada de Q con Si y Ci. Solo se usa para contrastar la cuadratura. */
export function patternIntegralClosed(kh: number): number {
  const x = 2 * kh // k·l
  return (
    EULER + Math.log(x) - Ci(x) +
    0.5 * Math.sin(x) * (Si(2 * x) - 2 * Si(x)) +
    0.5 * Math.cos(x) * (EULER + Math.log(x / 2) + Ci(2 * x) - 2 * Ci(x))
  )
}

function refineMax(g: (x: number) => number, a: number, b: number): number {
  const r = (Math.sqrt(5) - 1) / 2
  let c = b - r * (b - a)
  let d = a + r * (b - a)
  for (let i = 0; i < 60; i++) {
    if (g(c) > g(d)) b = d
    else a = c
    c = b - r * (b - a)
    d = a + r * (b - a)
  }
  return (a + b) / 2
}

function bisect(g: (x: number) => number, a: number, b: number): number {
  const sa = g(a) > 0
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    if (g(m) > 0 === sa) a = m
    else b = m
  }
  return (a + b) / 2
}

/** Ángulos donde f(θ) = 0: cosθ = ±1 ∓ 2πn/kh, incluidos los nulos axiales. */
export function patternNulls(kh: number): number[] {
  const out = [0, Math.PI]
  for (let n = 1; (2 * Math.PI * n) / kh < 2 - 1e-9; n++) {
    const c = 1 - (2 * Math.PI * n) / kh
    for (const v of [c, -c]) {
      const t = Math.acos(Math.max(-1, Math.min(1, v)))
      if (!out.some((o) => Math.abs(o - t) < 1e-6)) out.push(t)
    }
  }
  return out.sort((a, b) => a - b)
}

export function analyze(params: AntennaParams): AntennaResult {
  const { type, freq, length, pAcc, eff } = params
  const mono = type === 'monopole'
  const lambda = wavelength(freq)
  const k = wavenumber(freq)
  const kh = mono ? k * length : (k * length) / 2
  const f2 = (t: number) => fieldFactor(t, kh) ** 2

  // Máximos locales sobre 0..π (malla fina y refinamiento por sección áurea)
  const N = 1800
  const h = Math.PI / N
  const s = Array.from({ length: N + 1 }, (_, i) => f2(i * h))
  const peaks: { t: number; v: number }[] = []
  for (let i = 1; i < N; i++) {
    if (s[i] >= s[i - 1] && s[i] > s[i + 1]) {
      let t = refineMax(f2, (i - 1) * h, (i + 1) * h)
      if (Math.abs(t - Math.PI / 2) < 1e-4) t = Math.PI / 2
      peaks.push({ t, v: f2(t) })
    }
  }
  const vMax = Math.max(...peaks.map((p) => p.v))
  const limit = mono ? Math.PI / 2 + 1e-9 : Math.PI
  const lobes: Lobe[] = peaks
    .filter((p) => p.t <= limit)
    .map((p) => ({ theta: p.t, db: toDb(p.v / vMax), main: toDb(p.v / vMax) > -0.005 }))
  const mainDirs = lobes.filter((l) => l.main).map((l) => l.theta)

  // Directividad por integración numérica del patrón
  const Q = patternIntegral(kh) * (mono ? 0.5 : 1)
  const D = (2 * vMax) / Q
  const G = eff * D
  const pRad = eff * pAcc
  const Rr = (ETA0 * Q) / (2 * Math.PI)
  const sin2 = Math.sin(kh) ** 2
  const Rin = sin2 > 1e-3 ? Rr / sin2 : null

  // Ancho de haz: región contigua ≥ −3 dB (mitad de potencia) que contiene al máximo
  const peak = mainDirs[0]
  const g = (t: number) => f2(t) / vMax - 0.5
  let lo = peak
  while (lo > 0 && g(lo) > 0) lo -= h
  lo = bisect(g, Math.max(lo, 0), Math.min(lo + h, peak))
  let hi = peak
  while (hi < Math.PI && g(hi) > 0) hi += h
  hi = bisect(g, Math.max(hi - h, peak), Math.min(hi, Math.PI))
  const truncated = mono && hi > Math.PI / 2
  if (truncated) hi = Math.PI / 2

  const size = mono ? 2 * length : length
  return {
    params, lambda, k, kh, Q, D, G, pRad, Rr, Rin, lobes, mainDirs,
    elec: length / lambda,
    fMax: Math.sqrt(vMax),
    DdBi: toDb(D),
    GdBi: toDb(G),
    pLoss: pAcc - pRad,
    I0: Math.sqrt((2 * pRad) / Rr),
    Umax: (D * pRad) / (4 * Math.PI),
    eirp: G * pAcc,
    hpbw: hi - lo,
    hpbwEdges: [lo, hi],
    hpbwTruncated: truncated,
    nulls: patternNulls(kh).filter((t) => t <= limit),
    rFar: Math.max((2 * size * size) / lambda, 5 * size, 1.6 * lambda),
  }
}

/** Campo normalizado |E|/|E|max en θ. El monopolo ideal no radia bajo el plano. */
export function normField(r: AntennaResult, theta: number): number {
  if (r.params.type === 'monopole' && theta > Math.PI / 2 + 1e-9) return 0
  return Math.abs(fieldFactor(theta, r.kh)) / r.fMax
}
export const normDb = (r: AntennaResult, theta: number) => {
  const f = normField(r, theta)
  return f > 1e-9 ? 20 * Math.log10(f) : -Infinity
}
/** Intensidad de radiación U(θ), W/sr */
export const intensity = (r: AntennaResult, theta: number) => r.Umax * normField(r, theta) ** 2

/** Corriente normalizada I(z)/I0; z medido desde la alimentación, m */
export function currentAt(r: AntennaResult, z: number): number {
  const arm = r.params.type === 'monopole' ? r.params.length : r.params.length / 2
  return Math.abs(z) > arm ? 0 : Math.sin(r.k * (arm - Math.abs(z)))
}

/**
 * Impedancia de entrada por el método de la FEM inducida (corriente sinusoidal, radio a).
 * Devuelve null cerca de las longitudes donde la corriente de entrada se anula, porque
 * ahí el modelo deja de ser válido.
 */
export function emfImpedance(type: AntennaType, freq: number, length: number, a: number) {
  const k = wavenumber(freq)
  const l = type === 'monopole' ? 2 * length : length
  const x = k * l
  const s2 = Math.sin(x / 2) ** 2
  if (s2 < 0.15 || a <= 0 || l / (2 * a) < 20) return null
  const Rm = (ETA0 / (2 * Math.PI)) * patternIntegralClosed(x / 2)
  const Xm = (ETA0 / (4 * Math.PI)) * (
    2 * Si(x) + Math.cos(x) * (2 * Si(x) - Si(2 * x)) -
    Math.sin(x) * (2 * Ci(x) - Ci(2 * x) - Ci((2 * k * a * a) / l))
  )
  const m = type === 'monopole' ? 0.5 : 1
  return { R: (m * Rm) / s2, X: (m * Xm) / s2 }
}

/** Densidad de potencia (W/m²) y campo eléctrico eficaz (V/m) en la dirección del máximo. */
export function farFieldAt(r: AntennaResult, dist: number) {
  const S = r.Umax / (dist * dist)
  return { S, Erms: Math.sqrt(S * ETA0) }
}
