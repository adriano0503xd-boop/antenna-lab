import { useMemo, useRef, useState } from 'react'
import { Plot, token } from '../components/Plot'
import { Smith } from '../components/Smith'
import { Head, Num, Panel, Range, rich, Tex } from '../components/ui'
import { DEG, emfImpedance } from '../physics/antenna'
import { analyzeMatch, zFromGamma, abs } from '../physics/impedance'
import { parseS1P, type S1P } from '../physics/touchstone'
import { fHz, fix, fW, sig, typeName } from '../format'
import { canvasBlob, saveBlob, saveCsv, svgToCanvas } from '../save'
import { resetImp, setImp, useAntenna, useStore } from '../state/store'

const CASES: [string, number, number][] = [['Adaptada: 50 Ω', 50, 0], ['Desadaptada: 100 Ω', 100, 0], ['Capacitiva: 25 − j60 Ω', 25, -60], ['Cortocircuito', 0, 0]]
export default function Impedance() {
  const imp = useStore((s) => s.imp), theme = useStore((s) => s.theme), r = useAntenna()
  const m = useMemo(() => analyzeMatch(imp.r, imp.x, imp.z0), [imp])
  const svg = useRef<SVGSVGElement>(null)
  const [rad, setRad] = useState(0.5)
  const [meas, setMeas] = useState<(S1P & { name: string }) | null>(null)
  const [mi, setMi] = useState(0)
  const [err, setErr] = useState('')
  const user = 'Ingresado por el usuario'
  const est = emfImpedance(r.params.type, r.params.freq, r.params.length, rad / 1000)
  const S = (R: number, X: number) => `${sig(R)} ${X < 0 ? '−' : '+'} j${sig(Math.abs(X))}`
  const load = async (f?: File) => {
    if (!f) return
    try { const s = parseS1P(await f.text()); setMeas({ ...s, name: f.name }); setErr(''); pick({ ...s, name: f.name }, 0) } catch (e) { setErr((e as Error).message) }
  }
  const pick = (s: S1P & { name: string }, i: number) => {
    setMi(i)
    const z = zFromGamma(s.points[i].s11, s.z0)
    setImp({ z0: s.z0, r: Math.max(0, z.re), x: z.im, source: `Medición ${s.name} a ${fHz(s.points[i].f, 5)}` })
  }
  const s11 = useMemo(() => meas && {
    data: [{ type: 'scatter', mode: 'lines', x: meas.points.map((p) => p.f / 1e6), y: meas.points.map((p) => 20 * Math.log10(Math.max(1e-6, abs(p.s11)))), line: { color: token('accent'), width: 2 }, hovertemplate: '%{x} MHz<br>%{y:.2f} dB<extra></extra>' },
      { type: 'scatter', mode: 'markers', x: [meas.points[mi].f / 1e6], y: [20 * Math.log10(Math.max(1e-6, abs(meas.points[mi].s11)))], marker: { size: 9, color: token('ink') }, hoverinfo: 'skip' }],
    layout: { hovermode: 'closest', xaxis: { title: { text: 'Frecuencia (MHz)' } }, yaxis: { title: { text: '|S11| medido (dB)' } } },
  }, [meas, mi, theme])
  const rows: [string, string][] = [
    ['Impedancia normalizada (z = Z_A/Z₀)', S(m.z.re, m.z.im)],
    ['Coeficiente de reflexión (Γ)', S(m.gamma.re, m.gamma.im)],
    ['Magnitud y fase de Γ', `${fix(m.mag, 4)} ∠ ${fix(m.phase, 2)}°`],
    ['Relación de onda estacionaria (ROE o VSWR)', m.vswr > 1e6 ? '∞' : fix(m.vswr, 3)],
    ['Pérdida de retorno', `${fix(m.rl)} dB`],
    ['Potencia reflejada', `${fW(imp.pInc * m.mag ** 2)} (${fix(m.mag ** 2 * 100)} %)`],
    ['Potencia aceptada', `${fW(imp.pInc * m.accepted)} (${fix(m.accepted * 100)} %)`],
    ['Pérdida por desadaptación', `${fix(m.mismatchDb, 3)} dB`],
  ]
  return (
    <div className="page">
      <Head title="Adaptación de impedancias">Cuánta potencia rebota en la unión entre la línea y la antena. Escriba la impedancia, cárguela de una medición o arrastre el punto en la carta.</Head>
      <div className="split">
        <div className="stack">
          <Panel title="Impedancias" actions={<button type="button" onClick={resetImp}>Restablecer</button>}><div className="ctl">
            <Num label="Impedancia característica de la línea (Z₀)" value={imp.z0} unit="Ω" min={0.1} max={10000} onChange={(z0) => setImp({ z0 })} info="Impedancia de la línea de transmisión, supuesta real (línea sin pérdidas). El valor habitual en RF es 50 Ω." />
            <div className="row two">
              <Num label="Parte resistiva (R)" value={imp.r} unit="Ω" min={0} max={1e6} onChange={(v) => setImp({ r: v, source: user })} info="Parte real de la impedancia de la antena: radiación más pérdidas." />
              <Num label="Parte reactiva (X)" value={imp.x} unit="Ω" min={-1e6} max={1e6} onChange={(v) => setImp({ x: v, source: user })} info="Parte imaginaria. Positiva si es inductiva y negativa si es capacitiva." />
            </div>
            <Num label="Potencia incidente" value={imp.pInc} unit="W" min={1e-9} max={1e6} onChange={(pInc) => setImp({ pInc })} info="Potencia que llega por la línea hasta los terminales de la antena." />
            <div className="chips">{CASES.map(([t, a, b]) => <button type="button" key={t} aria-pressed={imp.r === a && imp.x === b} onClick={() => setImp({ r: a, x: b, source: `Ejemplo: ${t}` })}>{t}</button>)}</div>
            <p className="mute">Origen del valor: {imp.source}.</p>
          </div></Panel>
          <Panel title="Obtener la impedancia de un modelo"><div className="ctl">
            <p>Método de la fuerza electromotriz inducida (FEM) para la antena activa: {typeName(r.params.type).toLowerCase()} de {fix(r.elec, 3)}λ a {fHz(r.params.freq)}.</p>
            <Num label="Radio del conductor (a)" value={rad} unit="mm" min={1e-4} max={100} onChange={setRad} />
            {est ? <><p className="big">{S(est.R, est.X)} Ω</p><button type="button" onClick={() => setImp({ r: est.R, x: est.X, source: `Modelo de FEM inducida, ${fix(r.elec, 3)}λ, a = ${sig(rad)} mm` })}>Usar este valor</button></>
              : <p className="err">El método no es válido con estas dimensiones: requiere un conductor delgado y una longitud alejada de aquellas donde se anula la corriente de entrada.</p>}
            <p className="mute">Supone conductor sin pérdidas. Pierde exactitud al alejarse de λ/2 (dipolo) o λ/4 (monopolo).</p>
          </div></Panel>
          <Panel title="Cargar una medición"><div className="ctl">
            <label className="filebtn">Elegir archivo .s1p<input type="file" id="s1p" accept=".s1p,.txt" onChange={(e) => { load(e.target.files?.[0]); e.target.value = '' }} /></label>
            <p className="mute">Archivo Touchstone de un puerto exportado por un analizador vectorial de redes (por ejemplo, un NanoVNA). Se procesa en este navegador.</p>
            {err && <p className="err" role="alert">{err}</p>}
          </div></Panel>
        </div>
        <div className="stack">
          <Panel title="Carta de Smith" actions={<button type="button" onClick={async () => svg.current && saveBlob('carta-smith.png', await canvasBlob(await svgToCanvas(svg.current)))}>PNG</button>}>
            <Smith svgRef={svg} gamma={m.gamma} z0={imp.z0} mag={m.mag} trace={meas?.points.map((p) => p.s11)} onPick={(z) => setImp({ r: +Math.max(0, z.re).toPrecision(4), x: Math.abs(z.im) < 1e-6 * imp.z0 ? 0 : +z.im.toPrecision(4), source: 'Punto elegido en la carta de Smith' })} />
            <ul className="key"><li className="k-gam">Vector Γ</li><li className="k-vswr">Círculo de ROE constante</li>{meas && <li className="k-meas">Medición</li>}</ul>
          </Panel>
          {meas && s11 && <Panel title={`Medición: ${meas.name}`}><Plot {...s11} name="s11-medido" height={260} alt="S11 medido frente a frecuencia" />
            <Range label="Frecuencia elegida" value={mi} min={0} max={meas.points.length - 1} step={1} out={fHz(meas.points[mi].f, 6)} onChange={(i) => pick(meas, i)} /></Panel>}
          <Panel title="Resultados" actions={<button type="button" onClick={() => saveCsv('adaptacion.csv', [['magnitud', 'valor'], ['Z_A (ohm)', S(imp.r, imp.x)], ['Z0 (ohm)', imp.z0], ['origen', imp.source], ...rows])}>Exportar CSV</button>}>
            <table><tbody>{rows.map(([a, b]) => <tr key={a}><th>{rich(a)}</th><td>{b}</td></tr>)}</tbody></table>
          </Panel>
        </div>
      </div>
      <div className="g2">
        <Panel title="Tres potencias distintas, dos tipos de pérdida">
          <Flow inc={imp.pInc} acc={m.accepted} eff={r.params.eff} />
          <p>La desadaptación devuelve potencia hacia el generador; no calienta la antena. La eficiencia de radiación describe lo que se pierde como calor dentro de ella. Solo la ganancia realizada reúne ambos efectos.</p>
        </Panel>
        <Panel title="Ganancia realizada de la antena activa">
          <Tex block>{`G_{re} = (1-|\\Gamma|^2)\\,\\eta_r\\,D = ${sig(m.accepted)}\\times ${sig(r.params.eff)}\\times ${sig(r.D)}`}</Tex>
          <table><tbody><tr><th>Directividad (D)</th><td>{fix(r.DdBi)} dBi</td></tr><tr><th>Ganancia (G)</th><td>{fix(r.GdBi)} dBi</td></tr><tr><th>Ganancia realizada (G<sub>re</sub>)</th><td><b>{fix(r.GdBi - m.mismatchDb)} dBi</b></td></tr></tbody></table>
          <Tex block>{'\\Gamma = \\frac{Z_A-Z_0}{Z_A+Z_0},\\quad \\mathrm{ROE}=\\frac{1+|\\Gamma|}{1-|\\Gamma|},\\quad RL=-20\\log_{10}|\\Gamma|'}</Tex>
          <p className="mute">Patrón de {fix(r.hpbw * DEG, 1)}° de ancho de haz: la desadaptación no cambia su forma, solo su nivel.</p>
        </Panel>
      </div>
    </div>
  )
}
function Flow({ inc, acc, eff }: { inc: number; acc: number; eff: number }) {
  const B: [string, number, string][] = [['Incidente', 1, 'a'], ['Aceptada', acc, 'a'], ['Radiada', acc * eff, 'b'], ['Reflejada', 1 - acc, 'c'], ['Calor', acc * (1 - eff), 'd']]
  return <div className="bars">{B.map(([t, f, c]) => <div key={t}><span>{t}</span><i className={c} style={{ width: `${Math.max(0.4, f * 100)}%` }} /><b>{fW(inc * f, 3)}</b></div>)}</div>
}
