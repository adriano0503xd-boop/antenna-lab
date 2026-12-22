import { DEG, normDb, normField, intensity, type AntennaResult } from './physics/antenna'
import { analyzeMatch } from './physics/impedance'
import { COURSE, SCHOOL, UNIT, UNIVERSITY } from './config'
import { CUR, deg, eng, fHz, fix, fM, fW, sig, typeName } from './format'
import { saveCsv } from './save'
import { get } from './state/store'
import { cartesian, polarE } from './components/charts'
import { onPaper, plotImage } from './components/Plot'

const list = (a: number[]) => a.map((t) => deg(t)).join(' y ')
export function resultRows(r: AntennaResult): [string, string][] {
  const p = r.params, mono = p.type === 'monopole'
  return [
    ['Tipo de antena', typeName(p.type)],
    ['Frecuencia (f)', fHz(p.freq, 6)],
    ['Longitud de onda (λ)', fM(r.lambda, 5)],
    ['Número de onda (k)', `${sig(r.k, 5)} rad/m`],
    [mono ? 'Altura física (h)' : 'Longitud física (l)', fM(p.length, 5)],
    ['Longitud eléctrica', `${fix(r.elec, 4)} λ`],
    ['Potencia aceptada', fW(p.pAcc)],
    ['Eficiencia de radiación', `${sig(p.eff * 100)} %`],
    ['Potencia radiada', fW(r.pRad)],
    ['Potencia disipada', fW(r.pLoss)],
    ['Directividad máxima', `${fix(r.D, 3)} (${fix(r.DdBi)} dBi)`],
    ['Ganancia máxima', `${fix(r.G, 3)} (${fix(r.GdBi)} dBi)`],
    ['Resistencia de radiación (referida a Imáx)', `${fix(r.Rr)} Ω`],
    ['Resistencia de radiación (referida a la entrada)', r.Rin ? `${fix(r.Rin)} Ω` : 'No definida en este modelo'],
    ['Corriente máxima (pico)', eng(r.I0, CUR)],
    ['Ancho de haz de media potencia', `${deg(r.hpbw, 2)}${r.hpbwTruncated ? ' (medido sobre el horizonte)' : ''}`],
    ['Dirección de máxima radiación (θ)', `${list(r.mainDirs)}, para todo φ`],
    ['Nulos (θ)', list(r.nulls)],
    ['PIRE', `${fW(r.eirp)} (${fix(10 * Math.log10(r.eirp * 1000))} dBm)`],
    ['Distancia mínima de campo lejano', fM(r.rFar)],
  ]
}
export function exportCsv(r: AntennaResult) {
  const rows: (string | number)[][] = [['Antenna Lab', 'Resultados de simulación'], ...resultRows(r), [],
    ['theta_deg', 'E_normalizado', 'U_normalizada', 'nivel_dB', 'ganancia_dBi', 'U_W_sr']]
  for (let d = 0; d <= 180; d++) {
    const t = d / DEG, f = normField(r, t), db = normDb(r, t)
    rows.push([d, f.toFixed(6), (f * f).toFixed(6), db === -Infinity ? '-inf' : db.toFixed(3), db === -Infinity ? '-inf' : (db + r.GdBi).toFixed(3), intensity(r, t).toExponential(5)])
  }
  return saveCsv(`antenna-lab_${r.params.type}_${Math.round(r.params.freq / 1e6)}MHz.csv`, rows)
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export interface ReportMeta { title: string; authors: string; teacher: string; notes: string; imp: boolean }
export const buildReport = (r: AntennaResult, m: ReportMeta) => onPaper(() => build(r, m))
async function build(r: AntennaResult, m: ReportMeta): Promise<string> {
  const { view, imp } = get()
  const { render3D } = await import('./components/Viewer3D')
  const pe = polarE(r, { ...view, scale: 'db' }), ca = cartesian(r, { ...view, scale: 'db' })
  const [i1, i2] = await Promise.all([plotImage(pe.data, pe.layout, 620, 540), plotImage(ca.data, ca.layout, 620, 540)])
  const i3 = render3D(r, view, 'light')
  const z = analyzeMatch(imp.r, imp.x, imp.z0)
  const rows = (a: [string, string][]) => `<table>${a.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`
  const mono = r.params.type === 'monopole'
  const lob = r.lobes.map((l) => `<tr><td>${l.main ? 'Principal' : 'Secundario'}</td><td>${deg(l.theta, 2)}</td><td>${fix(l.db)} dB</td><td>${fix(l.db + r.GdBi)} dBi</td></tr>`).join('')
  const now = new Date().toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' })
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title><style>
body{font:15px/1.5 Arial,sans-serif;color:#14202b;max-width:820px;margin:0 auto;padding:32px 20px}h1{font-size:25px;margin:18px 0 6px}h2{font-size:18px;margin:30px 0 8px;border-bottom:1px solid #9fb0bd;padding-bottom:4px}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #c5d0d9;padding:5px 9px;text-align:left;font-weight:400}th{width:52%;background:#f2f5f8}thead th{width:auto;font-weight:600}img{max-width:100%;display:block;margin:8px auto}figure{margin:14px 0;break-inside:avoid}figcaption{font-size:13px;color:#47596a;text-align:center}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}button{font:inherit;padding:8px 14px}@media print{button{display:none}body{padding:0}}</style></head><body>
<button onclick="print()">Imprimir o guardar como PDF</button>
<p>${UNIVERSITY}<br>${SCHOOL}<br>${COURSE}. ${UNIT}</p><h1>${esc(m.title)}</h1>
<p>${m.authors.split('\n').filter((x) => x.trim()).map(esc).join('<br>')}</p><p>${m.teacher.trim() ? `Docente: ${esc(m.teacher)}<br>` : ''}Generado: ${now}</p>
<h2>Parámetros y resultados</h2>${rows(resultRows(r))}
<h2>Patrón de radiación</h2>${i3 ? `<figure><img src="${i3}" alt="Patrón 3D"><figcaption>Figura 1. Patrón tridimensional calculado. El color indica el nivel relativo en dB.</figcaption></figure>` : ''}
<div class="pair"><figure><img src="${i1}" alt="Plano E"><figcaption>Figura 2. Plano E en dB.</figcaption></figure><figure><img src="${i2}" alt="Diagrama cartesiano"><figcaption>Figura 3. Diagrama cartesiano y ancho de haz.</figcaption></figure></div>
<h2>Lóbulos</h2><table><thead><tr><th>Lóbulo</th><th>θ</th><th>Nivel relativo</th><th>Ganancia</th></tr></thead>${lob}</table>
${m.imp ? `<h2>Adaptación de impedancias</h2>${rows([
    ['Impedancia de la antena', `${sig(imp.r)} ${imp.x < 0 ? '−' : '+'} j${sig(Math.abs(imp.x))} Ω`], ['Origen del valor', esc(imp.source)], ['Impedancia de la línea', `${sig(imp.z0)} Ω`],
    ['Coeficiente de reflexión', `${fix(z.mag, 4)} ∠ ${fix(z.phase, 1)}°`], ['ROE', fix(z.vswr, 3)], ['Pérdida de retorno', `${fix(z.rl)} dB`],
    ['Pérdida por desadaptación', `${fix(z.mismatchDb, 3)} dB`], ['Ganancia realizada', `${fix(r.GdBi - z.mismatchDb)} dBi`]])}` : ''}
${m.notes.trim() ? `<h2>Observaciones</h2><p>${esc(m.notes).replace(/\n/g, '<br>')}</p>` : ''}
<h2>Modelo e hipótesis</h2><ul><li>Conductor recto, muy delgado y con corriente sinusoidal: f(θ) = [cos(${mono ? 'kh' : 'kl/2'}·cosθ) − cos(${mono ? 'kh' : 'kl/2'})]/senθ.</li>
<li>Directividad: D = 2·f²máx / ∫f² senθ dθ, integrada con la regla de Simpson (2000 intervalos).</li>
<li>${mono ? 'Plano conductor perfecto e infinito, resuelto por el método de las imágenes.' : 'Antena en el espacio libre, sin objetos cercanos.'}</li>
<li>La eficiencia es un dato ingresado por el usuario. El programa no es un solucionador electromagnético de onda completa.</li></ul>
<p>Referencia principal: C. A. Balanis, <i>Antenna Theory: Analysis and Design</i>, 4.ª ed., Wiley, 2016.</p></body></html>`
}
