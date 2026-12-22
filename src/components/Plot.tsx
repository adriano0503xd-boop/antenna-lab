import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { saveBlob } from '../save'

const lib = () => import('./plotlyBundle').then((m) => m.default)
let paper: HTMLElement | null = null
/** Ejecuta fn con los colores claros, para figuras que se van a imprimir. */
export async function onPaper<T>(fn: () => Promise<T>): Promise<T> {
  paper = document.createElement('div')
  paper.className = 'paper'
  document.body.appendChild(paper)
  try { return await fn() } finally { paper.remove(); paper = null }
}
export const token = (n: string) => getComputedStyle(paper ?? document.documentElement).getPropertyValue('--' + n).trim()

function themed(layout: any, w: number, h: number) {
  const ink = token('ink'), grid = token('grid'), mute = token('mute')
  const ax = {
    gridcolor: grid, linecolor: mute, zerolinecolor: grid, tickcolor: mute, ticks: 'outside', ticklen: 4,
    showline: true, mirror: true, tickfont: { size: 12 }, titlefont: { size: 13 }, automargin: true,
  }
  const { xaxis, yaxis, polar, ...rest } = layout
  return {
    width: w, height: h, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Barlow, Arial, sans-serif', size: 13, color: ink },
    margin: { l: 58, r: 18, t: 14, b: 48 }, showlegend: false,
    hoverlabel: { bgcolor: token('panel'), bordercolor: token('mute'), font: { family: 'Barlow, Arial', color: ink, size: 13 } },
    legend: { orientation: 'h', y: 1.02, yanchor: 'bottom', x: 0, font: { size: 12 } },
    ...rest,
    ...(polar
      ? { polar: { bgcolor: 'rgba(0,0,0,0)', ...polar,
          radialaxis: { gridcolor: grid, linecolor: mute, tickfont: { size: 11, color: mute }, ...polar.radialaxis },
          angularaxis: { gridcolor: grid, linecolor: mute, tickfont: { size: 12 }, ...polar.angularaxis } } }
      : { xaxis: { ...ax, ...xaxis }, yaxis: { ...ax, ...yaxis } }),
  }
}

export interface PlotProps {
  data: any[]; layout: any; name: string; height?: number; alt: string
  onHover?: (p: any) => void
}
export function Plot({ data, layout, name, height = 320, alt, onHover }: PlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  const theme = useStore((s) => s.theme)
  const [w, setW] = useState(0)
  const [fail, setFail] = useState(false)
  const hov = useRef(onHover)
  hov.current = onHover
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)))
    ro.observe(ref.current!.parentElement!)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (!w) return
    let on = true
    lib().then(async (P) => {
      if (!on || !ref.current) return
      const el = ref.current as any
      const touch = matchMedia('(pointer: coarse)').matches
      await P.react(el, data, themed({ dragmode: touch || layout.polar ? false : 'zoom', ...layout }, w, height),
        { displayModeBar: false, responsive: false, doubleClick: 'reset' })
      if (!el._wired) { el._wired = true; el.on('plotly_hover', (e: any) => hov.current?.(e.points[0])) }
    }).catch(() => on && setFail(true))
    return () => { on = false }
  }, [data, layout, w, height, theme])
  useEffect(() => { const el = ref.current; return () => { lib().then((P) => el && P.purge(el)).catch(() => {}) } }, [])
  return (
    <figure className="plot">
      <div style={{ height }} role="img" aria-label={alt}><div ref={ref} /></div>
      {fail && <p className="err">No se pudo cargar la biblioteca de gráficas. Recargue la página.</p>}
      <button type="button" className="mini" aria-label={`Descargar PNG: ${alt}`} onClick={() => plotPng(data, layout, name)}>PNG</button>
    </figure>
  )
}
export async function plotImage(data: any[], layout: any, w = 1000, h = 700): Promise<string> {
  const P = await lib()
  return P.toImage({ data, layout: { ...themed(layout, w, h), paper_bgcolor: token('panel') } }, { format: 'png', width: w, height: h, scale: 2 })
}
async function plotPng(data: any[], layout: any, name: string) {
  const url = await plotImage(data, layout)
  const bin = atob(url.split(',')[1])
  await saveBlob(`${name}.png`, new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: 'image/png' }))
}
