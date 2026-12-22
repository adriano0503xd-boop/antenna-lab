/** Descarga de archivos. Donde el navegador no la permite, se muestra el contenido para copiarlo. */
type Downloads = { save(f: { filename: string; data: Blob }): Promise<unknown> }
type Host = { use?: (n: string) => Promise<unknown> }
const host = (window as unknown as { claude?: Host }).claude
let cap: Promise<Downloads | null> | null = null
if (host?.use) cap = Promise.race([
  host.use('downloads').catch(() => null) as Promise<Downloads | null>,
  new Promise<null>((r) => setTimeout(() => r(null), 8000)),
])

export interface Fallback { filename: string; url?: string; text?: string }
let show: (f: Fallback) => void = () => {}
export const onFallback = (f: typeof show) => { show = f }

export async function saveBlob(filename: string, blob: Blob) {
  if (cap) {
    const d = await cap
    if (d) {
      try { await d.save({ filename, data: blob }); return } catch (e) {
        if (/declin|cancel|denied|abort/i.test(String((e as { code?: string })?.code ?? e))) return
      }
    }
    if (blob.type.startsWith('image/')) {
      const url = await new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(blob) })
      show({ filename, url })
    } else show({ filename, text: await blob.text() })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export const saveText = (n: string, t: string, type: string) => saveBlob(n, new Blob([t], { type }))
/** CSV con BOM para que Excel reconozca la codificación. */
export const saveCsv = (n: string, rows: (string | number)[][]) =>
  saveText(n, '\ufeff' + rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\r\n'), 'text/csv')
export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
export async function svgToCanvas(svg: SVGSVGElement, scale = 2): Promise<HTMLCanvasElement> {
  const c = svg.cloneNode(true) as SVGSVGElement
  const src = [svg, ...svg.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')]
  src.forEach((e, i) => {
    const s = getComputedStyle(e)
    for (const p of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-size', 'font-weight', 'text-anchor'])
      (dst[i] as SVGElement).style.setProperty(p, s.getPropertyValue(p))
    ;(dst[i] as SVGElement).style.fontFamily = 'Arial, sans-serif'
  })
  const vb = svg.viewBox.baseVal
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  c.setAttribute('width', String(vb.width)); c.setAttribute('height', String(vb.height))
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c))
  await img.decode()
  const k = document.createElement('canvas')
  k.width = vb.width * scale; k.height = vb.height * scale
  const g = k.getContext('2d')!
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--panel')
  g.fillRect(0, 0, k.width, k.height)
  g.drawImage(img, 0, 0, k.width, k.height)
  return k
}
