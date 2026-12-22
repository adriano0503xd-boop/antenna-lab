import { useEffect, useMemo, useState } from 'react'
import { AntennaControls } from '../components/Controls'
import { polarE } from '../components/charts'
import { Plot, token } from '../components/Plot'
import { stops } from '../three/colormap'
import { Head, Num, Panel, Range } from '../components/ui'
import { analyze, C0, DEG, ELEC_MAX, ELEC_MIN, normDb } from '../physics/antenna'
import { fHz, fix, fM } from '../format'
import { saveCsv } from '../save'
import { FREQ_MAX, FREQ_MIN, set, useAntenna, useStore } from '../state/store'

export default function Frequency() {
  const r = useAntenna(), p = r.params, sw = useStore((s) => s.sweep), v = useStore((s) => s.view), theme = useStore((s) => s.theme)
  const [i, setI] = useState(20)
  const mono = p.type === 'monopole', L = mono ? 'h' : 'l'
  const fLo = Math.max(FREQ_MIN, (ELEC_MIN * C0) / p.length), fHi = Math.min(FREQ_MAX, (ELEC_MAX * C0) / p.length)
  const bad = sw.f1 >= sw.f2 ? 'La frecuencia inicial debe ser menor que la final.'
    : sw.f1 < fLo || sw.f2 > fHi ? `Con ${L} = ${fM(p.length)}, el modelo admite de ${fHz(fLo)} a ${fHz(fHi)}.` : ''
  const fit = () => set({ sweep: { ...sw, f1: Math.max(fLo, p.freq * 0.25), f2: Math.min(fHi, p.freq * 3) } })
  // Al abrir el módulo, un barrido incompatible con la antena activa se reajusta solo
  useEffect(() => { if (bad || p.freq < sw.f1 || p.freq > sw.f2) fit() }, [])
  const S = useMemo(() => bad ? [] : Array.from({ length: sw.n }, (_, k) => analyze({ ...p, freq: sw.f1 + ((sw.f2 - sw.f1) * k) / (sw.n - 1) })), [p, sw, bad])
  const g = sw.f2 >= 2e9 ? 1e9 : 1e6, gu = g === 1e9 ? 'GHz' : 'MHz'
  const j = Math.min(i, S.length - 1), cur = S[j]
  const x = useMemo(() => S.map((s) => s.params.freq / g), [S, g])
  const lm = S.length && S[0].lambda < 1 ? [1000, 'mm'] as const : [1, 'm'] as const
  const mk = (y: number[], yt: string, u: string, c = 'accent') => ({
    data: [{ type: 'scatter', mode: 'lines', x, y, line: { color: token(c), width: 2.2 }, hovertemplate: `%{x:.4g} ${gu}<br>%{y:.4g} ${u}<extra></extra>` },
      { type: 'scatter', mode: 'markers', x: [x[j]], y: [y[j]], marker: { size: 9, color: token('ink') }, hoverinfo: 'skip' }],
    layout: { hovermode: 'closest', xaxis: { title: { text: `Frecuencia (${gu})` } }, yaxis: { title: { text: yt } } },
  })
  const G = useMemo(() => [
    ['Longitud de onda', 'f-lambda', mk(S.map((s) => s.lambda * lm[0]), `λ (${lm[1]})`, lm[1])],
    ['Longitud eléctrica', 'f-electrica', mk(S.map((s) => s.elec), `${L}/λ`, 'λ')],
    ['Directividad', 'f-directividad', mk(S.map((s) => s.DdBi), 'D (dBi)', 'dBi')],
    [`Ganancia con η_r = ${fix(p.eff * 100, 1)} %`, 'f-ganancia', mk(S.map((s) => s.GdBi), 'G (dBi)', 'dBi', 'accent2')],
  ] as const, [S, j, theme])
  const map = useMemo(() => {
    const th = Array.from({ length: (mono ? 90 : 180) / 1.5 + 1 }, (_, k) => k * 1.5)
    const st = stops(v.cmap, 16)
    return {
      data: [{ type: 'heatmap', x, y: th, z: th.map((t) => S.map((s) => Math.max(-v.range, normDb(s, t / DEG)))), zmin: -v.range, zmax: 0,
        colorscale: st.map((c, k) => [k / 16, c]), colorbar: { title: { text: 'dB' }, thickness: 12, outlinewidth: 0 },
        hovertemplate: `%{x:.4g} ${gu}, θ = %{y}°<br>%{z:.2f} dB<extra></extra>` }],
      layout: { xaxis: { title: { text: `Frecuencia (${gu})` } }, yaxis: { title: { text: 'θ (°)' }, dtick: 30, autorange: 'reversed' },
        shapes: x.length ? [{ type: 'line', x0: x[j], x1: x[j], y0: 0, y1: mono ? 90 : 180, line: { color: '#fff', width: 1.5, dash: 'dot' } }] : [] },
    }
  }, [S, j, v.range, v.cmap, theme])
  const pol = useMemo(() => cur && polarE(cur, v), [cur, v, theme])
  return (
    <div className="page">
      <Head title="Análisis de frecuencia">La antena conserva su longitud física ({fM(p.length)}) mientras cambia la frecuencia. Al variar la longitud eléctrica, cambia el patrón.</Head>
      <div className="g2">
        <Panel title="Modelo activo"><AntennaControls compact /></Panel>
        <Panel title="Barrido"><div className="ctl">
          <div className="row two">
            <Num label="Frecuencia inicial" value={sw.f1 / 1e6} unit="MHz" min={FREQ_MIN / 1e6} max={FREQ_MAX / 1e6} digits={7} onChange={(f) => set({ sweep: { ...sw, f1: f * 1e6 } })} />
            <Num label="Frecuencia final" value={sw.f2 / 1e6} unit="MHz" min={FREQ_MIN / 1e6} max={FREQ_MAX / 1e6} digits={7} onChange={(f) => set({ sweep: { ...sw, f2: f * 1e6 } })} />
          </div>
          <Range label="Puntos" value={sw.n} min={21} max={201} step={10} out={String(sw.n)} onChange={(n) => set({ sweep: { ...sw, n } })} />
          <div className="btns">
            <button type="button" onClick={fit}>Ajustar a 0.25f–3f</button>
            <button type="button" disabled={!S.length} onClick={() => saveCsv('barrido-frecuencia.csv', [['frecuencia_Hz', 'lambda_m', 'longitud_electrica', 'directividad_dBi', 'ganancia_dBi', 'resistencia_radiacion_ohm', 'ancho_haz_deg'],
              ...S.map((s) => [s.params.freq, s.lambda, s.elec, s.DdBi, s.GdBi, s.Rr, s.hpbw * DEG].map((q) => +q.toPrecision(8)))])}>Exportar CSV</button></div>
          {bad && <p className="err" role="alert">{bad}</p>}
        </div></Panel>
      </div>
      {cur && pol && <>
        <Panel title="Evolución del patrón"><div className="g2 wide">
          <Plot {...map} name="mapa-frecuencia" height={360} alt="Mapa de nivel relativo según frecuencia y ángulo" />
          <Plot {...pol} name="plano-e-barrido" height={360} alt="Plano E en la frecuencia seleccionada" /></div>
          <Range label="Frecuencia mostrada" value={j} min={0} max={S.length - 1} step={1} out={`${fHz(cur.params.freq)}, ${fix(cur.elec, 3)}λ, D = ${fix(cur.DdBi)} dBi`} onChange={setI} />
        </Panel>
        <div className="g2">{G.map(([t, n, q]) => <Panel key={n} title={t}><Plot data={q.data} layout={q.layout} name={n} height={270} alt={`Frecuencia frente a ${t.toLowerCase()}`} /></Panel>)}</div>
      </>}
      <p className="note">Este módulo no traza impedancia ni S11: el modelo de patrón no los calcula. Para verlos, cargue una medición real (.s1p) en el módulo 8. La ganancia supone una eficiencia constante en todo el barrido.</p>
    </div>
  )
}
