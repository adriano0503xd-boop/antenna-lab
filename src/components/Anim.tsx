import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'

/** Lienzo animado: se detiene fuera de pantalla y respeta la preferencia de movimiento reducido. */
export function Anim({ draw, ratio = 0.5, alt }: { draw: (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void; ratio?: number; alt: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useStore((s) => s.theme)
  const [play, setPlay] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const fn = useRef(draw)
  fn.current = draw
  const clock = useRef(0)
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!
    let raf = 0, last = 0, vis = false
    const paint = () => {
      const w = c.clientWidth, h = Math.round(w * ratio), d = Math.min(devicePixelRatio, 2)
      if (!w) return
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.height = `${h}px` }
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      fn.current(g, w, h, clock.current)
    }
    const step = (ts: number) => {
      raf = requestAnimationFrame(step)
      if (!vis || ts - last < 30) return
      clock.current += Math.min(0.1, (ts - last) / 1000)
      last = ts
      paint()
    }
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) paint() })
    io.observe(c)
    const ro = new ResizeObserver(paint)
    ro.observe(c.parentElement!)
    if (play) raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect() }
  }, [play, ratio, theme])
  useEffect(() => { if (!play) { const c = ref.current!, g = c.getContext('2d')!; g.clearRect(0, 0, c.clientWidth, c.clientHeight); fn.current(g, c.clientWidth, c.clientHeight, clock.current) } }, [draw])
  return (
    <div className="anim"><canvas ref={ref} role="img" aria-label={alt} />
      <button type="button" className="mini" onClick={() => setPlay(!play)}>{play ? 'Pausar' : 'Reproducir'}</button></div>
  )
}
