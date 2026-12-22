import { useMemo, useSyncExternalStore } from 'react'
import { analyze, C0, ELEC_MAX, ELEC_MIN, type AntennaParams, type AntennaType } from '../physics/antenna'
import { fix } from '../format'

export type Scale = 'field' | 'power' | 'db'
export interface ViewCfg {
  scale: Scale; range: number; cmap: 'turbo' | 'viridis'
  surface: boolean; mesh: boolean; grid: boolean; axes: boolean; antenna: boolean
  current: boolean; hp: boolean; cut: boolean; spin: boolean; opacity: number
}
export interface ImpCfg { z0: number; r: number; x: number; pInc: number; source: string }
export interface SweepCfg { f1: number; f2: number; n: number }
export interface Saved { name: string; params: AntennaParams }
export interface State {
  params: AntennaParams; lock: 'physical' | 'electrical'; view: ViewCfg; imp: ImpCfg; sweep: SweepCfg
  theme: 'dark' | 'light'; saved: Saved[]; answers: Record<string, string>; notice: string
}

export const FREQ_MIN = 1e6
export const FREQ_MAX = 100e9
const DEF_PARAMS: AntennaParams = { type: 'dipole', freq: 2.4e9, length: C0 / 2.4e9 / 2, pAcc: 1, eff: 0.95 }
const DEF_VIEW: ViewCfg = {
  scale: 'field', range: 20, cmap: 'turbo', surface: true, mesh: true, grid: true, axes: true, antenna: true,
  current: false, hp: false, cut: false, spin: false, opacity: 0.9,
}
const DEF_IMP: ImpCfg = { z0: 50, r: 73, x: 42.5, pInc: 1, source: 'Valor teórico de un dipolo λ/2 muy delgado' }
const DEF_SWEEP: SweepCfg = { f1: 1e9, f2: 7.2e9, n: 81 }
const KEY = 'antenna-lab-v1'

const initial = (): State => ({
  params: DEF_PARAMS, lock: 'physical', view: DEF_VIEW, imp: DEF_IMP, sweep: DEF_SWEEP,
  theme: 'dark', saved: [], answers: {}, notice: '',
})
type Hot = { data?: unknown; snapshot?: (f: () => unknown) => void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot

function validParams(p: unknown): p is AntennaParams {
  const q = p as AntennaParams
  if (!q || (q.type !== 'dipole' && q.type !== 'monopole')) return false
  if (![q.freq, q.length, q.pAcc, q.eff].every(Number.isFinite)) return false
  const e = (q.length * q.freq) / C0
  return q.freq >= FREQ_MIN && q.freq <= FREQ_MAX && e >= ELEC_MIN && e <= ELEC_MAX && q.pAcc > 0 && q.eff > 0 && q.eff <= 1
}
function load(): State {
  const s = initial()
  try {
    const raw = (hot?.data ?? JSON.parse(localStorage.getItem(KEY) ?? 'null')) as Partial<State> | null
    if (raw) {
      if (validParams(raw.params)) s.params = raw.params
      if (raw.lock === 'electrical') s.lock = 'electrical'
      if (raw.theme === 'light') s.theme = 'light'
      s.view = { ...s.view, ...raw.view }
      s.imp = { ...s.imp, ...raw.imp }
      s.sweep = { ...s.sweep, ...raw.sweep }
      s.saved = (raw.saved ?? []).filter((x) => validParams(x.params))
      s.answers = raw.answers ?? {}
    }
  } catch { /* almacenamiento no disponible: se usan los valores iniciales */ }
  return s
}

let state = load()
const subs = new Set<() => void>()
const persist = () => ({ ...state, notice: '' })
hot?.snapshot?.(persist)
export function set(p: Partial<State>) {
  state = { ...state, ...p }
  subs.forEach((f) => f())
  try { localStorage.setItem(KEY, JSON.stringify(persist())) } catch { /* sin almacenamiento */ }
}
export const get = () => state
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = <T,>(sel: (s: State) => T): T => useSyncExternalStore(sub, () => sel(state))
export function useAntenna() {
  const p = useStore((s) => s.params)
  return useMemo(() => analyze(p), [p])
}

export const elecOf = (p: AntennaParams) => (p.length * p.freq) / C0
/** Aplica parámetros solo si son físicamente válidos; devuelve un mensaje si no lo son. */
export function setParams(p: Partial<AntennaParams>, notice = ''): string | null {
  const n = { ...state.params, ...p }
  const e = elecOf(n)
  if (e < ELEC_MIN || e > ELEC_MAX)
    return `La longitud eléctrica sería ${fix(e, 3)}λ. El modelo admite de ${ELEC_MIN}λ a ${ELEC_MAX}λ.`
  if (!validParams(n)) return 'Valor fuera del rango admitido.'
  set({ params: n, notice })
  return null
}
export function setFreq(f: number): string | null {
  const p = state.params
  return state.lock === 'electrical' ? setParams({ freq: f, length: (p.length * p.freq) / f }) : setParams({ freq: f })
}
export const setElec = (e: number) => setParams({ length: (e * C0) / state.params.freq })
export function setType(type: AntennaType) {
  const p = state.params
  if (p.type === type) return
  const length = type === 'monopole' ? p.length / 2 : p.length * 2
  setParams({ type, length }, type === 'monopole'
    ? 'Se tomó h = l/2: el monopolo equivale por imágenes al dipolo anterior.'
    : 'Se tomó l = 2h: el dipolo equivale por imágenes al monopolo anterior.')
}
export const setView = (v: Partial<ViewCfg>) => set({ view: { ...state.view, ...v } })
export const setImp = (v: Partial<ImpCfg>) => set({ imp: { ...state.imp, ...v } })
export const resetParams = () => set({ params: DEF_PARAMS, lock: 'physical', view: DEF_VIEW, notice: 'Parámetros restablecidos.' })
export const resetImp = () => set({ imp: DEF_IMP })

/** Ángulo de inspección compartido por las gráficas y la vista 3D (grados). */
let probe = 60
const psubs = new Set<() => void>()
export const setProbe = (d: number) => { const v = Math.round(d * 2) / 2; if (v !== probe) { probe = v; psubs.forEach((f) => f()) } }
export const useProbe = () => useSyncExternalStore((f) => { psubs.add(f); return () => { psubs.delete(f) } }, () => probe)
