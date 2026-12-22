/** Construcción de las gráficas de radiación a partir del resultado analítico. */
import { DEG, normDb, normField, type AntennaResult } from '../physics/antenna'
import { fix } from '../format'
import type { ViewCfg } from '../state/store'
import { token } from './Plot'

export const levelOf = (r: AntennaResult, deg: number, v: Pick<ViewCfg, 'scale' | 'range'>) => {
  const t = Math.abs(((deg + 180) % 360) - 180) / DEG // plegado de 0..360° a 0..180°
  if (v.scale === 'db') return Math.max(-v.range, normDb(r, t))
  const f = normField(r, t)
  return v.scale === 'power' ? f * f : f
}
const radial = (v: ViewCfg) => v.scale === 'db'
  ? { range: [-v.range, 0], dtick: v.range / 4, ticksuffix: ' dB', angle: 45, tickangle: 45 }
  : { range: [0, 1], dtick: 0.25, angle: 45, tickangle: 45 }
const half = (v: ViewCfg) => (v.scale === 'db' ? -10 * Math.log10(2) : v.scale === 'power' ? 0.5 : Math.SQRT1_2)
export const scaleName = (v: ViewCfg) => ({ db: 'Nivel relativo (dB)', field: '|E| / |E|máx', power: 'U / Umáx' })[v.scale]
const M = { l: 44, r: 44, t: 28, b: 28 }

export function polarE(r: AntennaResult, v: ViewCfg, probe?: number) {
  const th: number[] = [], lv: number[] = [], tx: string[] = []
  const step = r.kh > 6 ? 0.25 : 0.5
  for (let d = 0; d <= 360; d += step) {
    th.push(d); lv.push(levelOf(r, d, v))
    const t = d > 180 ? 360 - d : d
    tx.push(`θ = ${fix(t, 1)}°, φ = ${d > 180 ? 180 : 0}°<br>${fix(normDb(r, t / DEG), 2)} dB`)
  }
  const lo = v.scale === 'db' ? -v.range : 0
  const mono = r.params.type === 'monopole'
  const [a, b] = r.hpbwEdges.map((x) => x * DEG)
  const beams: [number, number][] = [[a, b]]
  if (r.mainDirs.length > 1) beams.push([180 - b, 180 - a])
  for (const [x, y] of [...beams]) beams.push([360 - y, 360 - x])
  const accent = token('accent'), warn = token('warn')
  const circ = Array.from({ length: 181 }, (_, i) => i * 2)
  const nul = r.nulls.flatMap((t) => { const d = t * DEG; return d < 0.01 || d > 179.99 ? [d] : [d, 360 - d] })
  const data: any[] = [
    ...beams.map(([x, y]) => {
      const s = Array.from({ length: 41 }, (_, i) => x + ((y - x) * i) / 40)
      const top = v.scale === 'db' ? 0 : 1
      return { type: 'scatterpolar', mode: 'lines', theta: [...s, x], r: [...s.map(() => top), lo], fill: 'toself', fillcolor: token('beam'), line: { width: 0 }, hoverinfo: 'skip', subplot: 'polar' }
    }),
    { type: 'scatterpolar', mode: 'lines', theta: circ, r: circ.map(() => half(v)), line: { color: warn, width: 1.2, dash: 'dash' }, hoverinfo: 'skip' },
    { type: 'scatterpolar', mode: 'lines', theta: th, r: lv, text: tx, hoverinfo: 'text', line: { color: accent, width: 2.2 } },
    { type: 'scatterpolar', mode: 'markers', theta: r.lobes.flatMap((l) => [l.theta * DEG, 360 - l.theta * DEG]),
      r: r.lobes.flatMap((l) => { const x = levelOf(r, l.theta * DEG, v); return [x, x] }),
      marker: { size: 7, color: r.lobes.flatMap((l) => { const c = l.main ? token('ink') : warn; return [c, c] }) }, hoverinfo: 'skip' },
    { type: 'scatterpolar', mode: 'markers', theta: nul, r: nul.map(() => (v.scale === 'db' ? 0 : 1)),
      text: nul.map((d) => `Nulo en θ = ${fix(d > 180 ? 360 - d : d, 1)}°`), hoverinfo: 'text',
      marker: { size: 9, symbol: 'x-thin', line: { width: 2, color: token('null') } } },
  ]
  if (probe !== undefined) data.push({ type: 'scatterpolar', mode: 'lines', theta: [probe, probe], r: [lo, v.scale === 'db' ? 0 : 1], line: { color: token('ink'), width: 1, dash: 'dot' }, hoverinfo: 'skip' })
  const tv = Array.from({ length: 12 }, (_, i) => i * 30)
  const layout = {
    margin: M, polar: {
      radialaxis: radial(v),
      angularaxis: { rotation: 90, direction: 'clockwise', tickmode: 'array', tickvals: tv, ticktext: tv.map((d) => `${d > 180 ? 360 - d : d}°`) },
    },
    ...(mono ? { annotations: [{ text: 'Plano conductor: sin radiación', showarrow: false, x: 0.5, y: 0.2, xref: 'paper', yref: 'paper', font: { size: 12, color: token('mute') } }] } : {}),
  }
  return { data, layout }
}

export function polarH(r: AntennaResult, v: ViewCfg) {
  const th = Array.from({ length: 181 }, (_, i) => i * 2)
  const l = levelOf(r, 90, v), db = normDb(r, Math.PI / 2)
  return {
    data: [
      { type: 'scatterpolar', mode: 'lines', theta: th, r: th.map(() => half(v)), line: { color: token('warn'), width: 1.2, dash: 'dash' }, hoverinfo: 'skip' },
      { type: 'scatterpolar', mode: 'lines', theta: th, r: th.map(() => l), text: th.map((d) => `φ = ${d}°, θ = 90°<br>${fix(db, 2)} dB`), hoverinfo: 'text', line: { color: token('accent2'), width: 2.2 } },
    ],
    layout: { margin: M, polar: { radialaxis: radial(v), angularaxis: { rotation: 90, direction: 'clockwise', dtick: 30, ticksuffix: '°' } } },
  }
}

export function cartesian(r: AntennaResult, v: ViewCfg, probe?: number) {
  const n = r.kh > 6 ? 1440 : 720, end = r.params.type === 'monopole' ? 90 : 180
  const x: number[] = [], y: number[] = []
  for (let i = 0; i <= n; i++) { const d = (i / n) * end; x.push(d); y.push(levelOf(r, d, v)) }
  const lo = v.scale === 'db' ? -v.range : 0, hi = v.scale === 'db' ? 3 : 1.08
  const [a, b] = r.hpbwEdges.map((t) => t * DEG)
  const beams = r.mainDirs.length > 1 ? [[a, b], [180 - b, 180 - a]] : [[a, b]]
  const shapes: any[] = beams.map(([p, q]) => ({ type: 'rect', x0: p, x1: q, y0: lo, y1: hi, fillcolor: token('beam'), line: { width: 0 }, layer: 'below' }))
  shapes.push({ type: 'line', x0: 0, x1: end, y0: half(v), y1: half(v), line: { color: token('warn'), width: 1.2, dash: 'dash' } })
  r.nulls.forEach((t) => shapes.push({ type: 'line', x0: t * DEG, x1: t * DEG, y0: lo, y1: hi, line: { color: token('null'), width: 1, dash: 'dot' } }))
  if (probe !== undefined) shapes.push({ type: 'line', x0: probe, x1: probe, y0: lo, y1: hi, line: { color: token('ink'), width: 1, dash: 'dot' } })
  return {
    data: [
      { type: 'scatter', mode: 'lines', x, y, line: { color: token('accent'), width: 2.2 }, hovertemplate: 'θ = %{x:.2f}°<br>%{y:.3f}' + (v.scale === 'db' ? ' dB' : '') + '<extra></extra>' },
      { type: 'scatter', mode: 'markers', x: r.lobes.map((l) => l.theta * DEG), y: r.lobes.map((l) => levelOf(r, l.theta * DEG, v)),
        marker: { size: 8, color: r.lobes.map((l) => (l.main ? token('ink') : token('warn'))) }, hoverinfo: 'skip' },
    ],
    layout: {
      shapes, hovermode: 'closest',
      annotations: [{ x: end, y: half(v), xanchor: 'right', yanchor: 'bottom', text: '−3 dB', showarrow: false, font: { size: 12, color: token('warn') } },
        { x: (a + b) / 2, y: lo, yanchor: 'bottom', text: `HPBW ${fix(b - a, 1)}°`, showarrow: false, font: { size: 12 } }],
      xaxis: { title: { text: 'Ángulo polar θ (°)' }, range: [0, end], dtick: end / 6 },
      yaxis: { title: { text: scaleName(v) }, range: [lo, hi] },
    },
  }
}
