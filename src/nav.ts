import { useSyncExternalStore } from 'react'
import { MODULES, type ModuleId } from './config'
const cur = (): ModuleId => MODULES.find((m) => m.id === location.hash.slice(1))?.id ?? 'inicio'
export const useModule = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, cur)
export const go = (id: ModuleId) => { location.hash = id }
