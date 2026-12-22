import { useMemo, useRef, type PointerEvent, type RefObject } from 'react'
import { cx, zFromGamma, type Cx } from '../physics/impedance'
import { fix } from '../format'

const R = 300, C = 330
const X = (g: Cx) => C + R * g.re, Y = (g: Cx) => C - R * g.im
const RS = [0.2, 0.5, 1, 2, 5], XS = [0.2, 0.5, 1, 2, 5]

/** Carta de Smith: círculos r = cte (centro r/(1+r), radio 1/(1+r)) y arcos x = cte (centro (1, 1/x), radio 1/|x|). */
export function Smith({ gamma, z0, mag, trace, svgRef, onPick }: {
  gamma: Cx; z0: number; mag: number; trace?: Cx[]; svgRef: RefObject<SVGSVGElement | null>; onPick: (z: Cx) => void
}) {
  const drag = useRef(false)
  const at = (e: PointerEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    let g = cx((p.x - C) / R, (C - p.y) / R)
    const a = Math.hypot(g.re, g.im)
    if (a > 0.995) g = cx((g.re / a) * 0.995, (g.im / a) * 0.995)
    onPick(zFromGamma(g, z0))
  }
  const grid = useMemo(() => (
    <>
      <defs><clipPath id="sm"><circle cx={C} cy={C} r={R} /></clipPath></defs>
      <g clipPath="url(#sm)" className="sg">
        {RS.map((r) => <circle key={r} cx={C + (R * r) / (1 + r)} cy={C} r={R / (1 + r)} className={r === 1 ? 'unit' : ''} />)}
        {XS.flatMap((x) => [x, -x]).map((x) => <circle key={x} cx={C + R} cy={C - R / x} r={R / Math.abs(x)} />)}
        <line x1={C - R} x2={C + R} y1={C} y2={C} />
      </g>
      <circle cx={C} cy={C} r={R} className="rim" />
      <g className="st">
        {RS.map((r) => <text key={r} x={C + R * ((r - 1) / (r + 1)) + 4} y={C - 5}>{r}</text>)}
        {XS.flatMap((x) => [x, -x]).map((x) => {
          const d = 1 + x * x, g = cx((x * x - 1) / d, (2 * x) / d)
          return <text key={x} x={C + (R + 17) * g.re} y={C - (R + 17) * g.im + 5} textAnchor="middle">{x < 0 ? '−' : ''}j{Math.abs(x)}</text>
        })}
        <text x={C - R - 6} y={C + 5} textAnchor="end">0</text><text x={C + R + 6} y={C + 5}>∞</text>
      </g>
    </>
  ), [])
  return (
    <svg ref={svgRef} viewBox="0 0 660 660" className="smith" role="img" aria-label={`Carta de Smith. Coeficiente de reflexión de magnitud ${fix(mag, 3)}`}
      onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); at(e) }}
      onPointerMove={(e) => drag.current && at(e)} onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}>
      {grid}
      <circle cx={C} cy={C} r={R * mag} className="vswr" />
      {trace && trace.length > 1 && <polyline className="meas" points={trace.map((g) => `${X(g)},${Y(g)}`).join(' ')} />}
      <line x1={C} y1={C} x2={X(gamma)} y2={Y(gamma)} className="gam" />
      <circle cx={C} cy={C} r={4} className="cen" />
      <circle cx={X(gamma)} cy={Y(gamma)} r={9} className="pt" />
    </svg>
  )
}
