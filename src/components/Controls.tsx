import { useState } from 'react'
import { ELEC_MAX, ELEC_MIN } from '../physics/antenna'
import { fix, fHz, fM } from '../format'
import { elecOf, FREQ_MAX, FREQ_MIN, resetParams, set, setElec, setFreq, setParams, setType, setView, useStore } from '../state/store'
import { Check, Info, Num, Range, Seg, Tex } from './ui'

export const BANDS: [number, string][] = [[433e6, '433 MHz'], [915e6, '915 MHz'], [2.4e9, '2.4 GHz'], [5.8e9, '5.8 GHz']]
const REF = {
  dipole: [[0.1, 'λ/10'], [0.5, 'λ/2'], [1, 'λ'], [1.25, '5λ/4'], [1.5, '3λ/2'], [2, '2λ']],
  monopole: [[0.05, 'λ/20'], [0.25, 'λ/4'], [0.5, 'λ/2'], [0.625, '5λ/8'], [0.75, '3λ/4'], [1, 'λ']],
} as Record<string, [number, string][]>
type FU = 'MHz' | 'GHz'
const near = (a: number, b: number) => Math.abs(a / b - 1) < 1e-6

export function AntennaControls({ compact }: { compact?: boolean }) {
  const p = useStore((s) => s.params), lock = useStore((s) => s.lock), notice = useStore((s) => s.notice)
  const [err, setErr] = useState('')
  const [fu, setFu] = useState<FU>(p.freq >= 1e9 ? 'GHz' : 'MHz')
  const e = elecOf(p), m = fu === 'GHz' ? 1e9 : 1e6
  const mono = p.type === 'monopole'
  return (
    <div className={compact ? 'ctl compact' : 'ctl'}>
      <Seg label="Tipo de antena" value={p.type} options={[['dipole', 'Dipolo'], ['monopole', 'Monopolo']]} onChange={setType} />
      <fieldset>
        <legend>Frecuencia</legend>
        <div className="chips">{BANDS.map(([f, t]) => <button type="button" key={f} aria-pressed={near(p.freq, f)} onClick={() => setErr(setFreq(f) ?? '')}>{t}</button>)}</div>
        <div className="row">
          <Num label="Frecuencia de operación (f)" value={p.freq / m} unit={fu} min={FREQ_MIN / m} max={FREQ_MAX / m} digits={7} onChange={(v) => setFreq(v * m)}
            info="Número de oscilaciones por segundo de la corriente que alimenta la antena. Fija la longitud de onda: λ = c/f." />
          <Seg label="Unidad de frecuencia" value={fu} options={[['MHz', 'MHz'], ['GHz', 'GHz']]} onChange={setFu} />
        </div>
        {!compact && <div className="field"><div className="lab"><span>Al cambiar f, conservar</span></div>
          <Seg label="Magnitud que se conserva" value={lock} options={[['physical', 'Longitud física'], ['electrical', 'Longitud eléctrica']]} onChange={(v) => set({ lock: v })} /></div>}
        {err && <p className="err">{err}</p>}
      </fieldset>
      <fieldset>
        <legend>Dimensiones</legend>
        <div className="chips">{REF[p.type].map(([v, t]) => <button type="button" key={v} aria-pressed={near(e, v)} onClick={() => { setErr(''); setElec(v) }}>{t}</button>)}</div>
        <div className="row two">
          <Num label={mono ? 'Longitud eléctrica (h/λ)' : 'Longitud eléctrica (l/λ)'} value={e} unit="λ" min={ELEC_MIN} max={ELEC_MAX} onChange={setElec}
            info="Longitud de la antena medida en longitudes de onda. Es la variable que determina la forma del patrón." />
          <Num label={mono ? 'Altura física (h)' : 'Longitud física (l)'} value={p.length * 1000} unit="mm" min={1e-4} max={3e6} onChange={(v) => setParams({ length: v / 1000 })}
            info={mono ? 'Altura del conductor sobre el plano de tierra.' : 'Longitud total del dipolo, incluidos ambos brazos.'} />
        </div>
      </fieldset>
      <fieldset>
        <legend>Potencia y eficiencia</legend>
        <div className="row two">
          <Num label="Potencia aceptada (P_ac)" value={p.pAcc} unit="W" min={1e-9} max={1e6} onChange={(v) => setParams({ pAcc: v })}
            info="Potencia que entra a la antena por sus terminales, ya descontada la que se refleja por desadaptación." />
          <Num label="Eficiencia de radiación (η_r)" value={p.eff * 100} unit="%" min={0.1} max={100} onChange={(v) => setParams({ eff: v / 100 })}
            info="Fracción de la potencia aceptada que se radia. El resto se disipa en el conductor y los dieléctricos. No incluye la desadaptación." />
        </div>
        {!compact && <input type="range" aria-label="Eficiencia de radiación" min={1} max={100} value={p.eff * 100} onChange={(x) => setParams({ eff: +x.target.value / 100 })} />}
      </fieldset>
      {notice && <p className="note" role="status">{notice}</p>}
      {compact && <p className="mute">{fHz(p.freq)}, {fM(p.length)}, {fix(e, 4)}λ</p>}
    </div>
  )
}

export function ViewControls() {
  const v = useStore((s) => s.view)
  return (
    <div className="ctl">
      <div className="field"><div className="lab"><span>Radio de la superficie</span><Info label="Radio de la superficie">
        <Tex>{'|E|'}</Tex> y <Tex>U</Tex> son escalas lineales. La escala en dB realza los lóbulos secundarios. El color siempre indica dB.</Info></div>
        <Seg label="Escala del radio" value={v.scale} options={[['field', 'Campo |E|'], ['power', 'Potencia U'], ['db', 'dB']]} onChange={(scale) => setView({ scale })} /></div>
      <Range label="Rango dinámico" value={v.range} min={10} max={60} step={10} out={`${v.range} dB`} onChange={(range) => setView({ range })} />
      <Range label="Opacidad" value={v.opacity} min={0.2} max={1} step={0.05} out={`${Math.round(v.opacity * 100)} %`} onChange={(opacity) => setView({ opacity })} />
      <div className="field"><div className="lab"><span>Mapa de color</span></div>
        <Seg label="Mapa de color" value={v.cmap} options={[['turbo', 'Turbo'], ['viridis', 'Viridis']]} onChange={(cmap) => setView({ cmap })} /></div>
      <div className="checks">
        <Check label="Superficie" checked={v.surface} onChange={(surface) => setView({ surface })} />
        <Check label="Malla" checked={v.mesh} onChange={(mesh) => setView({ mesh })} />
        <Check label="Antena" checked={v.antenna} onChange={(antenna) => setView({ antenna })} />
        <Check label="Corriente |I(z)|" checked={v.current} onChange={(current) => setView({ current })} />
        <Check label="Ejes X, Y, Z" checked={v.axes} onChange={(axes) => setView({ axes })} />
        <Check label="Cuadrícula" checked={v.grid} onChange={(grid) => setView({ grid })} />
        <Check label="Límites de −3 dB" checked={v.hp} onChange={(hp) => setView({ hp })} />
        <Check label="Corte de 90°" checked={v.cut} onChange={(cut) => setView({ cut })} />
      </div>
      <button type="button" onClick={resetParams}>Restablecer parámetros</button>
    </div>
  )
}
