import { lazy, Suspense, useMemo, useState } from 'react'
import { COURSE, MODULES, SCHOOL, TEACHER, TEAM, UNIT, UNIVERSITY } from '../config'
import { analyze, C0 } from '../physics/antenna'
import { deg, fix, typeName } from '../format'
import { go } from '../nav'
import { set, useStore, type ViewCfg } from '../state/store'
const Viewer = lazy(() => import('../components/Viewer3D').then((m) => ({ default: m.Viewer3D })))
const Bar = lazy(() => import('../components/Viewer3D').then((m) => ({ default: m.ColorBar })))
const DEMO = [['dipole', 0.5, 'Dipolo λ/2'], ['dipole', 1.25, 'Dipolo 5λ/4'], ['dipole', 1.5, 'Dipolo 3λ/2'], ['monopole', 0.25, 'Monopolo λ/4'], ['monopole', 0.625, 'Monopolo 5λ/8']] as const
const WHAT: Record<string, string> = {
  fundamentos: 'Ondas, corriente, polarización y regiones de campo, con animaciones', geometria: 'Dimensiones teóricas y prácticas con plano acotado', simulador: 'Patrón 3D y resultados en tiempo real',
  diagramas: 'Planos E y H, lóbulos, nulos y ancho de haz', parametros: 'Ecuaciones con los valores sustituidos', frecuencia: 'Barrido con longitud física fija',
  impedancias: 'Carta de Smith, ROE y lectura de archivos .s1p', comparador: 'Dipolo y monopolo lado a lado', laboratorio: 'Siete experimentos con comprobación', aplicaciones: 'Enlaces, cámara anecoica y analizador vectorial', metodologia: 'Hipótesis, validación y bibliografía',
}
export default function Home() {
  const [k, setK] = useState(2), view = useStore((s) => s.view)
  const [type, e] = DEMO[k]
  const r = useMemo(() => analyze({ type, freq: 2.4e9, length: (e * C0) / 2.4e9, pAcc: 1, eff: 1 }), [k])
  const v = useMemo<ViewCfg>(() => ({ ...view, scale: 'field', surface: true, mesh: true, cut: false, hp: false, current: false, spin: !matchMedia('(prefers-reduced-motion: reduce)').matches }), [view])
  return (
    <div className="page home">
      <section className="hero panel">
        <div className="htext">
          <h1>Antenna Lab</h1><p className="sub">Simulador de radiación electromagnética</p>
          <p>Diseñe un dipolo o un monopolo, cambie sus parámetros y observe el patrón de radiación calculado a partir de las ecuaciones de campo.</p>
          <div className="btns"><button type="button" className="pri" onClick={() => { set({ params: r.params, notice: '' }); go('simulador') }}>Abrir esta antena en el simulador</button><button type="button" onClick={() => go('laboratorio')}>Ir al laboratorio</button></div>
          <dl className="mini4"><div><dt>Directividad</dt><dd>{fix(r.DdBi)} dBi</dd></div><div><dt>Ancho de haz</dt><dd>{deg(r.hpbw)}</dd></div><div><dt>Resistencia de radiación</dt><dd>{fix(r.Rr, 1)} Ω</dd></div><div><dt>Lóbulos en el corte</dt><dd>{r.lobes.length}</dd></div></dl>
        </div>
        <div className="hview"><div className="stage"><Suspense fallback={<p className="wait">Cargando vista 3D…</p>}><Viewer r={r} view={v} minimal /><Bar view={v} /></Suspense></div>
          <div className="chips">{DEMO.map(([, , t], i) => <button type="button" key={t} aria-pressed={i === k} onClick={() => setK(i)}>{t}</button>)}</div>
          <p className="mute">{typeName(type)}, sin pérdidas. Arrastre para girar.</p></div>
      </section>
      <section className="index"><h2>Módulos</h2><ul>{MODULES.slice(1).map((m) => <li key={m.id}><a href={`#${m.id}`}><b>{m.label}</b><span>{WHAT[m.id]}</span></a></li>)}</ul></section>
      <section className="credits"><div><h2>Integrantes</h2><ul className="plain">{TEAM.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div><h2>Curso</h2><p>{COURSE}<br />{UNIT}<br />Docente: {TEACHER}</p><p>{SCHOOL}<br />{UNIVERSITY}</p></div>
        <div><h2>Alcance</h2><p>Modelos analíticos de conductor delgado. No es un solucionador de onda completa. Las hipótesis y la validación están en <a href="#metodologia">Metodología</a>.</p></div></section>
    </div>
  )
}
