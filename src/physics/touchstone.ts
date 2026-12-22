import { cx, type Cx } from './impedance'

export interface S1P { z0: number; points: { f: number; s11: Cx }[] }

/** Lector de archivos Touchstone v1 de un puerto (.s1p) con parámetros S en RI, MA o DB. */
export function parseS1P(text: string): S1P {
  let unit = 1e9
  let fmt = 'MA'
  let z0 = 50
  let seen = false
  const points: S1P['points'] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split('!')[0].trim()
    if (!line) continue
    if (line.startsWith('#')) {
      if (seen) continue
      seen = true
      const t = line.slice(1).trim().toUpperCase().split(/\s+/)
      const units: Record<string, number> = { HZ: 1, KHZ: 1e3, MHZ: 1e6, GHZ: 1e9 }
      t.forEach((w, i) => {
        if (units[w]) unit = units[w]
        else if (['RI', 'MA', 'DB'].includes(w)) fmt = w
        else if (['Y', 'Z', 'H', 'G'].includes(w)) throw new Error('El archivo no contiene parámetros S.')
        else if (w === 'R') z0 = Number(t[i + 1])
      })
      continue
    }
    if (line.startsWith('[')) throw new Error('Touchstone 2.0 no está soportado; exporte como .s1p versión 1.')
    const v = line.split(/[\s,;]+/).map(Number)
    if (v.some((n) => !Number.isFinite(n))) throw new Error(`Línea no numérica: "${line.slice(0, 40)}"`)
    if (v.length !== 3) throw new Error('Se esperaban 3 columnas (frecuencia y S11). ¿Es un archivo de un puerto?')
    const [f, a, b] = v
    const m = fmt === 'DB' ? 10 ** (a / 20) : a
    const p = (b * Math.PI) / 180
    points.push({ f: f * unit, s11: fmt === 'RI' ? cx(a, b) : cx(m * Math.cos(p), m * Math.sin(p)) })
  }
  if (!(z0 > 0)) throw new Error('La impedancia de referencia del archivo no es válida.')
  if (!points.length) throw new Error('El archivo no contiene datos de medición.')
  points.sort((a, b) => a.f - b.f)
  return { z0, points }
}
