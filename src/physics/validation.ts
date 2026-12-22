import { analyze, C0, DEG, emfImpedance, patternIntegral, patternIntegralClosed } from './antenna'
import { analyzeMatch } from './impedance'

export interface Check {
  group: string; name: string; ref: number; tol: number; unit: string; digits: number; source: string
  calc: number
}
const F = 300e6
const an = (type: 'dipole' | 'monopole', e: number, eff = 1) =>
  analyze({ type, freq: F, length: (e * C0) / F, pAcc: 1, eff })

/** Casos teóricos conocidos. Se recalculan en el navegador cada vez que se abre el módulo 12. */
export function runValidation(): Check[] {
  const d = an('dipole', 0.5)
  const m = an('monopole', 0.25)
  const s = an('dipole', 0.01)
  const w = an('dipole', 1)
  const z = emfImpedance('dipole', F, 0.5 * (C0 / F), 1e-5 * (C0 / F))!
  const hw = 'Dipolo λ/2'
  const qw = 'Monopolo λ/4'
  const B = 'Balanis, cap. 4'
  const E = 'Solución exacta'
  return [
    { group: hw, name: 'Directividad', calc: d.DdBi, ref: 2.15, tol: 0.01, unit: 'dBi', digits: 3, source: B },
    { group: hw, name: 'Resistencia de radiación', calc: d.Rr, ref: 73, tol: 0.5, unit: 'Ω', digits: 2, source: B },
    { group: hw, name: 'Ancho de haz, plano E', calc: d.hpbw * DEG, ref: 78, tol: 0.5, unit: '°', digits: 2, source: B },
    { group: hw, name: 'Reactancia (FEM inducida)', calc: z.X, ref: 42.5, tol: 0.2, unit: 'Ω', digits: 2, source: 'Balanis, cap. 8' },
    { group: qw, name: 'Directividad', calc: m.DdBi, ref: 5.16, tol: 0.01, unit: 'dBi', digits: 3, source: B },
    { group: qw, name: 'Resistencia de radiación', calc: m.Rr, ref: 36.5, tol: 0.3, unit: 'Ω', digits: 2, source: B },
    { group: 'Dipolo corto (l = λ/100)', name: 'Directividad lineal', calc: s.D, ref: 1.5, tol: 0.001, unit: '', digits: 4, source: E },
    { group: 'Dipolo corto (l = λ/100)', name: 'Ancho de haz, plano E', calc: s.hpbw * DEG, ref: 90, tol: 0.05, unit: '°', digits: 2, source: E },
    { group: 'Dipolo de onda completa', name: 'Directividad lineal', calc: w.D, ref: 2.411, tol: 0.005, unit: '', digits: 4, source: B },
    { group: 'Dipolo de onda completa', name: 'Ancho de haz, plano E', calc: w.hpbw * DEG, ref: 47.8, tol: 0.2, unit: '°', digits: 2, source: B },
    { group: 'Integración numérica', name: 'Q a l = 1.25λ frente a Si y Ci', calc: patternIntegral(1.25 * Math.PI), ref: patternIntegralClosed(1.25 * Math.PI), tol: 1e-6, unit: '', digits: 7, source: E },
    { group: 'Adaptación', name: 'ROE con 100 Ω en línea de 50 Ω', calc: analyzeMatch(100, 0, 50).vswr, ref: 2, tol: 1e-9, unit: '', digits: 3, source: E },
  ]
}
export const passes = (c: Check) => Math.abs(c.calc - c.ref) <= c.tol
