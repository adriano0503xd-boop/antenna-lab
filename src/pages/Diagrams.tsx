import { useMemo } from 'react'
import { AntennaControls } from '../components/Controls'
import { cartesian, polarE, polarH } from '../components/charts'
import { Plot } from '../components/Plot'
import { Head, Panel, Range, Seg } from '../components/ui'
import { DEG, normDb } from '../physics/antenna'
import { deg, fix } from '../format'
import { setProbe, setView, useAntenna, useProbe, useStore } from '../state/store'

export default function Diagrams() {
  const r = useAntenna(), v = useStore((s) => s.view), theme = useStore((s) => s.theme), probe = useProbe()
  const e = useMemo(() => polarE(r, v, probe), [r, v, probe, theme])
  const h = useMemo(() => polarH(r, v), [r, v, theme])
  const c = useMemo(() => cartesian(r, v, probe), [r, v, probe, theme])
  const hz = normDb(r, Math.PI / 2)
  return (
    <div className="page">
      <Head title="Diagramas de radiación 2D">Cortes del mismo patrón que se ve en 3D. El plano E contiene el eje de la antena; el plano H es perpendicular a ella.</Head>
      <div className="split">
        <Panel title="Modelo activo">
          <AntennaControls compact />
          <div className="ctl">
            <div className="field"><div className="lab"><span>Escala</span></div><Seg label="Escala" value={v.scale} options={[['db', 'dB'], ['field', '|E|'], ['power', 'U']]} onChange={(scale) => setView({ scale })} /></div>
            <Range label="Rango dinámico" value={v.range} min={10} max={60} step={10} out={`${v.range} dB`} onChange={(range) => setView({ range })} />
          </div>
        </Panel>
        <div className="stack">
          <div className="g2">
            <Panel title="Plano E (φ = 0° y 180°)"><Plot {...e} name="plano-e" height={380} alt="Diagrama polar del plano E" onHover={(p) => setProbe(p.theta > 180 ? 360 - p.theta : p.theta)} /></Panel>
            <Panel title="Plano H (θ = 90°)"><Plot {...h} name="plano-h" height={380} alt="Diagrama polar del plano H" />
              <p className="mute">{hz < -0.01 ? `En el horizonte el nivel es ${fix(hz)} dB respecto del máximo, que apunta a otro ángulo.` : 'Circular: la antena es simétrica alrededor de su eje, así que el nivel no depende de φ.'}</p></Panel>
          </div>
          <Panel title="Diagrama cartesiano"><Plot {...c} name="cartesiano" height={360} alt="Diagrama cartesiano de radiación" onHover={(p) => setProbe(p.x)} />
            <ul className="key"><li className="k-beam">Ancho de haz</li><li className="k-half">Nivel de −3 dB</li><li className="k-null">Nulo</li><li className="k-main">Máximo principal</li><li className="k-side">Lóbulo secundario</li></ul></Panel>
        </div>
      </div>
      <div className="g2">
        <Panel title="Lóbulos">
          <table><thead><tr><th>Lóbulo</th><th>θ</th><th>Nivel (dB)</th><th>Ganancia (dBi)</th></tr></thead>
            <tbody>{r.lobes.map((l) => <tr key={l.theta}><td>{l.main ? 'Principal' : 'Secundario'}</td><td>{deg(l.theta, 2)}</td><td>{fix(l.db)}</td><td>{fix(l.db + r.GdBi)}</td></tr>)}</tbody></table>
          {!r.lobes.some((l) => !l.main) && <p className="mute">No hay lóbulos secundarios con esta longitud.{r.params.type === 'dipole' ? ' En el dipolo aparecen al superar l = λ.' : ' En el monopolo aparecen al superar h = λ/2.'}</p>}
        </Panel>
        <Panel title="Nulos y ancho de haz">
          <table><tbody>
            <tr><th>Nulos (θ)</th><td>{r.nulls.map((t) => deg(t)).join(', ')}</td></tr>
            <tr><th>Límites de −3 dB</th><td>{r.hpbwEdges.map((t) => deg(t, 2)).join(' a ')}</td></tr>
            <tr><th>Ancho de haz</th><td>{fix(r.hpbw * DEG)}°</td></tr>
            <tr><th>Máximo</th><td>{r.mainDirs.map((t) => deg(t, 2)).join(' y ')}</td></tr></tbody></table>
          {r.hpbwTruncated && <p className="mute">El plano de tierra recorta el haz: solo se cuenta la parte sobre el horizonte. El dipolo equivalente tiene el doble, {fix(2 * r.hpbw * DEG, 1)}°.</p>}
        </Panel>
      </div>
    </div>
  )
}
