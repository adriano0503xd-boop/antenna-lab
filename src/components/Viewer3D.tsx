import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { AntennaScene, type CamView, type Probe } from '../three/AntennaScene'
import { stops } from '../three/colormap'
import { DEG, type AntennaResult } from '../physics/antenna'
import { deg, fHz, fix, sig, typeName } from '../format'
import { canvasBlob, saveBlob } from '../save'
import { useProbe, useStore, type ViewCfg } from '../state/store'
import { token } from './Plot'

export const CAMS: [CamView, string][] = [['iso', 'Isométrica'], ['front', 'Frontal'], ['side', 'Lateral'], ['top', 'Superior']]

interface Props {
  r: AntennaResult; view: ViewCfg; offsetDb?: number; minimal?: boolean
  sceneRef?: RefObject<AntennaScene | null>
}
export function Viewer3D({ r, view, offsetDb = 0, minimal, sceneRef }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<AntennaScene | null>(null)
  const [fail, setFail] = useState(false)
  const [hit, setHit] = useState<Probe | null>(null)
  const theme = useStore((s) => s.theme)
  const probe = useProbe()
  useEffect(() => {
    try {
      const s = new AntennaScene(host.current!)
      scene.current = s
      if (sceneRef) sceneRef.current = s
      if (!minimal) s.onProbe = setHit
      return () => { s.dispose(); scene.current = null; if (sceneRef) sceneRef.current = null }
    } catch { setFail(true) }
  }, [])
  useEffect(() => { scene.current?.setData(r, view, theme, offsetDb) }, [r, view, theme, offsetDb])
  useEffect(() => { if (!minimal) scene.current?.setProbe(probe) }, [probe, minimal])
  return (
    <div className="v3d">
      <div className="v3dhost" ref={host} role="img" aria-label={`Patrón de radiación tridimensional: ${typeName(r.params.type)}, ${fix(r.elec, 3)} longitudes de onda`} />
      {fail && <p className="v3dfail">Este navegador no ofrece WebGL. Los cálculos y las gráficas 2D siguen disponibles.</p>}
      {!minimal && <div className="hud tl">{hit
        ? <>θ = {deg(hit.theta)}, φ = {deg(hit.phi)}<br />{fix(hit.db, 2)} dB</>
        : <>Dibujo de la antena: 1λ = {fix(Math.min(1, 1.2 / (r.params.type === 'monopole' ? r.elec : r.elec / 2)), 2)} u</>}</div>}
    </div>
  )
}

/** Escala cromática en dB, común a la superficie 3D y al mapa de frecuencia. */
export function ColorBar({ view }: { view: Pick<ViewCfg, 'cmap' | 'range'> }) {
  const g = useMemo(() => stops(view.cmap).join(','), [view.cmap])
  return (
    <div className="cbar" aria-label={`Escala de color: de 0 a −${view.range} dB`}>
      <b>dB</b>
      <i style={{ background: `linear-gradient(to top,${g})` }} />
      <span>{[0, 1, 2, 3, 4].map((k) => <em key={k}>{k ? '−' : ''}{(view.range * k) / 4}</em>)}</span>
    </div>
  )
}

/** Imagen anotada con título, parámetros y escala de color. */
export function annotated(scene: AntennaScene, r: AntennaResult, v: ViewCfg, w = 1600, h = 1200): HTMLCanvasElement {
  const c = scene.snapshot(w, h)
  const o = document.createElement('canvas')
  o.width = w; o.height = h
  const g = o.getContext('2d')!
  g.fillStyle = token('view'); g.fillRect(0, 0, w, h)
  g.drawImage(c, 0, 0)
  g.fillStyle = token('ink')
  g.font = '600 38px Barlow, Arial'
  g.fillText(`${typeName(r.params.type)}, ${fix(r.elec, 3)}λ a ${fHz(r.params.freq)}`, 44, 66)
  g.font = '28px Barlow, Arial'
  const sc = { field: 'radio ∝ |E|', power: 'radio ∝ U', db: `radio en dB, rango ${v.range} dB` }[v.scale]
  g.fillText(`D = ${fix(r.DdBi)} dBi   G = ${fix(r.GdBi)} dBi   HPBW = ${sig(r.hpbw * DEG)}°   ${sc}`, 44, 108)
  const x = w - 120, y0 = 170, hh = 560, s = stops(v.cmap, 24)
  const gr = g.createLinearGradient(0, y0 + hh, 0, y0)
  s.forEach((k, i) => gr.addColorStop(i / 24, k))
  g.fillStyle = gr; g.fillRect(x, y0, 26, hh)
  g.fillStyle = token('ink'); g.font = '26px Barlow, Arial'; g.textAlign = 'right'
  for (let k = 0; k <= 4; k++) g.fillText(`${k ? '−' : ''}${(v.range * k) / 4}`, x - 10, y0 + (hh * k) / 4 + 9)
  g.fillText('dB', x + 26, y0 - 20)
  return o
}
export const save3D = async (scene: AntennaScene, r: AntennaResult, v: ViewCfg, name = 'patron-3d') =>
  saveBlob(`${name}.png`, await canvasBlob(annotated(scene, r, v)))
/** Genera la imagen 3D sin que el simulador esté en pantalla (para el reporte). */
export function render3D(r: AntennaResult, v: ViewCfg, theme: string): string | null {
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;left:-9999px;width:800px;height:600px'
  document.body.appendChild(d)
  try {
    const s = new AntennaScene(d)
    s.setData(r, { ...v, spin: false }, theme)
    s.setCamera('iso')
    const u = annotated(s, r, v, 1200, 900).toDataURL('image/png')
    s.dispose()
    return u
  } catch { return null } finally { d.remove() }
}
