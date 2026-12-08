/**
 * Real browser system metrics.
 *
 * Every metric carries a `source` so the UI can honestly label it:
 *  - 'live'         — measured from a real browser API
 *  - 'unavailable'  — no API exists for this metric in the browser
 *
 * Nothing here is fabricated; metrics without an API are reported as unavailable.
 */

export interface RealMetric<T> {
  value: T | null
  source: 'live' | 'unavailable'
  note?: string
}

export interface NetworkInfo {
  online: boolean
  effectiveType: string | null
  rtt: number | null
  downlink: number | null
  saveData: boolean | null
}

export interface FpsInfo {
  current: number
  min: number
  max: number
  samples: number
  running: boolean
}

export interface SystemSnapshot {
  collectedAt: number
  cpu: RealMetric<number>
  memory: {
    deviceMemoryGB: number | null
    heapUsedMB: number | null
    heapTotalMB: number | null
    heapPercent: number | null
    source: 'live' | 'unavailable'
  }
  disk: RealMetric<number>
  network: NetworkInfo
  gpu: RealMetric<string>
  temperature: RealMetric<number>
  browser: { name: string; version: string; platform: string; userAgent: string; language: string }
  viewport: { width: number; height: number; colorDepth: number; pixelRatio: number; orientation: string }
  hardware: { cores: number }
  performance: { loadMs: number | null; domContentLoadedMs: number | null; transferSizeKB: number | null; resourceCount: number }
  fps: FpsInfo
  session: { uptimeMs: number }
}

/* ------------------------------------------------------------------ */
/* FPS monitor — singleton with refcounted lifecycle                   */
/* ------------------------------------------------------------------ */

class FpsMonitor {
  private frames = 0
  private last = performance.now()
  private current = 0
  private min = Infinity
  private max = 0
  private samples = 0
  private raf = 0
  private running = false
  private refs = 0

  start() {
    this.refs++
    if (this.running) return
    this.running = true
    this.frames = 0
    this.last = performance.now()
    const loop = () => {
      if (!this.running) return
      this.frames++
      const now = performance.now()
      if (now - this.last >= 1000) {
        const fps = (this.frames * 1000) / (now - this.last)
        this.frames = 0
        this.last = now
        this.current = fps
        this.min = Math.min(this.min, fps)
        this.max = Math.max(this.max, fps)
        this.samples++
      }
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.refs = Math.max(0, this.refs - 1)
    if (this.refs === 0 && this.running) {
      this.running = false
      cancelAnimationFrame(this.raf)
    }
  }

  read(): FpsInfo {
    return {
      current: Math.round(this.current),
      min: Number.isFinite(this.min) ? Math.round(this.min) : 0,
      max: Math.round(this.max),
      samples: this.samples,
      running: this.running,
    }
  }
}

export const fpsMonitor = new FpsMonitor()

/* ------------------------------------------------------------------ */
/* Collectors                                                          */
/* ------------------------------------------------------------------ */

const SESSION_START = performance.now()

function browserName(): { name: string; version: string } {
  const ua = navigator.userAgent
  const match = ua.match(/(Chrome|Firefox|Safari|Edg|Opera)\/([\d.]+)/)
  if (!match) return { name: 'Unknown', version: '' }
  const name = match[1] === 'Edg' ? 'Edge' : match[1] === 'Opera' ? 'Opera' : match[1]
  return { name, version: match[2] }
}

function memoryInfo(): SystemSnapshot['memory'] {
  const base: SystemSnapshot['memory'] = { deviceMemoryGB: null, heapUsedMB: null, heapTotalMB: null, heapPercent: null, source: 'unavailable' }
  const nav = navigator as Navigator & { deviceMemory?: number }
  if (typeof nav.deviceMemory === 'number') {
    base.deviceMemoryGB = nav.deviceMemory
  }
  const perfMemory = (performance as unknown as { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory
  if (perfMemory && perfMemory.totalJSHeapSize > 0) {
    base.heapUsedMB = Math.round(perfMemory.usedJSHeapSize / 1024 / 1024)
    base.heapTotalMB = Math.round(perfMemory.totalJSHeapSize / 1024 / 1024)
    base.heapPercent = Math.min(100, Math.round((perfMemory.usedJSHeapSize / perfMemory.totalJSHeapSize) * 100))
  }
  if (base.deviceMemoryGB !== null || base.heapUsedMB !== null) base.source = 'live'
  return base
}

function networkInfo(): NetworkInfo {
  const conn = (navigator as Navigator & { connection?: { effectiveType?: string; rtt?: number; downlink?: number; saveData?: boolean } }).connection
  return {
    online: navigator.onLine,
    effectiveType: conn?.effectiveType ?? null,
    rtt: typeof conn?.rtt === 'number' ? conn.rtt : null,
    downlink: typeof conn?.downlink === 'number' ? conn.downlink : null,
    saveData: typeof conn?.saveData === 'boolean' ? conn.saveData : null,
  }
}

function gpuInfo(): RealMetric<string> {
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null
    if (!gl) return { value: null, source: 'unavailable', note: 'WebGL unavailable' }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER))
    return { value: renderer || null, source: 'live' }
  } catch {
    return { value: null, source: 'unavailable', note: 'WebGL blocked' }
  }
}

function navigationTiming(): SystemSnapshot['performance'] {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return {
    loadMs: nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : null,
    domContentLoadedMs: nav && nav.domContentLoadedEventEnd > 0 ? Math.round(nav.domContentLoadedEventEnd) : null,
    transferSizeKB: nav && nav.transferSize > 0 ? Math.round(nav.transferSize / 1024) : null,
    resourceCount: performance.getEntriesByType('resource').length,
  }
}

export function collectSystemSnapshot(): SystemSnapshot {
  const { name, version } = browserName()
  const memory = memoryInfo()
  const network = networkInfo()
  const viewport = {
    width: window.innerWidth,
    height: window.innerHeight,
    colorDepth: window.screen.colorDepth,
    pixelRatio: Math.round(window.devicePixelRatio * 100) / 100,
    orientation: typeof screen.orientation === 'object' && screen.orientation ? screen.orientation.type : 'n/a',
  }

  return {
    collectedAt: Date.now(),
    cpu: { value: null, source: 'unavailable', note: 'No browser API for CPU load' },
    memory,
    disk: { value: null, source: 'unavailable', note: 'No browser API for disk usage' },
    network,
    gpu: gpuInfo(),
    temperature: { value: null, source: 'unavailable', note: 'No browser API for temperature' },
    browser: { name, version, platform: navigator.platform, userAgent: navigator.userAgent, language: navigator.language },
    viewport,
    hardware: { cores: navigator.hardwareConcurrency },
    performance: navigationTiming(),
    fps: fpsMonitor.read(),
    session: { uptimeMs: Math.round(performance.now() - SESSION_START) },
  }
}

export function formatUptime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}h ${m}m ${sec}s`
  if (m > 0) return `${m}m ${sec}s`
  return `${sec}s`
}

export function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
  return `${Math.round(mb)} MB`
}
