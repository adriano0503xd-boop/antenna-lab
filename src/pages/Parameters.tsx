import { AntennaControls } from '../components/Controls'
import { Head, Num, Panel, rich, Tex } from '../components/ui'
import { C0, DEG, ETA0, farFieldAt } from '../physics/antenna'
import { analyzeMatch } from '../physics/impedance'
import { deg, eng, fix, fHz, fM, fW, sig, VPM, WM2 } from '../format'
import { useAntenna, useStore } from '../state/store'
import { useState } from 'react'

const n = (x: number, d = 4) => {
  const s = sig(x, d).replace('−', '-')
  const m = s.match(/^(-?[\d.]+)e([+-]?\d+)$/)
  return m ? `${m[1]}\\times10^{${+m[2]}}` : s
}
export default function Parameters() {
  const r = useAntenna(), p = r.params, imp = useStore((s) => s.imp)
  const mono = p.type === 'monopole', L = mono ? 'h' : 'l'
  const [d, setD] = useState(100)
  const z = analyzeMatch(imp.r, imp.x, imp.z0), ff = farFieldAt(r, d)
  const up = mono ? '\\pi/2' : '\\pi'
  const cards: { t: string; f: string; s: string; v: string; m: string }[] = [
    { t: 'Longitud de onda (λ)', f: '\\lambda = \\dfrac{c}{f}', s: `\\dfrac{${C0}}{${n(p.freq)}}`, v: fM(r.lambda, 5), m: 'Distancia que avanza la onda en un periodo. c es la velocidad de la luz en el vacío.' },
    { t: 'Número de onda (k)', f: 'k = \\dfrac{2\\pi}{\\lambda}', s: `\\dfrac{2\\pi}{${n(r.lambda, 5)}}`, v: `${sig(r.k, 5)} rad/m`, m: 'Radianes de fase que cambia la onda por cada metro recorrido.' },
    { t: 'Longitud eléctrica', f: `\\dfrac{${L}}{\\lambda}`, s: `\\dfrac{${n(p.length, 5)}}{${n(r.lambda, 5)}}`, v: `${fix(r.elec, 4)} λ`, m: 'Tamaño de la antena en longitudes de onda. Define la forma del patrón.' },
    { t: 'Potencia radiada (P_rad)', f: 'P_{rad} = \\eta_r\\,P_{ac}', s: `${n(p.eff)}\\times ${n(p.pAcc)}`, v: fW(r.pRad), m: 'Potencia aceptada (P_ac) por eficiencia de radiación (η_r). Lo que falta se convierte en calor.' },
    { t: 'Directividad máxima (D)', f: `D = \\dfrac{4\\pi U_{max}}{P_{rad}} = \\dfrac{2 f_{max}^2}{\\int_0^{${up}} f^2(\\theta)\\,\\sin\\theta\\,d\\theta}`, s: `\\dfrac{2\\times ${n(r.fMax, 5)}^2}{${n(r.Q, 5)}}`, v: `${fix(r.D, 4)} = ${fix(r.DdBi)} dBi`, m: 'Intensidad de radiación máxima frente a la de un radiador isotrópico con la misma potencia radiada. La integral se resuelve numéricamente.' },
    { t: 'Ganancia (G)', f: 'G = \\eta_r\\,D', s: `${n(p.eff)}\\times ${n(r.D, 5)}`, v: `${fix(r.G, 4)} = ${fix(r.GdBi)} dBi`, m: 'Directividad corregida por las pérdidas internas de la antena. Se refiere a la potencia aceptada.' },
    { t: 'Ganancia realizada (G_re)', f: 'G_{re} = (1-|\\Gamma|^2)\\,G', s: `(1-${n(z.mag)}^2)\\times ${n(r.G, 5)}`, v: `${fix(r.G * z.accepted, 4)} = ${fix(r.GdBi - z.mismatchDb)} dBi`, m: `Ganancia que además descuenta la potencia reflejada en los terminales. Usa la impedancia del módulo 8: ${sig(imp.r)} ${imp.x < 0 ? '−' : '+'} j${sig(Math.abs(imp.x))} Ω sobre ${sig(imp.z0)} Ω. Verifique que corresponda a esta antena.` },
    { t: 'Resistencia de radiación (R_r)', f: `R_r = \\dfrac{2P_{rad}}{|I_0|^2} = \\dfrac{\\eta_0}{2\\pi}\\int_0^{${up}} f^2(\\theta)\\,\\sin\\theta\\,d\\theta`, s: `\\dfrac{${n(ETA0, 5)}}{2\\pi}\\times ${n(r.Q, 5)}`, v: `${fix(r.Rr)} Ω`, m: 'Resistencia que consumiría la potencia radiada con la corriente máxima I₀. η₀ es la impedancia intrínseca del vacío.' },
    { t: 'Resistencia referida a la entrada (R_ent)', f: `R_{ent} = \\dfrac{R_r}{\\sin^2(${mono ? 'kh' : 'kl/2'})}`, s: `\\dfrac{${n(r.Rr, 5)}}{\\sin^2(${n(r.kh, 5)})}`, v: r.Rin ? `${fix(r.Rin)} Ω` : 'No definida', m: r.Rin ? 'La misma potencia expresada con la corriente que hay en los terminales.' : 'El modelo sinusoidal anula la corriente en la entrada con esta longitud, y el cociente diverge. Una antena real tiene un valor finito y alto que depende del grosor.' },
    { t: 'Ancho de haz de media potencia (HPBW)', f: '\\mathrm{HPBW} = \\theta_2-\\theta_1,\\quad U(\\theta_{1,2}) = \\tfrac{1}{2}U_{max}', s: `${n(r.hpbwEdges[1] * DEG, 5)}^\\circ-${n(r.hpbwEdges[0] * DEG, 5)}^\\circ`, v: deg(r.hpbw, 2), m: mono && r.hpbwTruncated ? 'θ₂ es el horizonte, porque el plano conductor corta el haz.' : 'Separación entre los dos ángulos donde la potencia cae a la mitad (−3.01 dB).' },
    { t: 'Intensidad de radiación máxima (U_máx)', f: 'U_{max} = \\dfrac{D\\,P_{rad}}{4\\pi}', s: `\\dfrac{${n(r.D, 5)}\\times ${n(r.pRad)}}{4\\pi}`, v: `${sig(r.Umax)} W/sr`, m: 'Potencia por unidad de ángulo sólido en la mejor dirección. No depende de la distancia.' },
    { t: 'Potencia isotrópica equivalente (PIRE)', f: '\\mathrm{PIRE} = G\\,P_{ac}', s: `${n(r.G, 5)}\\times ${n(p.pAcc)}`, v: `${fW(r.eirp)} = ${fix(10 * Math.log10(r.eirp * 1e3))} dBm`, m: 'Potencia que necesitaría un radiador isotrópico para igualar a la antena en su mejor dirección.' },
  ]
  return (
    <div className="page">
      <Head title="Parámetros de radiación">Cada resultado con su ecuación y los valores ya sustituidos, para {mono ? 'un monopolo' : 'un dipolo'} de {fix(r.elec, 3)}λ a {fHz(p.freq)}.</Head>
      <Panel title="Modelo activo"><AntennaControls compact /></Panel>
      <div className="params">
        {cards.map((c) => (
          <section className="panel" key={c.t}><div className="ptitle"><h2>{rich(c.t)}</h2></div><div className="pbody">
            <Tex block>{c.f}</Tex><Tex block>{`= ${c.s}`}</Tex><p className="big">{c.v}</p><p>{rich(c.m)}</p></div></section>
        ))}
      </div>
      <Panel title="Campo a una distancia dada">
        <div className="g2">
          <div className="ctl"><Num label="Distancia al observador (r)" value={d} unit="m" min={1e-3} max={1e8} onChange={setD} />
            <Tex block>{'S = \\dfrac{U_{max}}{r^2},\\qquad E_{ef} = \\sqrt{\\eta_0\\,S}'}</Tex></div>
          <table><tbody><tr><th>Densidad de potencia (S)</th><td>{eng(ff.S, WM2)}</td></tr><tr><th>Campo eléctrico eficaz (E<sub>ef</sub>)</th><td>{eng(ff.Erms, VPM)}</td></tr>
            <tr><th>Campo lejano desde</th><td>{fM(r.rFar)}</td></tr></tbody></table>
        </div>
        {d < r.rFar && <p className="err">Está dentro de la zona de transición o de campo cercano: estas ecuaciones no son válidas a esa distancia.</p>}
      </Panel>
    </div>
  )
}
