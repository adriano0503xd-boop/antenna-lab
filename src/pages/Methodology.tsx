import { useMemo } from 'react'
import { Head, Panel, Tex } from '../components/ui'
import { passes, runValidation } from '../physics/validation'
import { COURSE, SCHOOL, TEACHER, TEAM, UNIT, UNIVERSITY } from '../config'
import { fix } from '../format'
import { saveCsv } from '../save'

export default function Methodology() {
  const V = useMemo(runValidation, []), ok = V.filter(passes).length
  return (
    <div className="page">
      <Head title="Metodología y referencias">Qué calcula la plataforma, bajo qué hipótesis y cómo se comprobó.</Head>
      <Panel title={`Validación: ${ok} de ${V.length} casos dentro de tolerancia`} actions={<button type="button" onClick={() => saveCsv('validacion.csv', [['caso', 'magnitud', 'calculado', 'referencia', 'tolerancia', 'unidad', 'cumple'], ...V.map((c) => [c.group, c.name, c.calc, c.ref, c.tol, c.unit, passes(c) ? 'si' : 'no'])])}>Exportar CSV</button>}>
        <p>Se recalcula en su navegador al abrir este módulo, con las mismas funciones que usa el simulador.</p>
        <div className="scroll"><table><thead><tr><th>Caso</th><th>Magnitud</th><th>Calculado</th><th>Referencia</th><th>Diferencia</th><th>Resultado</th></tr></thead>
          <tbody>{V.map((c) => <tr key={c.group + c.name}><td>{c.group}</td><td>{c.name}</td><td>{fix(c.calc, c.digits)} {c.unit}</td><td>{+c.ref.toFixed(7)} {c.unit}<small> {c.source}</small></td><td>{fix(c.calc - c.ref, c.digits)}</td><td className={passes(c) ? 'okmsg' : 'err'}>{passes(c) ? 'Cumple' : 'No cumple'}</td></tr>)}</tbody></table></div>
      </Panel>
      <div className="g2">
        <Panel title="Hipótesis del modelo"><ul>
          <li>Conductor recto y muy delgado: diámetro mucho menor que l y que λ.</li><li>Corriente sinusoidal, nula en los extremos y con alimentación central de separación despreciable.</li><li>Dipolo aislado en el vacío.</li>
          <li>Monopolo sobre un plano conductor perfecto, plano e infinito. Se resuelve como un dipolo de longitud 2h y se anula el campo bajo el plano.</li><li>Observador en campo lejano.</li><li>La eficiencia de radiación la fija el usuario; no se deduce del material.</li><li>Línea de transmisión sin pérdidas y con impedancia real.</li></ul></Panel>
        <Panel title="Limitaciones"><ul>
          <li>No es un solucionador de onda completa: no usa el método de momentos, elementos finitos ni diferencias finitas.</li><li>No incluye suelo real, plano finito, mástiles, cajas, cuerpo humano ni otras antenas.</li><li>En dipolos cercanos a l = λ la corriente real no se anula en la entrada; por eso la resistencia de entrada se marca como no definida.</li>
          <li>La impedancia del modelo de FEM inducida es una estimación para conductores delgados cerca de λ/2.</li><li>Los nulos teóricos son perfectos. En una medición quedan entre −20 y −40 dB por reflexiones, asimetrías y corriente en el cable.</li><li>Para diseñar un producto, contraste con NEC, HFSS, CST u otro programa y con mediciones.</li></ul></Panel>
      </div>
      <Panel title="Método numérico">
        <div className="g2"><div><Tex block>{'f(\\theta)=\\frac{2\\,\\sin\\!\\left[\\frac{\\kappa(1+\\cos\\theta)}{2}\\right]\\sin\\!\\left[\\frac{\\kappa(1-\\cos\\theta)}{2}\\right]}{\\sin\\theta},\\qquad \\kappa=\\frac{kl}{2}\\ \\text{o}\\ kh'}</Tex>
          <p>Es la misma ecuación del patrón, escrita como producto para no perder cifras cuando la antena es muy corta.</p></div>
          <ul><li>Directividad y resistencia: regla de Simpson con 2000 intervalos, contrastada con la forma cerrada en Si y Ci.</li><li>Máximos: malla de 0.1° y refinamiento por sección áurea.</li><li>Límites de −3 dB: bisección sobre U = U<sub>m</sub>áx/2.</li><li>Nulos: solución analítica de f(θ) = 0.</li><li>Superficie 3D: f(θ) evaluada en cada paralelo de la malla, entre 120 y 720 divisiones en θ.</li></ul></div>
      </Panel>
      <Panel title="Términos que suelen confundirse">
        <table><thead><tr><th>Término</th><th>Potencia de referencia</th><th>Pérdidas que incluye</th></tr></thead><tbody>
          <tr><td>Directividad (D)</td><td>Radiada</td><td>Ninguna</td></tr><tr><td>Ganancia (G)</td><td>Aceptada</td><td>Calor en conductor y dieléctrico</td></tr><tr><td>Ganancia realizada (G<sub>re</sub>)</td><td>Incidente</td><td>Calor y desadaptación</td></tr></tbody></table>
      </Panel>
      <Panel title="Referencias bibliográficas"><ol className="refs">
        <li>C. A. Balanis, <i>Antenna Theory: Analysis and Design</i>, 4.ª ed. Hoboken, NJ: Wiley, 2016. ISBN 978-1-118-64206-1. Dipolo finito e imágenes: cap. 4. Impedancia por FEM inducida: cap. 8.</li>
        <li>D. M. Pozar, <i>Microwave Engineering</i>, 4.ª ed. Hoboken, NJ: Wiley, 2012. ISBN 978-0-470-63155-3. Líneas, carta de Smith y parámetros S: caps. 2 y 4.</li>
        <li>W. L. Stutzman y G. A. Thiele, <i>Antenna Theory and Design</i>, 3.ª ed. Hoboken, NJ: Wiley, 2012. Criterios de campo lejano.</li>
        <li><a href="https://standards.ieee.org/ieee/145/7742/">IEEE Std 145-2025</a>, <i>IEEE Standard for Definitions of Terms for Antennas</i>.</li>
        <li><a href="https://standards.ieee.org/ieee/149/6667">IEEE Std 149-2021</a>, <i>IEEE Recommended Practice for Antenna Measurements</i>.</li></ol></Panel>
      <Panel title="Equipo"><div className="g2"><ul className="plain">{TEAM.map((t) => <li key={t}>{t}</li>)}</ul><p>Docente: {TEACHER}<br />{COURSE}<br />{UNIT}<br />{SCHOOL}<br />{UNIVERSITY}</p></div>
        <p className="mute">Construido con React, TypeScript, Three.js, Plotly.js, KaTeX y Vite.</p></Panel>
    </div>
  )
}
