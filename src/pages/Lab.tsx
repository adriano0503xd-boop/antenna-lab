import { useMemo, useState } from 'react'
import { Head, Panel, rich } from '../components/ui'
import { analyze, C0, DEG, wavelength, type AntennaParams, type AntennaType } from '../physics/antenna'
import { analyzeMatch } from '../physics/impedance'
import { deg, fHz, fix, fM, parseNum, sig } from '../format'
import { go } from '../nav'
import type { ModuleId } from '../config'
import { get, set, setView, useStore, type ViewCfg } from '../state/store'

const an = (type: AntennaType, e: number, freq = 2.4e9, eff = 1) => analyze({ type, freq, length: (e * C0) / freq, pAcc: 1, eff })
interface Exp {
  t: string; goal: string; conf: string; steps: string[]; cols: string[]; rows: () => string[][]
  expect: string; why: string; q: string; ans: number; tol: number; unit: string; to: ModuleId; toLabel: string
  load: () => void
}
const par = (type: AntennaType, freq: number, e: number, eff = 1): AntennaParams => ({ type, freq, length: (e * C0) / freq, pAcc: 1, eff })
const cfg = (p: AntennaParams, v: Partial<ViewCfg> = {}, lock: 'physical' | 'electrical' = 'physical', n = 1) => () => {
  set({ params: p, lock, notice: `Experimento ${n} cargado.` })
  setView({ scale: 'field', current: false, hp: false, cut: false, surface: true, mesh: true, range: v.scale === 'db' ? 40 : 20, ...v })
}
const EXPS: Exp[] = [
  { t: 'Influencia de la frecuencia en la longitud de onda', goal: 'Comprobar que la longitud de onda es inversamente proporcional a la frecuencia y calcular la longitud de un dipolo de media onda en cada banda.',
    conf: 'Dipolo de λ/2 a 433 MHz, conservando la longitud eléctrica.', steps: ['Cargue la configuración.', 'Anote la longitud de onda y la longitud física.', 'Pulse 915 MHz, 2.4 GHz y 5.8 GHz y repita la lectura.', 'Multiplique frecuencia por longitud de onda en cada caso.'],
    cols: ['Frecuencia', 'λ', 'Dipolo λ/2', 'f·λ (m/s)'], rows: () => [433e6, 915e6, 2.4e9, 5.8e9].map((f) => [fHz(f), fM(wavelength(f)), fM(wavelength(f) / 2), String(Math.round(f * wavelength(f)))]),
    expect: 'La longitud de onda baja de 69.24 cm a 5.169 cm. El patrón no cambia.', why: 'El producto f·λ siempre es c. Como se conserva la longitud eléctrica, la antena se encoge en la misma proporción que la onda y radia con la misma forma.',
    q: '¿Cuál es la longitud de onda, en cm, a 868 MHz?', ans: (C0 / 868e6) * 100, tol: 0.1, unit: 'cm', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('dipole', 433e6, 0.5), {}, 'electrical', 1) },
  { t: 'Influencia de la longitud eléctrica en el patrón', goal: 'Observar cómo se estrecha el haz al alargar el dipolo hasta una longitud de onda.',
    conf: 'Dipolo de λ/10 a 2.4 GHz.', steps: ['Cargue la configuración.', 'Cambie la longitud eléctrica: 0.1, 0.5, 0.75 y 1.', 'Registre directividad y ancho de haz.', 'Compare la forma del plano E.'],
    cols: ['l/λ', 'D (dBi)', 'HPBW', 'R_r (Ω)'], rows: () => [0.1, 0.5, 0.75, 1].map((e) => { const r = an('dipole', e); return [fix(e), fix(r.DdBi), deg(r.hpbw), fix(r.Rr)] }),
    expect: 'La directividad sube de 1.76 a 3.82 dBi y el haz se cierra de casi 90° a 47.8°.', why: 'Una antena más larga tiene más puntos que radian en fase hacia el plano perpendicular, y fuera de él se cancelan más rápido.',
    q: '¿Qué directividad, en dBi, tiene un dipolo de l = 0.6λ?', ans: an('dipole', 0.6).DdBi, tol: 0.03, unit: 'dBi', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('dipole', 2.4e9, 0.1), {}, 'physical', 2) },
  { t: 'Formación de lóbulos secundarios', goal: 'Identificar la longitud a partir de la cual aparecen lóbulos secundarios y nulos intermedios.',
    conf: 'Dipolo de 5λ/4 a 2.4 GHz, escala en dB y corriente visible.', steps: ['Cargue la configuración y ubique los lóbulos pequeños.', 'Reduzca la longitud eléctrica hasta 1: los lóbulos desaparecen.', 'Súbala a 1.5: el máximo deja de estar en 90°.', 'Relacione cada cambio con el signo de la corriente.'],
    cols: ['l/λ', 'Máximo (θ)', 'Lóbulo secundario', 'Nulos intermedios'], rows: () => [1, 1.25, 1.5, 2].map((e) => { const r = an('dipole', e); const s = r.lobes.filter((l) => !l.main); return [fix(e), r.mainDirs.map((t) => deg(t)).join(' y '), s.length ? `${fix(Math.max(...s.map((l) => l.db)))} dB` : 'No hay', r.nulls.slice(1, -1).map((t) => deg(t)).join(', ') || 'No hay'] }),
    expect: 'Los lóbulos secundarios aparecen al superar l = λ. Con 3λ/2 el máximo se divide y apunta a 42.6° y 137.4°.', why: 'Cuando el dipolo supera λ, un tramo de la corriente circula en sentido opuesto. Sus campos se restan en unas direcciones y crean nulos.',
    q: '¿En qué ángulo menor de 90° está el nulo intermedio con l = 1.6λ?', ans: Math.acos(0.25) * DEG, tol: 0.6, unit: '°', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('dipole', 2.4e9, 1.25), { scale: 'db', current: true }, 'physical', 3) },
  { t: 'Comparación entre dipolo y monopolo', goal: 'Verificar el principio de las imágenes con un monopolo λ/4 y un dipolo λ/2.',
    conf: 'Monopolo de λ/4 a 915 MHz.', steps: ['Cargue la configuración y anote los resultados.', 'Cambie a dipolo: el simulador conserva la equivalencia l = 2h.', 'Reste las directividades y divida las resistencias.', 'Repita en el módulo de comparación.'],
    cols: ['Antena', 'D (dBi)', 'R_r (Ω)', 'Región radiada'], rows: () => [['Dipolo λ/2', an('dipole', 0.5), 'Esfera'], ['Monopolo λ/4', an('monopole', 0.25), 'Semiespacio']].map(([n, r, z]) => [n as string, fix((r as ReturnType<typeof an>).DdBi), fix((r as ReturnType<typeof an>).Rr), z as string]),
    expect: 'La directividad aumenta 3.01 dB y la resistencia de radiación se reduce a la mitad.', why: 'Con la misma corriente, ambos producen el mismo campo sobre el plano, pero el monopolo reparte la potencia en media esfera: radia la mitad y concentra el doble.',
    q: '¿Cuál es la resistencia de radiación, en Ω, de un monopolo de h = 0.2λ?', ans: an('monopole', 0.2).Rr, tol: 0.4, unit: 'Ω', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('monopole', 915e6, 0.25), {}, 'physical', 4) },
  { t: 'Influencia de la eficiencia sobre la ganancia', goal: 'Distinguir directividad de ganancia variando solo la eficiencia de radiación.',
    conf: 'Dipolo λ/2 a 2.4 GHz con eficiencia de 100 %.', steps: ['Cargue la configuración: D y G son iguales.', 'Baje la eficiencia a 80, 50 y 25 %.', 'Registre directividad, ganancia y potencia radiada.', 'Observe si cambia la forma del patrón.'],
    cols: ['η_r', 'D (dBi)', 'G (dBi)', 'P_rad (1 W)'], rows: () => [1, 0.8, 0.5, 0.25].map((e) => { const r = an('dipole', 0.5, 2.4e9, e); return [`${e * 100} %`, fix(r.DdBi), fix(r.GdBi), `${fix(r.pRad)} W`] }),
    expect: 'La directividad no cambia. La ganancia baja 3.01 dB cuando la eficiencia cae a la mitad.', why: 'Las pérdidas restan potencia por igual en todas las direcciones. La directividad describe la forma del patrón, y esa forma se conserva.',
    q: '¿Qué ganancia, en dBi, tiene el dipolo λ/2 con eficiencia de 60 %?', ans: an('dipole', 0.5, 2.4e9, 0.6).GdBi, tol: 0.05, unit: 'dBi', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('dipole', 2.4e9, 0.5, 1), {}, 'physical', 5) },
  { t: 'Adaptación y desadaptación de impedancias', goal: 'Medir cuánta potencia se refleja con distintas cargas en una línea de 50 Ω.',
    conf: 'Línea de 50 Ω con carga de 73 + j42.5 Ω y 1 W incidente.', steps: ['Cargue la configuración en el módulo de adaptación.', 'Anote |Γ|, ROE y potencia aceptada.', 'Anule la reactancia y compare.', 'Lleve el punto al centro de la carta de Smith.'],
    cols: ['Z_A (Ω)', '|Γ|', 'ROE', 'Aceptada'], rows: () => ([[73, 42.5], [73, 0], [50, 0], [150, 0]] as const).map(([a, b]) => { const m = analyzeMatch(a, b, 50); return [b ? `${a} + j${b}` : `${a}`, fix(m.mag, 3), fix(m.vswr), `${fix(m.accepted * 100, 1)} %`] }),
    expect: 'Al eliminar la reactancia, la ROE baja de 2.18 a 1.46. En el centro de la carta no hay reflexión.', why: 'La reflexión depende de la diferencia entre la impedancia de la antena y la de la línea. Acortar un poco el dipolo cancela su reactancia inductiva.',
    q: '¿Qué ROE produce una carga de 75 Ω en una línea de 50 Ω?', ans: 1.5, tol: 0.01, unit: '', to: 'impedancias', toLabel: 'Cargar en adaptación', load: () => set({ imp: { z0: 50, r: 73, x: 42.5, pInc: 1, source: 'Experimento 6: dipolo λ/2 muy delgado' } }) },
  { t: 'Determinación del ancho de haz de media potencia', goal: 'Medir el HPBW sobre el patrón y contrastarlo con el valor calculado.',
    conf: 'Dipolo λ/2 a 2.4 GHz, escala en dB y límites de −3 dB visibles.', steps: ['Cargue la configuración.', 'Mueva el ángulo de inspección hasta leer −3 dB antes del máximo.', 'Repita después del máximo.', 'Reste ambos ángulos y compare con el panel de resultados.'],
    cols: ['l/λ', 'θ₁', 'θ₂', 'HPBW'], rows: () => [0.02, 0.5, 1].map((e) => { const r = an('dipole', e); return [fix(e), deg(r.hpbwEdges[0]), deg(r.hpbwEdges[1]), deg(r.hpbw)] }),
    expect: 'Los límites están en 51.0° y 129.0°: el ancho de haz es de 78°.', why: 'A −3 dB la potencia es la mitad y el campo es 0.707 del máximo. Por eso los límites se ven en radios distintos según la escala elegida.',
    q: '¿Cuál es el HPBW, en grados, de un dipolo de l = 0.8λ?', ans: an('dipole', 0.8).hpbw * DEG, tol: 0.6, unit: '°', to: 'simulador', toLabel: 'Cargar en el simulador', load: cfg(par('dipole', 2.4e9, 0.5), { scale: 'db', hp: true }, 'physical', 7) },
]

export default function Lab() {
  const [i, setI] = useState(0)
  const x = EXPS[i], ans = useStore((s) => s.answers)
  const rows = useMemo(() => x.rows(), [x])
  const raw = ans[`q${i}`] ?? '', val = parseNum(raw)
  const ok = Math.abs(val - x.ans) <= x.tol
  const [shown, setShown] = useState<number | null>(null)
  const put = (k: string, v: string) => set({ answers: { ...get().answers, [k]: v } })
  return (
    <div className="page">
      <Head title="Laboratorio virtual">Siete experimentos. Las tablas se calculan en el momento con el mismo motor del simulador.</Head>
      <div className="split lab">
        <nav aria-label="Experimentos" className="panel"><ol className="exps">{EXPS.map((e, k) => <li key={e.t}><button type="button" aria-current={k === i} onClick={() => { setI(k); setShown(null) }}>{e.t}</button></li>)}</ol></nav>
        <div className="stack">
          <Panel title={`Experimento ${i + 1}: ${x.t}`} actions={<button type="button" className="pri" onClick={() => { x.load(); go(x.to) }}>{x.toLabel}</button>}>
            <h3>Objetivo</h3><p>{x.goal}</p>
            <h3>Configuración inicial</h3><p>{x.conf}</p>
            <h3>Procedimiento</h3><ol>{x.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </Panel>
          <Panel title="Resultados esperados">
            <table><thead><tr>{x.cols.map((c) => <th key={c}>{rich(c)}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table>
            <p>{x.expect}</p><h3>Interpretación</h3><p>{x.why}</p>
          </Panel>
          <Panel title="Compruebe su resultado"><div className="ctl">
            <div className="row"><div className="field"><label htmlFor="qa">{x.q}</label><div className="num"><input id="qa" inputMode="decimal" value={raw} onChange={(e) => { put(`q${i}`, e.target.value); setShown(null) }} />{x.unit && <span>{x.unit}</span>}</div></div>
              <button type="button" onClick={() => setShown(i)}>Comprobar</button></div>
            {shown === i && <p role="status" className={ok ? 'okmsg' : 'err'}>{Number.isNaN(val) ? 'Escriba un número.' : ok ? `Correcto. El modelo da ${sig(x.ans)} ${x.unit}.` : 'No coincide con el modelo. Configure ese caso y vuelva a leer el resultado.'}</p>}
            <div className="field"><label htmlFor="obs">Sus observaciones</label><textarea id="obs" rows={4} value={ans[`n${i}`] ?? ''} placeholder="Se guardan en este navegador" onChange={(e) => put(`n${i}`, e.target.value)} /></div>
          </div></Panel>
        </div>
      </div>
    </div>
  )
}
