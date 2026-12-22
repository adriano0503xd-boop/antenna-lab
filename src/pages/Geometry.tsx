import { useState } from 'react'
import { AntennaControls } from '../components/Controls'
import { Head, Num, Panel, Tex } from '../components/ui'
import { currentAt } from '../physics/antenna'
import { fHz, fix, fM } from '../format'
import { go } from '../nav'
import { setParams, useAntenna } from '../state/store'

export default function Geometry() {
  const r = useAntenna(), p = r.params, mono = p.type === 'monopole'
  const [k, setK] = useState(0.95), [dia, setDia] = useState(2)
  const ideal = mono ? r.lambda / 4 : r.lambda / 2, prac = ideal * k
  const full = mono ? 2 * p.length : p.length, ratio = full / (dia / 1000)
  return (
    <div className="page">
      <Head title="Diseño y geometría">Calcule las dimensiones para una frecuencia, revise el plano acotado y envíe la longitud al simulador.</Head>
      <div className="split">
        <div className="stack"><Panel title="Antena"><AntennaControls /></Panel></div>
        <div className="stack">
          <Panel title={`Plano acotado: ${mono ? 'monopolo vertical' : 'dipolo lineal'} para ${fHz(p.freq)}`}>
            <Drawing mono={mono} len={fM(p.length)} arm={fM(p.length / 2)} dia={dia} elec={fix(r.elec, 3)} cur={(s) => currentAt(r, s * (mono ? p.length : p.length / 2))} />
            <p className="mute">El dibujo se ajusta al recuadro; las cotas corresponden a los valores calculados. La curva es la amplitud de corriente |I(z)|.</p>
          </Panel>
          <Panel title="Longitud de diseño">
            <div className="g2"><div>
              <Tex block>{mono ? 'h=\\frac{\\lambda}{4}=\\frac{c}{4f}' : 'l=\\frac{\\lambda}{2}=\\frac{c}{2f}'}</Tex>
              <p className="big">{fM(ideal, 5)}</p><p>Longitud teórica {mono ? 'del monopolo de cuarto de onda' : 'del dipolo de media onda'}, con conductor infinitamente delgado.</p></div>
              <div className="ctl"><Num label="Factor de acortamiento (K)" value={k} min={0.8} max={1} onChange={setK} info="Corrige la longitud para anular la reactancia. Depende del grosor del conductor y del entorno; suele estar entre 0.94 y 0.98 y se ajusta midiendo." />
                <Num label="Diámetro del conductor (d)" value={dia} unit="mm" min={0.01} max={200} onChange={setDia} />
                <p>Longitud práctica inicial: <b>{fM(prac, 4)}</b>{!mono && <>, con brazos de <b>{fM(prac / 2, 4)}</b></>}</p></div></div>
            <div className="btns"><button type="button" onClick={() => setParams({ length: ideal })}>Usar longitud teórica</button><button type="button" onClick={() => setParams({ length: prac })}>Usar longitud práctica</button><button type="button" className="pri" onClick={() => go('simulador')}>Ver en el simulador</button></div>
          </Panel>
          <Panel title="Condición de conductor delgado">
            <p>Relación entre la longitud {mono ? 'del dipolo equivalente ' : ''}y el diámetro: <b>{fix(ratio, 1)}</b>. {ratio >= 100 ? 'La hipótesis de corriente sinusoidal es adecuada para el patrón.' : ratio >= 20 ? 'La hipótesis es aceptable para el patrón, pero la impedancia de entrada se aparta del modelo.' : 'El conductor es demasiado grueso: los resultados del modelo dejan de ser confiables.'}</p>
          </Panel>
        </div>
      </div>
    </div>
  )
}
function Drawing({ mono, len, arm, dia, elec, cur }: { mono: boolean; len: string; arm: string; dia: number; elec: string; cur: (s: number) => number }) {
  const top = 40, bot = 380, cy = 210, y0 = mono ? 340 : cy, H = mono ? 300 : 170
  const pts = Array.from({ length: 161 }, (_, i) => { const s = mono ? i / 160 : i / 80 - 1; return `${250 + 95 * Math.abs(cur(s))},${y0 - H * s}` }).join(' ')
  const dim = (x: number, a: number, b: number, t: string) => (
    <g className="dim"><line x1={x} x2={x} y1={a} y2={b} markerStart="url(#ar)" markerEnd="url(#ar)" /><line x1={x - 8} x2={236} y1={a} y2={a} className="ext" /><line x1={x - 8} x2={236} y1={b} y2={b} className="ext" />
      <text x={x - 10} y={(a + b) / 2 + 5} textAnchor="end">{t}</text></g>)
  return (
    <svg viewBox="0 0 520 420" className="draw" role="img" aria-label={`Plano acotado, longitud ${len}`}>
      <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 1 10 5 0 9z" className="arh" /></marker></defs>
      <polyline points={pts} className="cur" /><text x={352} y={mono ? 190 : cy - 60} className="curt">|I(z)|</text>
      {mono ? <>
        <rect x={246} y={top} width={8} height={y0 - top - 8} className="metal" />
        <line x1={60} x2={460} y1={y0} y2={y0} className="gnd" />
        {Array.from({ length: 20 }, (_, i) => <line key={i} x1={70 + i * 20} x2={60 + i * 20} y1={y0} y2={y0 + 12} className="hat" />)}
        <circle cx={250} cy={y0 - 4} r={6} className="feed" /><text x={268} y={y0 - 10}>Alimentación</text>
        <text x={260} y={y0 + 36} textAnchor="middle">Plano conductor perfecto e infinito</text>
        {dim(170, top, y0, `h = ${len}`)}
      </> : <>
        <rect x={246} y={top} width={8} height={cy - top - 7} className="metal" /><rect x={246} y={cy + 7} width={8} height={bot - cy - 7} className="metal" />
        <circle cx={250} cy={cy} r={6} className="feed" /><text x={368} y={cy + 5}>Alimentación</text><line x1={258} x2={362} y1={cy} y2={cy} className="ext" />
        {dim(200, top, cy, `l/2 = ${arm}`)}{dim(70, top, bot, '')}<text x={12} y={30}>l = {len} ({elec}λ)</text>
      </>}
      {mono && <text x={12} y={30}>h/λ = {elec}</text>}
      <text x={268} y={top + 4}>⌀ {dia} mm</text>
    </svg>
  )
}
