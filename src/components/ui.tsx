import katex from 'katex'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { parseNum, sig } from '../format'

export function Tex({ children, block }: { children: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(children, { displayMode: !!block, throwOnError: false, strict: false }), [children, block])
  return block
    ? <div className="eq" dangerouslySetInnerHTML={{ __html: html }} />
    : <span dangerouslySetInnerHTML={{ __html: html }} />
}

/** Convierte P_rad en P con subíndice. */
export const rich = (s: string): ReactNode[] =>
  s.split(/([A-Za-zη]_[A-Za-zá]+)/).map((t, i) => (i % 2 ? <span key={i}>{t[0]}<sub>{t.slice(2)}</sub></span> : t))

/** Explicación contextual de una variable. */
export function Info({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const f = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('pointerdown', f); addEventListener('keydown', f)
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f) }
  }, [open])
  return (
    <span className="info" ref={ref}>
      <button type="button" aria-label={`Qué es: ${label}`} aria-expanded={open} onClick={() => setOpen(!open)}>i</button>
      {open && <span className="pop" role="note">{children}</span>}
    </span>
  )
}

interface NumProps {
  label: string; value: number; unit?: string; min?: number; max?: number; info?: ReactNode; digits?: number
  /** Devuelve un mensaje de error o null si el valor se aplicó. */
  onChange: (v: number) => string | null | void
}
/** Campo numérico: aplica al escribir si el valor es válido y conserva el texto del usuario si no lo es. */
export function Num({ label, value, unit, min = -Infinity, max = Infinity, info, digits = 5, onChange }: NumProps) {
  const id = useId()
  const show = (v: number) => String(+v.toPrecision(digits))
  const [text, setText] = useState(show(value))
  const [err, setErr] = useState('')
  const focus = useRef(false)
  useEffect(() => { if (!focus.current) { setText(show(value)); setErr('') } }, [value, digits])
  const apply = (s: string) => {
    setText(s)
    const v = parseNum(s)
    if (Number.isNaN(v)) return setErr('Escriba un número.')
    if (v < min || v > max) return setErr(`Rango: ${sig(min)} a ${sig(max)}${unit ? ' ' + unit : ''}.`)
    setErr(onChange(v) ?? '')
  }
  return (
    <div className="field">
      <div className="lab"><label htmlFor={id}>{rich(label)}</label>{info && <Info label={label}>{info}</Info>}</div>
      <div className={'num' + (err ? ' bad' : '')}>
        <input id={id} inputMode="decimal" value={text} aria-invalid={!!err} aria-describedby={err ? id + 'e' : undefined}
          onFocus={() => { focus.current = true }}
          onBlur={() => { focus.current = false; setText(show(value)); setErr('') }}
          onChange={(e) => apply(e.target.value)} />
        {unit && <span>{unit}</span>}
      </div>
      {err && <p className="err" id={id + 'e'}>{err}</p>}
    </div>
  )
}

export function Seg<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (v: T) => void
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}
    </div>
  )
}
export const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
)
export function Range({ label, value, min, max, step, out, onChange }: {
  label: string; value: number; min: number; max: number; step: number; out: string; onChange: (v: number) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <div className="lab"><label htmlFor={id}>{label}</label><output>{out}</output></div>
      <input id={id} type="range" {...{ min, max, step, value }} onChange={(e) => onChange(+e.target.value)} />
    </div>
  )
}
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="head"><h1>{title}</h1>{children && <p>{children}</p>}</header>
)
export const Panel = ({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={'panel ' + className}>
    {title && <div className="ptitle"><h2>{rich(title)}</h2>{actions && <div className="acts">{actions}</div>}</div>}
    <div className="pbody">{children}</div>
  </section>
)
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="dlg">
        <div className="ptitle"><h2>{title}</h2><button type="button" onClick={() => ref.current?.close()}>Cerrar</button></div>
        <div className="pbody">{children}</div>
      </div>
    </dialog>
  )
}
