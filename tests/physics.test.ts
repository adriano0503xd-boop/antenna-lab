import { describe, expect, it } from 'vitest'
import * as A from '../src/physics/antenna'
import { Ci, Si, simpson } from '../src/physics/special'
import { analyzeMatch, cx, gammaFromZ, zFromGamma } from '../src/physics/impedance'
import { parseS1P } from '../src/physics/touchstone'
import { passes, runValidation } from '../src/physics/validation'

const F = 2.4e9
const L = A.C0 / F
const an = (type: A.AntennaType, e: number, eff = 1, pAcc = 1) =>
  A.analyze({ type, freq: F, length: e * L, pAcc, eff })

describe('casos teóricos', () => {
  for (const c of runValidation())
    it(`${c.group}: ${c.name} = ${c.calc.toFixed(c.digits)} (ref ${c.ref})`, () => expect(passes(c)).toBe(true))
})
describe('funciones especiales', () => {
  it('valores tabulados', () => {
    expect(Si(Math.PI)).toBeCloseTo(1.8519370520, 8)
    expect(Ci(1)).toBeCloseTo(0.3374039229, 8)
    expect(Ci(10)).toBeCloseTo(-0.0454564330, 7)
    expect(Si(100)).toBeCloseTo(1.5622254669, 6)
  })
})
describe('patrón', () => {
  it('cuadratura = forma cerrada en todo el rango', () => {
    for (let e = 0.02; e <= 10; e += 0.137) {
      const q = A.patternIntegralClosed(Math.PI * e)
      expect(Math.abs(A.patternIntegral(Math.PI * e) / q - 1)).toBeLessThan(e < 0.1 ? 1e-3 : 1e-6)
    }
  })
  it('la potencia integrada sobre la esfera es la radiada', () => {
    for (const t of ['dipole', 'monopole'] as const) for (const e of [0.1, 0.25, 0.5, 0.75, 1.3]) {
      const r = an(t, e, 0.8, 3)
      const p = 2 * Math.PI * simpson((x) => A.intensity(r, x) * Math.sin(x), 0, t === 'dipole' ? Math.PI : Math.PI / 2, 4000)
      expect(p).toBeCloseTo(2.4, 5)
    }
  })
  it('monopolo h equivale a dipolo 2h: +3.01 dB y mitad de Rr', () => {
    for (const e of [0.05, 0.25, 0.4, 0.625, 0.75, 1]) {
      const m = an('monopole', e), d = an('dipole', 2 * e)
      expect(m.DdBi - d.DdBi).toBeCloseTo(3.0103, 4)
      expect(d.Rr / m.Rr).toBeCloseTo(2, 9)
    }
  })
  it('lóbulos y nulos', () => {
    const r = an('dipole', 1.5)
    expect(r.mainDirs.map((t) => +(t * A.DEG).toFixed(1))).toEqual([42.6, 137.4])
    expect(r.lobes.filter((l) => !l.main).map((l) => Math.round(l.theta * A.DEG))).toEqual([90])
    expect(r.nulls.map((t) => +(t * A.DEG).toFixed(2))).toEqual([0, 70.53, 109.47, 180])
    expect(an('dipole', 0.5).nulls.length).toBe(2)
    expect(an('dipole', 1).lobes.length).toBe(1)
    expect(an('dipole', 1.25).lobes.length).toBe(3)
    for (let e = 0.05; e < 10; e += 0.21) for (const t of ['dipole', 'monopole'] as const) {
      const x = an(t, e)
      expect(x.hpbw).toBeGreaterThan(0)
      expect(x.mainDirs.length).toBeGreaterThan(0)
      x.nulls.forEach((n) => expect(A.normField(x, n)).toBeLessThan(1e-6))
      for (let th = 0; th < Math.PI; th += 0.003) expect(A.normField(x, th)).toBeLessThanOrEqual(1 + 1e-9)
    }
  })
  it('límites del monopolo', () => {
    const m = an('monopole', 0.25)
    expect(m.hpbwTruncated).toBe(true)
    expect(m.hpbw * A.DEG).toBeCloseTo(39, 0)
    expect(A.normField(m, 2)).toBe(0)
  })
  it('ganancia = eficiencia × directividad; escala con P', () => {
    const r = an('dipole', 0.5, 0.5, 10)
    expect(r.G / r.D).toBeCloseTo(0.5, 12)
    expect(r.GdBi).toBeCloseTo(r.DdBi - 3.0103, 4)
    expect(r.pRad + r.pLoss).toBeCloseTo(10, 12)
    expect(0.5 * r.I0 ** 2 * r.Rr).toBeCloseTo(5, 10)
  })
  it('Rin indefinida en onda completa', () => {
    expect(an('dipole', 1).Rin).toBeNull()
    expect(A.emfImpedance('dipole', F, L, L / 1000)).toBeNull()
    expect(A.emfImpedance('monopole', F, L / 4, L / 1000)!.X).toBeCloseTo(21.26, 1)
  })
})
describe('impedancias', () => {
  it('casos conocidos', () => {
    const m = analyzeMatch(50, 0, 50)
    expect([m.mag, m.vswr, m.rl]).toEqual([0, 1, Infinity])
    expect(analyzeMatch(0, 30, 50).mag).toBeCloseTo(1, 12)
    expect(analyzeMatch(0, 0, 50).phase).toBeCloseTo(180, 9)
    const g = analyzeMatch(73, 42.5, 50)
    expect(g.accepted + g.mag ** 2).toBeCloseTo(1, 12)
    expect(g.mag).toBeCloseTo(0.3712, 3)
  })
  it('Z ↔ Γ', () => {
    const z = zFromGamma(gammaFromZ(cx(23, -71), 75), 75)
    expect(z.re).toBeCloseTo(23, 9); expect(z.im).toBeCloseTo(-71, 9)
  })
})
describe('Touchstone', () => {
  it('RI, MA y DB', () => {
    expect(parseS1P('! c\n# MHz S RI R 50\n915 0.1 -0.2').points[0]).toEqual({ f: 915e6, s11: { re: 0.1, im: -0.2 } })
    expect(parseS1P('# GHz S DB R 75\n2.4 -20 90').points[0].s11.im).toBeCloseTo(0.1, 9)
    expect(parseS1P('# GHz S DB R 75\n2.4 -20 90').z0).toBe(75)
    expect(() => parseS1P('# GHz S MA R 50\n1 1 1 1 1 1 1 1 1')).toThrow()
    expect(() => parseS1P('hola')).toThrow()
  })
})
