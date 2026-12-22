import { useMemo, useState } from 'react'
import { BANDS } from '../components/Controls'
import { levelOf, scaleName } from '../components/charts'
import { Plot, token } from '../components/Plot'
import { ColorBar, Viewer3D } from '../components/Viewer3D'
import { Check, Head, Num, Panel, Seg } from '../components/ui'
import { analyze, C0, DEG, ELEC_MAX, ELEC_MIN, type AntennaType } from '../physics/antenna'
import { deg, fHz, fix, fM } from '../format'
import { saveCsv } from '../save'
import { FREQ_MAX, FREQ_MIN, setView, useStore } from '../state/store'

type Mode = 'image' | 'typical' | 'physical' | 'free'
const APPS: Record<AntennaType, string> = {
  dipole: 'Antena patrón de laboratorio, elemento activo de Yagi y arreglos, recepción de FM y TV',
  monopole: 'Vehículos, radiobases sobre estructura metálica, radiodifusión AM, módulos con plano de tierra',
}
export default function Compare() {
  const view = useStore((s) => s.view), theme = useStore((s) => s.theme)
  const [f, setF] = useState(915e6), [eff, setEff] = useState(0.95), [pw, setPw] = useState(1)
  const [mode, setMode] = useState<Mode>('typical')
  const [ld, setLd] = useState(0.5), [lm, setLm] = useState(0.25), [abs, setAbs] = useState(true)
  const eD = mode === 'typical' ? 0.5 : ld
  const eM = mode === 'typical' ? 0.25 : mode === 'image' ? ld / 2 : mode === 'physical' ? ld : lm
  const lam = C0 / f
  const [d, m] = useMemo(() => [analyze({ type: 'dipole', freq: f, length: eD * lam, pAcc: pw, eff }), analyze({ type: 'monopole', freq: f, length: eM * lam, pAcc: pw, eff })], [f, eD, eM, eff, pw])
  const top = Math.max(d.GdBi, m.GdBi)
  const od = abs ? d.GdBi - top : 0, om = abs ? m.GdBi - top : 0
  const v = useMemo(() => ({ ...view, spin: false, cut: false }), [view])
  const pol = useMemo(() => {
    const mk = (r: typeof d, off: number, c: string, name: string) => {
      const th: number[] = [], rr: number[] = []
      for (let a = 0; a <= 360; a += 0.5) {
        th.push(a)
        const l = levelOf(r, a, view)
        rr.push(view.scale === 'db' ? Math.max(-view.range, l + off) : l * 10 ** (off / (view.scale === 'field' ? 20 : 10)))
      }
      return { type: 'scatterpolar', mode: 'lines', name, theta: th, r: rr, line: { color: token(c), width: 2.2 }, hovertemplate: `${name}<br>θ = %{theta}°<br>%{r:.3f}<extra></extra>` }
    }
    const tv = Array.from({ length: 12 }, (_, i) => i * 30)
    return { data: [mk(d, od, 'accent', 'Dipolo'), mk(m, om, 'accent2', 'Monopolo')],
      layout: { showlegend: true, margin: { l: 44, r: 44, t: 44, b: 28 }, polar: { radialaxis: view.scale === 'db' ? { range: [-view.range, 0], dtick: view.range / 4, ticksuffix: ' dB' } : { range: [0, 1], dtick: 0.25 },
        angularaxis: { rotation: 90, direction: 'clockwise', tickmode: 'array', tickvals: tv, ticktext: tv.map((a) => `${a > 180 ? 360 - a : a}°`) } } } }
  }, [d, m, od, om, view, theme])
  const T: [string, string, string][] = [
    ['Frecuencia', fHz(f), fHz(f)],
    ['Longitud', `${fM(d.params.length)} (${fix(eD, 3)}λ)`, `${fM(m.params.length)} (${fix(eM, 3)}λ)`],
    ['Directividad', `${fix(d.DdBi)} dBi`, `${fix(m.DdBi)} dBi`],
    ['Ganancia', `${fix(d.GdBi)} dBi`, `${fix(m.GdBi)} dBi`],
    ['Resistencia de radiación (Imáx)', `${fix(d.Rr)} Ω`, `${fix(m.Rr)} Ω`],
    ['Ancho de haz, plano E', deg(d.hpbw), `${deg(m.hpbw)}${m.hpbwTruncated ? ' sobre el horizonte' : ''}`],
    ['Dirección del máximo (θ)', d.mainDirs.map((t) => deg(t)).join(' y '), m.mainDirs.map((t) => deg(t)).join(' y ')],
    ['Polarización', 'Lineal, paralela al eje', 'Lineal vertical'],
    ['Cobertura angular', 'Esfera completa (4π sr)', 'Semiespacio superior (2π sr)'],
    ['Aplicaciones', APPS.dipole, APPS.monopole],
  ]
  return (
    <div className="page">
      <Head title="Comparación de antenas">Dipolo en el espacio libre y monopolo sobre plano conductor perfecto, con la misma frecuencia, potencia y eficiencia.</Head>
      <Panel title="Condiciones"><div className="ctl cmp">
        <div className="field"><div className="lab"><span>Longitudes</span></div><Seg label="Criterio de equivalencia" value={mode} onChange={setMode} options={[['typical', 'λ/2 y λ/4'], ['image', 'Equivalentes por imagen (h = l/2)'], ['physical', 'Misma longitud'], ['free', 'Independientes']]} /></div>
        {mode !== 'typical' && <Num label="Dipolo (l/λ)" value={ld} unit="λ" min={ELEC_MIN * 2} max={ELEC_MAX} onChange={setLd} />}
        {mode === 'free' && <Num label="Monopolo (h/λ)" value={lm} unit="λ" min={ELEC_MIN} max={ELEC_MAX} onChange={setLm} />}
        <Num label="Frecuencia" value={f / 1e6} unit="MHz" min={FREQ_MIN / 1e6} max={FREQ_MAX / 1e6} digits={7} onChange={(x) => setF(x * 1e6)} />
        <Num label="Eficiencia de radiación" value={eff * 100} unit="%" min={0.1} max={100} onChange={(x) => setEff(x / 100)} />
        <Num label="Potencia aceptada" value={pw} unit="W" min={1e-9} max={1e6} onChange={setPw} />
        <div className="chips">{BANDS.map(([b, t]) => <button type="button" key={b} aria-pressed={f === b} onClick={() => setF(b)}>{t}</button>)}</div>
        <Seg label="Escala" value={view.scale} options={[['field', '|E|'], ['power', 'U'], ['db', 'dB']]} onChange={(scale) => setView({ scale })} />
        <Check label="Tamaño según la ganancia (escala común)" checked={abs} onChange={setAbs} />
      </div></Panel>
      <div className="g2">
        {([[d, od, 'Dipolo'], [m, om, 'Monopolo']] as const).map(([r, o, t]) => (
          <Panel key={t} title={`${t}: ${fix(r.GdBi)} dBi`} className="flush"><div className="stage small"><Viewer3D r={r} view={v} offsetDb={o} minimal /><ColorBar view={view} /></div></Panel>
        ))}
      </div>
      <div className="g2">
        <Panel title={`Plano E superpuesto, ${abs ? 'referido a la mayor ganancia' : 'cada uno normalizado'}`}><Plot {...pol} name="comparacion" height={400} alt={`Planos E superpuestos, ${scaleName(view)}`} /></Panel>
        <Panel title="Tabla comparativa" actions={<button type="button" onClick={() => saveCsv('comparacion.csv', [['magnitud', 'dipolo', 'monopolo'], ...T])}>Exportar CSV</button>}>
          <table><thead><tr><th>Magnitud</th><th>Dipolo</th><th>Monopolo</th></tr></thead><tbody>{T.map(([a, b, c]) => <tr key={a}><th>{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
        </Panel>
      </div>
      <Panel title="Diferencias entre los modelos físicos">
        <ul>
          <li>El plano conductor obliga al monopolo a radiar en medio espacio. Con h = l/2 la forma del patrón superior es idéntica, la directividad aumenta 3.01 dB y la resistencia de radiación se reduce a la mitad.</li>
          <li>Esos 3 dB solo existen con un plano perfecto e infinito. Un plano finito eleva el máximo sobre el horizonte y deja pasar radiación hacia abajo por difracción.</li>
          <li>Ahora: {m.DdBi >= d.DdBi ? 'el monopolo' : 'el dipolo'} supera en {fix(Math.abs(m.DdBi - d.DdBi))} dB de directividad y la relación de resistencias es {fix(d.Rr / m.Rr, 3)}. Con el ancho de haz de {fix(m.hpbw * DEG, 1)}° del monopolo se cubre solo la región sobre el plano.</li>
        </ul>
      </Panel>
    </div>
  )
}
