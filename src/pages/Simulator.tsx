import { useMemo, useRef, useState } from 'react'
import { AntennaControls, ViewControls } from '../components/Controls'
import { cartesian, polarE, polarH } from '../components/charts'
import { Plot } from '../components/Plot'
import { ReportDialog } from '../components/ReportDialog'
import { CAMS, ColorBar, save3D, Viewer3D } from '../components/Viewer3D'
import { Info, Panel, Range, rich } from '../components/ui'
import type { AntennaScene } from '../three/AntennaScene'
import { DEG, intensity, normDb } from '../physics/antenna'
import { deg, fix, fM, fW, sig } from '../format'
import { exportCsv } from '../report'
import { set, setProbe, setView, useAntenna, useProbe, useStore } from '../state/store'

export function Results() {
  const r = useAntenna(), mono = r.params.type === 'monopole'
  const rows: [string, string, string, string, string?][] = [
    ['Directividad máxima', 'D', `${fix(r.DdBi)} dBi`, `${fix(r.D, 3)} lineal`, 'Cuánto concentra la antena la potencia radiada en su mejor dirección, respecto de un radiador isotrópico.'],
    ['Ganancia', 'G', `${fix(r.GdBi)} dBi`, `${fix(r.G, 3)} lineal`, 'Directividad multiplicada por la eficiencia de radiación. No incluye la desadaptación; esa corrección da la ganancia realizada (módulo 8).'],
    ['Longitud de onda', 'λ', fM(r.lambda), `k = ${sig(r.k)} rad/m`, 'Distancia que recorre la onda en un periodo.'],
    ['Longitud eléctrica', mono ? 'h/λ' : 'l/λ', `${fix(r.elec, 4)} λ`, `${fM(r.params.length)} físicos`, 'Tamaño de la antena medido en longitudes de onda.'],
    ['Potencia radiada', 'P_rad', fW(r.pRad), `${fW(r.pLoss)} disipados`, 'Potencia que abandona la antena como onda. Es la eficiencia por la potencia aceptada.'],
    ['Resistencia de radiación', 'R_r', `${fix(r.Rr)} Ω`, r.Rin ? `${fix(r.Rin)} Ω en la entrada` : 'Entrada: no definida', 'Resistencia equivalente que disiparía la potencia radiada, referida al máximo de corriente. El valor en la entrada diverge si allí la corriente se anula.'],
    ['Ancho de haz (−3 dB)', 'HPBW', deg(r.hpbw), r.hpbwTruncated ? 'Sobre el horizonte' : 'En el plano E', 'Ángulo dentro del cual la potencia no baja de la mitad del máximo.'],
    ['Máxima radiación', 'θ', r.mainDirs.map((t) => deg(t)).join(' y '), mono ? `Elevación ${r.mainDirs.map((t) => deg(Math.PI / 2 - t)).join(' y ')}` : 'Omnidireccional en φ', 'Ángulo medido desde el eje de la antena (Z).'],
  ]
  return (
    <dl className="results">
      {rows.map(([n, s, v, sub, info]) => (
        <div key={n}><dt>{n} <i>{rich(s)}</i>{info && <Info label={n}>{info}</Info>}</dt><dd><b>{v}</b><small>{sub}</small></dd></div>
      ))}
    </dl>
  )
}

export function SavedConfigs() {
  const saved = useStore((s) => s.saved), params = useStore((s) => s.params)
  const [name, setName] = useState('')
  const add = () => {
    const n = name.trim() || `Configuración ${saved.length + 1}`
    set({ saved: [...saved.filter((x) => x.name !== n), { name: n, params }], notice: '' })
    setName('')
  }
  return (
    <div className="ctl">
      <div className="row"><div className="field"><label htmlFor="sv">Nombre</label><input id="sv" value={name} placeholder={`Configuración ${saved.length + 1}`} onChange={(e) => setName(e.target.value)} /></div>
        <button type="button" onClick={add}>Guardar</button></div>
      {saved.length
        ? <ul className="saved">{saved.map((s) => <li key={s.name}><button type="button" className="link" onClick={() => set({ params: s.params, notice: `Se cargó "${s.name}".` })}>{s.name}</button>
          <button type="button" aria-label={`Eliminar ${s.name}`} onClick={() => set({ saved: saved.filter((x) => x !== s) })}>Quitar</button></li>)}</ul>
        : <p className="mute">Se guardan solo en este navegador.</p>}
    </div>
  )
}

export default function Simulator() {
  const r = useAntenna(), v = useStore((s) => s.view), theme = useStore((s) => s.theme), probe = useProbe()
  const scene = useRef<AntennaScene | null>(null)
  const [rep, setRep] = useState(false)
  const e = useMemo(() => polarE(r, v, probe), [r, v, probe, theme])
  const h = useMemo(() => polarH(r, v), [r, v, theme])
  const c = useMemo(() => cartesian(r, v, probe), [r, v, probe, theme])
  const max = r.params.type === 'monopole' ? 90 : 180
  const t = Math.min(probe, max) / DEG
  return (
    <div className="sim">
      <h1 className="sr">Simulador 3D</h1>
      <aside className="simL">
        <Panel title="Antena"><AntennaControls /></Panel>
        <Panel title="Visualización"><ViewControls /></Panel>
        <Panel title="Configuraciones guardadas"><SavedConfigs /></Panel>
      </aside>
      <section className="simC panel">
        <div className="tools">
          <div className="seg" role="group" aria-label="Vistas de cámara">{CAMS.map(([k, n]) => <button type="button" key={k} onClick={() => scene.current?.setCamera(k)}>{n}</button>)}</div>
          <div className="seg" role="group" aria-label="Acciones de la vista">
            <button type="button" aria-pressed={v.spin} onClick={() => setView({ spin: !v.spin })}>Rotación</button>
            <button type="button" onClick={() => { setView({ spin: false }); scene.current?.setCamera('iso') }}>Restablecer cámara</button>
            <button type="button" onClick={() => scene.current && save3D(scene.current, r, v)}>Guardar PNG</button>
          </div>
        </div>
        <div className="stage"><Viewer3D r={r} view={v} sceneRef={scene} /><ColorBar view={v} /></div>
        <div className="probe">
          <Range label="Ángulo de inspección θ" value={Math.min(probe, max)} min={0} max={max} step={0.5} out={`${fix(Math.min(probe, max), 1)}°`} onChange={setProbe} />
          <p>{fix(normDb(r, t))} dB relativos, {fix(normDb(r, t) + r.GdBi)} dBi, U = {sig(intensity(r, t), 3)} W/sr</p>
        </div>
      </section>
      <aside className="simR">
        <Panel title="Resultados"><Results /></Panel>
        <div className="btns"><button type="button" onClick={() => exportCsv(r)}>Exportar CSV</button><button type="button" className="pri" onClick={() => setRep(true)}>Generar reporte</button></div>
      </aside>
      <section className="simB">
        <Panel title="Plano E"><Plot {...e} name="plano-e" height={300} alt="Diagrama polar del plano E" onHover={(p) => setProbe(p.theta > 180 ? 360 - p.theta : p.theta)} /></Panel>
        <Panel title="Plano H (θ = 90°)"><Plot {...h} name="plano-h" height={300} alt="Diagrama polar del plano H" /></Panel>
        <Panel title="Nivel frente a θ"><Plot {...c} name="cartesiano" height={300} alt="Diagrama cartesiano de radiación" onHover={(p) => setProbe(p.x)} /></Panel>
      </section>
      {rep && <ReportDialog r={r} onClose={() => setRep(false)} />}
    </div>
  )
}
