import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { MODULES } from './config'
import { useModule } from './nav'
import { elecOf, set, useStore } from './state/store'
import { fHz, fix } from './format'
import { onFallback, type Fallback } from './save'
import { Modal } from './components/ui'
import Home from './pages/Home'

const P = {
  inicio: Home,
  fundamentos: lazy(() => import('./pages/Theory')),
  geometria: lazy(() => import('./pages/Geometry')),
  simulador: lazy(() => import('./pages/Simulator')),
  diagramas: lazy(() => import('./pages/Diagrams')),
  parametros: lazy(() => import('./pages/Parameters')),
  frecuencia: lazy(() => import('./pages/Frequency')),
  impedancias: lazy(() => import('./pages/Impedance')),
  comparador: lazy(() => import('./pages/Compare')),
  laboratorio: lazy(() => import('./pages/Lab')),
  aplicaciones: lazy(() => import('./pages/Applications')),
  metodologia: lazy(() => import('./pages/Methodology')),
}

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }

  static getDerivedStateFromError() {
    return { bad: true }
  }

  render() {
    return this.state.bad ? (
      <div className="page">
        <p className="err">
          Este módulo no pudo abrirse. Revise la conexión y recargue la página.
        </p>
        <p>
          <button type="button" onClick={() => location.reload()}>
            Recargar
          </button>
        </p>
      </div>
    ) : this.props.children
  }
}

export default function App() {
  const id = useModule(),
    theme = useStore((s) => s.theme),
    p = useStore((s) => s.params)

  const [open, setOpen] = useState(false),
    [fb, setFb] = useState<Fallback | null>(null),
    [copied, setCopied] = useState(false)

  const main = useRef<HTMLElement>(null),
    first = useRef(true)

  document.documentElement.dataset.theme = theme

  useEffect(() => onFallback((f) => {
    setCopied(false)
    setFb(f)
  }), [])

  useEffect(() => {
    setOpen(false)

    if (first.current) {
      first.current = false
      return
    }

    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [id])

  const Page = P[id]
  const groups = [...new Set(MODULES.map((m) => m.group))]

  return (
    <div className="app">

      <header className="top">

        <button
          type="button"
          className="burger"
          aria-expanded={open}
          aria-controls="nav"
          onClick={() => setOpen(!open)}
        >
          Menú
        </button>

        <a href="#inicio" className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 16C6 4 2 11 2 16s4 12 14 0c10-12 14-5 14 0s-4 12-14 0" />
            <path d="M16 3v11M16 18v11" />
          </svg>
          Antenna Lab
        </a>

        <a href="#simulador" className="status">
          {p.type === 'dipole' ? 'Dipolo' : 'Monopolo'}{' '}
          {fix(elecOf(p), 3)}λ, {fHz(p.freq)}
        </a>

        <button
          type="button"
          onClick={() => set({
            theme: theme === 'dark' ? 'light' : 'dark'
          })}
        >
          {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>

        {/* Logo de la Universidad Nacional de Piura */}
        <img
          src={`${import.meta.env.BASE_URL}logo-unp.png`}
          alt="Universidad Nacional de Piura"
          title="Universidad Nacional de Piura"
          style={{
            width: '40px',
            height: '40px',
            objectFit: 'contain',
            flexShrink: 0
          }}
        />

      </header>

      <nav
        id="nav"
        className={open ? 'side open' : 'side'}
        aria-label="Módulos"
      >
        {groups.map((g) => (
          <div key={g}>
            <h2>{g}</h2>
            <ul>
              {MODULES.filter((m) => m.group === g).map((m) => (
                <li key={m.id}>
                  <a
                    href={`#${m.id}`}
                    aria-current={m.id === id ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {m.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {open && (
        <div
          className="shade"
          onClick={() => setOpen(false)}
        />
      )}

      <main ref={main} tabIndex={-1}>
        <Guard key={id}>
          <Suspense fallback={
            <p className="wait">Cargando módulo…</p>
          }>
            <Page />
          </Suspense>
        </Guard>
      </main>

      {fb && (
        <Modal
          title={fb.filename}
          onClose={() => setFb(null)}
        >
          {fb.url ? (
            <>
              <p>
                La descarga directa no está disponible aquí.
                Mantenga presionada la imagen, o use el clic
                derecho, para guardarla.
              </p>

              <img src={fb.url} alt={fb.filename} />
            </>
          ) : (
            <>
              <p>
                La descarga directa no está disponible aquí.
                Copie el contenido y guárdelo como {fb.filename}.
              </p>

              <button
                type="button"
                className="pri"
                onClick={() =>
                  navigator.clipboard.writeText(fb.text!)
                    .then(
                      () => setCopied(true),
                      () => setCopied(false)
                    )
                }
              >
                {copied ? 'Copiado' : 'Copiar contenido'}
              </button>

              <textarea
                readOnly
                rows={10}
                value={fb.text!.slice(0, 4000)}
                aria-label="Contenido"
              />
            </>
          )}
        </Modal>
      )}

    </div>
  )
}
