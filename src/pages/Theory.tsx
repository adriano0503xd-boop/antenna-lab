import { useCallback, useMemo, useState } from 'react'
import { Anim } from '../components/Anim'
import { Plot, token } from '../components/Plot'
import { Head, Panel, Range, Tex } from '../components/ui'
import { useAntenna, useStore } from '../state/store'
import { fix, fM } from '../format'

type G = CanvasRenderingContext2D
const TAU = 2 * Math.PI
const txt = (g: G, s: string, x: number, y: number, c = 'ink', a: CanvasTextAlign = 'left', size = 14) => {
  g.font = `500 ${size}px Barlow, Arial`; g.fillStyle = token(c); g.textAlign = a; g.fillText(s, x, y)
}
const seg = (g: G, x0: number, y0: number, x1: number, y1: number, c: string, w = 1.5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }

/** Líneas de campo eléctrico del dipolo elemental: curvas de nivel de ψ = ρ·Hφ (solución exacta). */
let off: HTMLCanvasElement | null = null
function drawRadiation(g: G, w: number, h: number, t: number) {
  const N = 420, M = Math.round((N * h) / w)
  off ??= document.createElement('canvas')
  if (off.width !== N || off.height !== M) { off.width = N; off.height = M }
  const o = off.getContext('2d')!, im = o.createImageData(N, M)
  const span = 3.2, wt = TAU * t * 0.45, P = new Float32Array(N * M)
  const dark = document.documentElement.dataset.theme !== 'light'
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * span, z = (0.5 - (j + 0.5) / M) * span * (M / N)
    const rr = Math.hypot(x, z) + 1e-6, kr = TAU * rr, a = wt - kr
    P[j * N + i] = ((x * x) / (rr * rr)) * (Math.cos(a) / kr - Math.sin(a))
  }
  const bg = dark ? [12, 25, 37] : [246, 249, 251], ln = dark ? 225 : 40
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, p = P[q]
    const gx = P[j * N + Math.min(N - 1, i + 1)] - P[j * N + Math.max(0, i - 1)], gy = P[Math.min(M - 1, j + 1) * N + i] - P[Math.max(0, j - 1) * N + i]
    // Distancia en píxeles a la curva de nivel más próxima (ψ = ±0.1, ±0.3, ±0.5…)
    const lev = p * 5 - 0.5, d = Math.abs(lev - Math.round(lev)) / (2.5 * Math.hypot(gx, gy) + 1e-6)
    const s = Math.max(0, Math.min(1, 1.25 - d)) * 0.75, m = Math.min(1, Math.abs(p)) * 0.5, c = p > 0 ? [54, 170, 215] : [228, 122, 78]
    for (let k = 0; k < 3; k++) im.data[q * 4 + k] = (bg[k] * (1 - m) + c[k] * m) * (1 - s) + ln * s
    im.data[q * 4 + 3] = 255
  }
  o.putImageData(im, 0, 0)
  g.imageSmoothingEnabled = true
  g.drawImage(off, 0, 0, w, h)
  seg(g, w / 2, h / 2 - 9, w / 2, h / 2 + 9, dark ? '#fff' : '#000', 4)
  const lam = w / span
  seg(g, w - 16 - lam, h - 16, w - 16, h - 16, token('ink'), 2)
  txt(g, '1λ', w - 16 - lam / 2, h - 22, 'ink', 'center')
}
function drawTEM(g: G, w: number, h: number, t: number) {
  const x0 = 34, x1 = w - 46, cy = h * 0.5, A = h * 0.33, sx = 0.62 * A, sy = 0.45 * A
  seg(g, x0, cy, x1 + 14, cy, token('mute'))
  txt(g, 'k', x1 + 20, cy + 5)
  const n = 72, L = (x1 - x0) / 2.2, E = token('accent'), H = token('warn')
  const f = (x: number) => Math.cos(TAU * ((x - x0) / L - t * 0.35))
  for (let i = 0; i <= n; i += 2) {
    const x = x0 + ((x1 - x0) * i) / n, v = f(x)
    g.globalAlpha = 0.45
    seg(g, x, cy, x, cy - A * v, E, 1); seg(g, x, cy, x - sx * v, cy + sy * v, H, 1)
    g.globalAlpha = 1
  }
  for (const [c, px, py] of [[H, -sx, sy], [E, 0, -A]] as const) {
    g.strokeStyle = c; g.lineWidth = 2.2; g.beginPath()
    for (let x = x0; x <= x1; x += 2) { const v = f(x); g.lineTo(x + px * v, cy + py * v) }
    g.stroke()
  }
  txt(g, 'E', x0 - 20, cy - A * 0.8, 'accent'); txt(g, 'H', x0 - 20, cy + sy + 12, 'warn')
}
const drawCurrent = (el: number) => (g: G, w: number, h: number, t: number) => {
  const cy = h / 2, hw = w * 0.44, u = Math.cos(TAU * t * 0.35), kh = Math.PI * el, A = h * 0.33
  const I = (s: number) => Math.sin(kh * (1 - Math.abs(s)))
  seg(g, w / 2 - hw, cy, w / 2 - 5, cy, token('ink'), 5); seg(g, w / 2 + 5, cy, w / 2 + hw, cy, token('ink'), 5)
  g.fillStyle = token('null'); g.beginPath(); g.arc(w / 2, cy, 5, 0, TAU); g.fill()
  const curve = (m: number, c: string, lw: number, d: number[]) => {
    g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(d); g.beginPath()
    for (let i = 0; i <= 240; i++) { const s = i / 120 - 1; g.lineTo(w / 2 + hw * s, cy - A * m * I(s)) }
    g.stroke(); g.setLineDash([])
  }
  curve(1, token('mute'), 1, [4, 4]); curve(-1, token('mute'), 1, [4, 4]); curve(u, token('accent'), 2.5, [])
  for (let i = 1; i < 16; i++) {
    const s = i / 8 - 1, v = I(s) * u, x = w / 2 + hw * s
    if (Math.abs(s) < 0.02 || Math.abs(v) < 0.08) continue
    const d = 13 * v
    seg(g, x - d, cy + 14, x + d, cy + 14, v > 0 ? token('accent') : token('warn'), 2)
    seg(g, x + d, cy + 14, x + d - Math.sign(v) * 5, cy + 10, v > 0 ? token('accent') : token('warn'), 2)
    seg(g, x + d, cy + 14, x + d - Math.sign(v) * 5, cy + 18, v > 0 ? token('accent') : token('warn'), 2)
  }
  txt(g, `l = ${fix(el, 2)}λ`, 10, 20)
}
const drawPol = (b: number, d: number) => (g: G, w: number, h: number, t: number) => {
  const R = Math.min(w, h) * 0.4, cx = w / 2, cy = h / 2, ph = (d * Math.PI) / 180
  seg(g, cx - R * 1.1, cy, cx + R * 1.1, cy, token('grid')); seg(g, cx, cy - R * 1.1, cx, cy + R * 1.1, token('grid'))
  txt(g, 'Ex', cx + R * 1.1 + 4, cy + 5); txt(g, 'Ey', cx + 6, cy - R * 1.08)
  g.strokeStyle = token('mute'); g.lineWidth = 1.2; g.beginPath()
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; g.lineTo(cx + R * Math.cos(a), cy - R * b * Math.cos(a + ph)) }
  g.stroke()
  const a = TAU * t * 0.3, x = R * Math.cos(a), y = R * b * Math.cos(a + ph)
  seg(g, cx, cy, cx + x, cy, token('accent2'), 1.5); seg(g, cx, cy, cx, cy - y, token('warn'), 1.5)
  seg(g, cx, cy, cx + x, cy - y, token('accent'), 3)
  g.fillStyle = token('accent'); g.beginPath(); g.arc(cx + x, cy - y, 5, 0, TAU); g.fill()
}
/** Relación axial a partir de las amplitudes (1, b) y el desfase δ. */
export function axialRatio(b: number, dDeg: number) {
  const s = 1 + b * b, q = Math.sqrt(Math.max(0, 1 + b ** 4 + 2 * b * b * Math.cos((2 * dDeg * Math.PI) / 180)))
  const min = s - q
  return min < 1e-9 ? Infinity : Math.sqrt((s + q) / min)
}

export default function Theory() {
  const r = useAntenna(), theme = useStore((s) => s.theme)
  const [el, setEl] = useState(1.5), [b, setB] = useState(1), [d, setD] = useState(90)
  const cur = useCallback(drawCurrent(el), [el]), pol = useCallback(drawPol(b, d), [b, d])
  const ar = axialRatio(b, d)
  const near = useMemo(() => {
    const x = Array.from({ length: 121 }, (_, i) => 10 ** (-2 + i / 40))
    const T: [string, number, string, any][] = [['Radiación, 1/r', 0, 'accent', 'solid'], ['Inducción, 1/r²', 1, 'accent2', 'dash'], ['Cuasiestático, 1/r³', 2, 'warn', 'dot']]
    return {
      data: T.map(([name, p, c, dash]) => ({ type: 'scatter', mode: 'lines', name, x, y: x.map((q) => 1 / (TAU * q) ** (p + 1)), line: { color: token(c), width: 2.2, dash }, hovertemplate: `${name}<br>r = %{x:.3f}λ<extra></extra>` })),
      layout: { showlegend: true, margin: { l: 62, r: 18, t: 44, b: 48 }, xaxis: { type: 'log', title: { text: 'Distancia r/λ' } }, yaxis: { type: 'log', title: { text: 'Amplitud relativa' }, exponentformat: 'power', dtick: 2 },
        shapes: [{ type: 'line', x0: 1 / TAU, x1: 1 / TAU, yref: 'paper', y0: 0, y1: 1, line: { color: token('ink'), width: 1, dash: 'dot' } }],
        annotations: [{ x: Math.log10(1 / TAU), yref: 'paper', y: 0.96, xanchor: 'left', text: ' r = λ/2π', showarrow: false }] },
    }
  }, [theme])
  return (
    <div className="page">
      <Head title="Fundamentos electromagnéticos">De la corriente en un conductor a la onda que viaja. Las animaciones evalúan las soluciones analíticas en cada cuadro.</Head>
      <Panel title="Generación de ondas y radiación" className="wideart">
        <div className="art"><Anim draw={drawRadiation} ratio={0.62} alt="Líneas de campo eléctrico que se desprenden de un dipolo elemental" />
          <div><p>Una corriente constante crea un campo magnético estacionario que no transporta energía hacia el infinito. Para radiar, la carga debe acelerarse. En una antena, la corriente alterna hace que las cargas oscilen y el campo cercano no alcance a seguirlas: parte de las líneas se cierra sobre sí misma y se aleja a la velocidad de la luz.</p>
            <Tex block>{'\\nabla\\times\\mathbf{E}=-\\mu\\frac{\\partial\\mathbf{H}}{\\partial t},\\qquad \\nabla\\times\\mathbf{H}=\\mathbf{J}+\\varepsilon\\frac{\\partial\\mathbf{E}}{\\partial t}'}</Tex>
            <p>El campo eléctrico (E) variable genera campo magnético (H), y este genera campo eléctrico. Ese ciclo mantiene la onda lejos de la densidad de corriente (J) que la originó. μ y ε son la permeabilidad y la permitividad del medio.</p>
            <p className="mute">Figura: líneas de campo eléctrico de un dipolo elemental vertical, en un corte que contiene su eje. Nada se desprende hacia arriba ni hacia abajo: son los nulos axiales.</p></div></div>
      </Panel>
      <div className="g2">
        <Panel title="Campo eléctrico y campo magnético"><Anim draw={drawTEM} ratio={0.52} alt="Onda plana con campos eléctrico y magnético perpendiculares" />
          <p>Lejos de la antena, los dos campos oscilan en fase, son perpendiculares entre sí y a la dirección de propagación (k). Su cociente es la impedancia intrínseca del vacío (η₀), y el vector de Poynting (S) indica hacia dónde va la potencia.</p>
          <Tex block>{'\\frac{E_\\theta}{H_\\phi}=\\eta_0=\\sqrt{\\frac{\\mu_0}{\\varepsilon_0}}\\approx 376.73\\ \\Omega,\\qquad \\mathbf{S}=\\mathbf{E}\\times\\mathbf{H}'}</Tex></Panel>
        <Panel title="Polarización"><Anim draw={pol} ratio={0.52} alt="Trayectoria del extremo del vector de campo eléctrico" />
          <Range label="Relación de amplitudes Ey/Ex" value={b} min={0} max={1} step={0.05} out={fix(b, 2)} onChange={setB} />
          <Range label="Desfase entre componentes" value={d} min={-180} max={180} step={5} out={`${d}°`} onChange={setD} />
          <p><b>{ar > 1e3 ? 'Lineal' : ar < 1.01 ? 'Circular' : 'Elíptica'}</b>, relación axial {ar > 1e3 ? 'infinita' : `${fix(20 * Math.log10(ar))} dB`}. Es la figura que traza el campo eléctrico en un punto fijo. Un dipolo produce polarización lineal, paralela a su eje. Si la antena receptora se gira 90°, en teoría no capta nada.</p></Panel>
      </div>
      <Panel title="Distribución de corriente en la antena">
        <div className="art"><Anim draw={cur} ratio={0.5} alt={`Onda estacionaria de corriente en un dipolo de ${fix(el, 2)} longitudes de onda`} />
          <div><Range label="Longitud eléctrica l/λ" value={el} min={0.1} max={2.5} step={0.05} out={`${fix(el, 2)}λ`} onChange={setEl} />
            <Tex block>{"I(z')=I_0\\,\\sin\\!\\left[k\\left(\\tfrac{l}{2}-|z'|\\right)\\right]"}</Tex>
            <p>La corriente se refleja en los extremos abiertos y forma una onda estacionaria. Siempre es nula en las puntas. I₀ es la amplitud en el máximo, k el número de onda y z′ la posición sobre el conductor.</p>
            <p>{el <= 1 ? 'Con esta longitud, toda la corriente circula en el mismo sentido: el patrón tiene un solo lóbulo.' : 'Al superar una longitud de onda hay tramos con corriente opuesta. Sus campos se cancelan en ciertos ángulos y aparecen nulos y lóbulos secundarios.'}</p></div></div>
      </Panel>
      <Panel title="Campo cercano y campo lejano">
        <div className="g2"><Plot {...near} name="regiones-campo" height={330} alt="Términos del campo de un dipolo elemental frente a la distancia" />
          <div><p>El campo de un dipolo elemental tiene tres términos. Cerca dominan los reactivos, que almacenan energía y la devuelven. A partir de r = λ/2π gana el término 1/r, el único que lleva potencia al infinito.</p>
            <table><thead><tr><th>Región</th><th>Criterio usual</th></tr></thead><tbody>
              <tr><td>Reactiva cercana</td><td><Tex>{'r < 0.62\\sqrt{D_m^3/\\lambda}'}</Tex></td></tr>
              <tr><td>Radiante cercana (Fresnel)</td><td><Tex>{'0.62\\sqrt{D_m^3/\\lambda} \\le r < 2D_m^2/\\lambda'}</Tex></td></tr>
              <tr><td>Lejana (Fraunhofer)</td><td><Tex>{'r \\ge 2D_m^2/\\lambda'}</Tex></td></tr></tbody></table>
            <p>D<sub>m</sub> es la dimensión máxima de la antena. Para antenas pequeñas frente a λ, se exige además r ≥ 5D<sub>m</sub> y r ≥ 1.6λ. Con la antena activa del simulador, el campo lejano comienza en {fM(r.rFar)}.</p></div></div>
      </Panel>
      <Panel title="Del campo al patrón de radiación">
        <div className="g2"><div><Tex block>{'E_\\theta \\simeq j\\,\\eta_0\\,\\frac{I_0\\,e^{-jkr}}{2\\pi r}\\left[\\frac{\\cos\\!\\left(\\frac{kl}{2}\\cos\\theta\\right)-\\cos\\!\\left(\\frac{kl}{2}\\right)}{\\sin\\theta}\\right]'}</Tex>
          <p>Resulta de sumar la contribución de cada elemento de corriente, con el retardo de fase de su posición. El corchete es f(θ), la función que dibuja el simulador. No depende de φ: el patrón es un sólido de revolución.</p></div>
          <div><Tex block>{'U(\\theta)=r^2 S = \\frac{\\eta_0 |I_0|^2}{8\\pi^2}\\,f^2(\\theta),\\qquad P_{rad}=\\int_0^{2\\pi}\\!\\!\\int_0^{\\pi} U\\,\\sin\\theta\\,d\\theta\\,d\\phi'}</Tex>
            <p>La intensidad de radiación (U) es potencia por ángulo sólido y no cambia con la distancia. Integrada sobre la esfera da la potencia radiada (P<sub>rad</sub>). En el monopolo, la integral en θ termina en π/2.</p></div></div>
      </Panel>
    </div>
  )
}
