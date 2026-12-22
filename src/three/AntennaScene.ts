import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { currentAt, normDb, type AntennaResult } from '../physics/antenna'
import type { ViewCfg } from '../state/store'
import { cmap } from './colormap'

export type CamView = 'iso' | 'front' | 'side' | 'top'
export interface Probe { theta: number; phi: number; db: number }
const NP = 96

/** Radio de la superficie para un nivel relativo en dB, según la escala elegida. */
export function radiusOf(db: number, v: Pick<ViewCfg, 'scale' | 'range'>): number {
  if (db === -Infinity) return 0
  if (v.scale === 'db') return Math.max(0, 1 + db / v.range)
  return 10 ** (db / (v.scale === 'field' ? 20 : 10))
}

function label(text: string, color: string, size = 0.17): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 128
  const g = c.getContext('2d')!
  g.font = '600 76px Barlow, Arial, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color
  g.fillText(text, 128, 64)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }))
  s.scale.set(size * 2, size, 1)
  s.renderOrder = 10
  return s
}
const line = (pts: THREE.Vector3[], color: THREE.ColorRepresentation, opacity = 1) =>
  new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }))

/**
 * Escena 3D. La superficie se genera evaluando la ecuación de campo en cada θ de la malla;
 * no hay modelos ni patrones almacenados. Sistema físico: eje Z = eje de la antena.
 * Se dibuja únicamente cuando algo cambia.
 */
export class AntennaScene {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(32, 1, 0.05, 60)
  private ctl: OrbitControls
  private pattern = new THREE.Group()
  private stat = new THREE.Group()
  private probeG = new THREE.Group()
  private surf: THREE.Mesh | null = null
  private raf = 0
  private dirty = true
  private view: CamView = 'iso'
  private ro: ResizeObserver
  private r: AntennaResult | null = null
  private v: ViewCfg | null = null
  private offset = 0
  private probe = 0
  private theme = 'dark'
  onProbe?: (p: Probe | null) => void
  onCamera?: () => void

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.appendChild(this.renderer.domElement)
    this.cam.up.set(0, 0, 1)
    this.scene.add(this.stat, this.pattern, this.probeG, new THREE.AmbientLight(0xffffff, 2.1))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(0.4, 0.5, 1)
    this.cam.add(sun)
    this.scene.add(this.cam)
    this.ctl = new OrbitControls(this.cam, this.renderer.domElement)
    this.ctl.enableDamping = true
    this.ctl.minDistance = 1.2
    this.ctl.maxDistance = 14
    this.ctl.addEventListener('change', () => { this.dirty = true })
    this.ctl.addEventListener('start', () => this.onCamera?.())
    const el = this.renderer.domElement
    el.addEventListener('pointermove', this.pick)
    el.addEventListener('pointerdown', this.pick)
    el.addEventListener('pointerleave', this.leave)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()
    this.setCamera('iso')
    this.loop()
  }

  private leave = () => this.onProbe?.(null)
  private ray = new THREE.Raycaster()
  private lastPick = 0
  private pick = (e: PointerEvent) => {
    if (!this.onProbe || !this.surf || !this.r || !this.v || (e.buttons && e.type === 'pointermove')) return
    if (e.type === 'pointermove' && e.timeStamp - this.lastPick < 40) return
    this.lastPick = e.timeStamp
    const b = this.renderer.domElement.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam)
    const hit = this.ray.intersectObject(this.surf)[0]
    if (!hit) return this.onProbe(null)
    const p = hit.point
    const theta = Math.acos(p.z / p.length())
    this.onProbe({ theta, phi: (Math.atan2(p.y, p.x) + 2 * Math.PI) % (2 * Math.PI), db: normDb(this.r, theta) })
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    if (this.host.offsetParent === null) return
    this.ctl.update()
    if (this.dirty) { this.dirty = false; this.renderer.render(this.scene, this.cam) }
  }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    if (!w || !h) return
    const prev = this.fit()
    this.renderer.setSize(w, h)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    // Conserva el encuadre al cambiar la proporción de la ventana
    const off = this.cam.position.clone().sub(this.ctl.target).multiplyScalar(this.fit() / prev)
    this.cam.position.copy(this.ctl.target).add(off)
    this.dirty = true
  }
  private fit = () => 5.7 / Math.min(1, this.cam.aspect)

  setCamera(view: CamView) {
    this.view = view
    const d = { iso: [1, -1.25, 0.72], front: [0, -1, 0.0001], side: [1, 0, 0.0001], top: [0, -0.0005, 1] }[view]
    const mono = this.r?.params.type === 'monopole'
    this.ctl.target.set(0, 0, mono && view !== 'top' ? 0.35 : 0)
    this.cam.position.set(d[0], d[1], d[2]).normalize().multiplyScalar(this.fit()).add(this.ctl.target)
    this.ctl.update()
    this.dirty = true
  }

  private clear(g: THREE.Group) {
    g.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as (THREE.Material & { map?: THREE.Texture }) | undefined
      mat?.map?.dispose()
      mat?.dispose()
    })
    g.clear()
  }

  /** offsetDb desplaza el nivel (≤ 0) para comparar dos antenas en una escala común. */
  setData(r: AntennaResult, v: ViewCfg, theme: string, offsetDb = 0) {
    const typeChanged = this.r?.params.type !== r.params.type
    this.r = r; this.v = v; this.offset = offsetDb; this.theme = theme
    this.ctl.autoRotate = v.spin
    this.ctl.autoRotateSpeed = 1.2
    this.buildStatic()
    this.buildPattern()
    this.setProbe(this.probe)
    if (typeChanged) this.setCamera(this.view)
    this.dirty = true
  }

  private rad(theta: number) { return radiusOf(normDb(this.r!, theta) + this.offset, this.v!) }

  private buildPattern() {
    this.clear(this.pattern)
    this.surf = null
    const r = this.r!, v = this.v!
    const end = r.params.type === 'monopole' ? Math.PI / 2 : Math.PI
    const NT = (r.kh > 12 ? 720 : r.kh > 5 ? 420 : 240) / (r.params.type === 'monopole' ? 2 : 1)
    const rs = new Float64Array(NT + 1), cs: [number, number, number][] = []
    for (let i = 0; i <= NT; i++) {
      const t = (i / NT) * end
      rs[i] = this.rad(t)
      cs.push(cmap(v.cmap, 1 + (normDb(r, t) + this.offset) / v.range))
    }
    if (v.surface) {
      const n = (NT + 1) * (NP + 1)
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3)
      const c = new THREE.Color()
      for (let i = 0; i <= NT; i++) {
        const t = (i / NT) * end
        const a = Math.max(0, i - 1), b = Math.min(NT, i + 1)
        const ta = (a / NT) * end, tb = (b / NT) * end
        // Normal analítica del sólido de revolución a partir de la tangente del perfil
        const dx = rs[b] * Math.sin(tb) - rs[a] * Math.sin(ta), dz = rs[b] * Math.cos(tb) - rs[a] * Math.cos(ta)
        const m = Math.hypot(dx, dz) || 1
        c.setRGB(...cs[i], THREE.SRGBColorSpace)
        for (let j = 0; j <= NP; j++) {
          const p = (j / NP) * 2 * Math.PI, q = (i * (NP + 1) + j) * 3
          pos[q] = rs[i] * Math.sin(t) * Math.cos(p); pos[q + 1] = rs[i] * Math.sin(t) * Math.sin(p); pos[q + 2] = rs[i] * Math.cos(t)
          nor[q] = (-dz / m) * Math.cos(p); nor[q + 1] = (-dz / m) * Math.sin(p); nor[q + 2] = dx / m
          col[q] = c.r; col[q + 1] = c.g; col[q + 2] = c.b
        }
      }
      // Los triángulos se ordenan por φ: el corte de 90° se obtiene acortando el rango de dibujo
      const idx: number[] = []
      for (let j = 0; j < NP; j++) for (let i = 0; i < NT; i++) {
        const a = i * (NP + 1) + j, b = a + NP + 1
        idx.push(a, b, a + 1, b, b + 1, a + 1)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.setIndex(idx)
      if (v.cut) g.setDrawRange(0, idx.length * 0.75)
      this.surf = new THREE.Mesh(g, new THREE.MeshLambertMaterial({
        vertexColors: true, side: THREE.DoubleSide, transparent: v.opacity < 1, opacity: v.opacity,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      }))
      this.surf.renderOrder = 2
      this.pattern.add(this.surf)
    }
    if (v.mesh) {
      const pts: number[] = []
      const span = v.cut ? 1.5 * Math.PI : 2 * Math.PI
      const P = (t: number, p: number, R: number) => pts.push(R * Math.sin(t) * Math.cos(p), R * Math.sin(t) * Math.sin(p), R * Math.cos(t))
      for (let m = 0; m <= Math.round(span / (Math.PI / 12)); m++) for (let i = 0; i < NT; i++) {
        P((i / NT) * end, (m * Math.PI) / 12, rs[i]); P(((i + 1) / NT) * end, (m * Math.PI) / 12, rs[i + 1])
      }
      const dT = r.kh > 5 ? 2.5 : 7.5
      for (let d = dT; d <= (end * 180) / Math.PI; d += dT) {
        const t = (d * Math.PI) / 180, R = this.rad(t), M = Math.round((span / (2 * Math.PI)) * 72)
        for (let j = 0; j < M; j++) { P(t, (j / 72) * 2 * Math.PI, R); P(t, ((j + 1) / 72) * 2 * Math.PI, R) }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      const onlyMesh = !v.surface
      const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
        color: onlyMesh ? (this.theme === 'dark' ? 0x5cc8ee : 0x0b6f98) : 0x06121f, transparent: true, opacity: onlyMesh ? 0.75 : 0.3,
      }))
      o.renderOrder = 3
      this.pattern.add(o)
    }
    if (v.hp) for (const t of this.hpAngles()) {
      const R = this.rad(t)
      this.pattern.add(this.ring(t, R, this.theme === 'dark' ? 0xffffff : 0x111111))
    }
  }
  private hpAngles(): number[] {
    const r = this.r!, [a, b] = r.hpbwEdges
    if (r.params.type === 'monopole') return r.hpbwTruncated ? [a] : [a, b]
    const mirror = r.mainDirs.length > 1 && Math.abs(a + b - Math.PI) > 1e-3
    return mirror ? [a, b, Math.PI - a, Math.PI - b] : [a, b]
  }
  private ring(t: number, R: number, color: THREE.ColorRepresentation) {
    const pts = Array.from({ length: 97 }, (_, j) => new THREE.Vector3(
      R * Math.sin(t) * Math.cos((j / 96) * 2 * Math.PI), R * Math.sin(t) * Math.sin((j / 96) * 2 * Math.PI), R * Math.cos(t)))
    const l = line(pts, color)
    l.renderOrder = 5
    ;(l.material as THREE.LineBasicMaterial).depthTest = false
    return l
  }

  private buildStatic() {
    this.clear(this.stat)
    const r = this.r!, v = this.v!, dark = this.theme === 'dark'
    const mono = r.params.type === 'monopole'
    const ink = dark ? '#c9d6e2' : '#1d2c3a'
    const floor = mono ? -0.002 : -1.15
    if (v.grid) {
      const g = new THREE.GridHelper(3, 12, dark ? 0x3a5468 : 0x8fa3b3, dark ? 0x22343f : 0xc5d0d9)
      g.rotation.x = Math.PI / 2
      g.position.z = floor
      this.stat.add(g)
    }
    if (v.axes) {
      const ax: [string, number, THREE.Vector3][] = [
        ['X', dark ? 0xff7d6b : 0xc23a26, new THREE.Vector3(1, 0, 0)],
        ['Y', dark ? 0x6fd08c : 0x1f7d42, new THREE.Vector3(0, 1, 0)],
        ['Z', dark ? 0x62a8ff : 0x1457c4, new THREE.Vector3(0, 0, 1)],
      ]
      for (const [n, c, d] of ax) {
        this.stat.add(new THREE.ArrowHelper(d, new THREE.Vector3(), 1.38, c, 0.08, 0.04))
        if (n !== 'Z' || !mono) this.stat.add(line([new THREE.Vector3(), d.clone().multiplyScalar(-1.2)], c, 0.35))
        const s = label(n, `#${new THREE.Color(c).getHexString()}`)
        s.position.copy(d).multiplyScalar(1.5)
        this.stat.add(s)
      }
    }
    if (mono) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 72), new THREE.MeshLambertMaterial({
        color: dark ? 0x5e7485 : 0x9fb0bd, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false }))
      disc.position.z = -0.004
      disc.renderOrder = 1
      this.stat.add(disc)
    }
    const s = this.antennaScale()
    const arm = (mono ? r.elec : r.elec / 2) * s
    if (v.antenna) {
      const rad = 0.014, gap = Math.min(0.016, arm * 0.1)
      const metal = new THREE.MeshStandardMaterial({ color: dark ? 0xf0c48a : 0xa8692a, metalness: 0.25, roughness: 0.4 })
      const rod = (z0: number, z1: number) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, z1 - z0, 20), metal)
        m.rotation.x = Math.PI / 2
        m.position.z = (z0 + z1) / 2
        this.stat.add(m)
      }
      rod(gap, arm)
      if (!mono) rod(-arm, -gap)
      const feed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff4d4d, roughness: 0.5 }))
      this.stat.add(feed)
    }
    if (v.current) {
      const pts: THREE.Vector3[] = [], N = 240, phys = (mono ? r.params.length : r.params.length / 2)
      for (let i = mono ? 0 : -N; i <= N; i++)
        pts.push(new THREE.Vector3(0, 0.02 + 0.28 * currentAt(r, (i / N) * phys), (i / N) * arm))
      const l = line(pts, dark ? 0xffffff : 0x000000)
      ;(l.material as THREE.LineBasicMaterial).depthTest = false
      l.renderOrder = 8
      const base = line([new THREE.Vector3(0, 0.02, mono ? 0 : -arm), new THREE.Vector3(0, 0.02, arm)], ink, 0.4)
      this.stat.add(l, base)
    }
  }
  /** Unidades de escena por longitud de onda en el dibujo de la antena. */
  antennaScale(): number {
    const r = this.r!
    const total = r.params.type === 'monopole' ? r.elec : r.elec / 2
    return Math.min(1, 1.2 / total)
  }

  setProbe(deg: number) {
    this.probe = deg
    this.clear(this.probeG)
    if (!this.r || !this.v) return
    const t = (deg * Math.PI) / 180, R = this.rad(t)
    if (R > 0.002) {
      const c = this.theme === 'dark' ? 0xffffff : 0x101820
      this.probeG.add(this.ring(t, R, c))
      const l = line([new THREE.Vector3(), new THREE.Vector3(R * Math.sin(t), 0, R * Math.cos(t))], c)
      ;(l.material as THREE.LineBasicMaterial).depthTest = false
      l.renderOrder = 6
      this.probeG.add(l)
    }
    this.dirty = true
  }

  /** Imagen de la escena en la resolución pedida, sin alterar la vista en pantalla. */
  snapshot(w: number, h: number): HTMLCanvasElement {
    const pr = this.renderer.getPixelRatio(), asp = this.cam.aspect, pos = this.cam.position.clone()
    const f0 = this.fit()
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.cam.position.sub(this.ctl.target).multiplyScalar(this.fit() / f0).add(this.ctl.target)
    this.renderer.render(this.scene, this.cam)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0)
    this.renderer.setPixelRatio(pr)
    this.cam.aspect = asp
    this.cam.position.copy(pos)
    this.cam.updateProjectionMatrix()
    this.renderer.setSize(this.host.clientWidth || w, this.host.clientHeight || h)
    this.renderer.render(this.scene, this.cam)
    return c
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.ctl.dispose()
    ;[this.pattern, this.stat, this.probeG].forEach((g) => this.clear(g))
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
