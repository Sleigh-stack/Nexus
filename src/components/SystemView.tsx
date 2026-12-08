'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Network,
  Thermometer,
  Gauge,
  RefreshCw,
  Radio,
  Monitor,
  Wifi,
  Timer,
  Layers,
  Info,
} from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import { SystemVisualization } from '@/components/three'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button, ScrollArea, CornerMarks } from '@/components/ui'
import { cn } from '@/lib/utils'
import { runAIAction } from '@/lib/aiActions'
import { collectSystemSnapshot, fpsMonitor, formatUptime, type SystemSnapshot } from '@/lib/systemMetrics'
import { SystemLog } from '@/components/SystemLog'

const processes = [
  { id: 1, name: 'nexus-core', pid: 1024, cpu: 12.4, memory: 384, status: 'running', type: 'AI Orchestrator' },
  { id: 2, name: 'quantum-mesh-sync', pid: 2071, cpu: 8.2, memory: 256, status: 'running', type: 'Sync Daemon' },
  { id: 3, name: 'aether-analytics', pid: 3098, cpu: 22.1, memory: 512, status: 'running', type: 'Analytics Engine' },
  { id: 4, name: 'void-runtime-rt', pid: 4102, cpu: 4.9, memory: 128, status: 'running', type: 'WASM Runtime' },
  { id: 5, name: 'chronicle-db', pid: 5233, cpu: 6.3, memory: 1024, status: 'running', type: 'Event Store' },
  { id: 6, name: 'lumina-ui-build', pid: 6120, cpu: 18.7, memory: 768, status: 'running', type: 'Build Pipeline' },
  { id: 7, name: 'edge-cache-worker', pid: 7055, cpu: 3.1, memory: 192, status: 'idle', type: 'Cache Layer' },
  { id: 8, name: 'security-scanner', pid: 8122, cpu: 0.0, memory: 64, status: 'idle', type: 'Security' },
]

const SourceTag = ({ source }: { source: 'live' | 'simulated' | 'unavailable' }) => (
  <span
    className={cn(
      'text-[8px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border',
      source === 'live' && 'text-nexus-accent border-nexus-accent/30 bg-nexus-accent/10',
      source === 'simulated' && 'text-nexus-warning border-nexus-warning/30 bg-nexus-warning/10',
      source === 'unavailable' && 'text-nexus-fg-muted border-nexus-border bg-nexus-bg-tertiary/60'
    )}
  >
    {source === 'live' ? 'live' : source === 'simulated' ? 'simulated' : 'unavailable'}
  </span>
)

const SystemView = () => {
  const systemMetrics = useNexusStore((s) => s.systemMetrics)
  const updateSystemMetrics = useNexusStore((s) => s.updateSystemMetrics)
  const isSystemHealthy = useNexusStore((s) => s.isSystemHealthy)
  const [snapshot, setSnapshot] = React.useState<SystemSnapshot | null>(null)

  React.useEffect(() => {
    fpsMonitor.start()
    // Seed the real snapshot
    setSnapshot(collectSystemSnapshot())

    const interval = setInterval(() => {
      const drift = (base: number, amt: number, min = 2, max = 96) =>
        Math.max(min, Math.min(max, base + (Math.random() - 0.5) * amt))

      const next = collectSystemSnapshot()
      setSnapshot(next)

      // Simulated-only metrics (no browser API): CPU + temperature
      useNexusStore.getState().updateSystemMetrics({
        cpu: drift(useNexusStore.getState().systemMetrics.cpu, 14),
        temperature: drift(useNexusStore.getState().systemMetrics.temperature, 4, 30, 85),
      })

      // Real health signal: online + fps + memory headroom
      const healthy = next.network.online && next.fps.current >= 24 && (next.memory.heapPercent === null || next.memory.heapPercent < 92)
      useNexusStore.getState().setSystemHealthy(healthy)
    }, 2000)

    return () => {
      clearInterval(interval)
      fpsMonitor.stop()
    }
  }, [updateSystemMetrics])

  const memoryValue = snapshot?.memory.heapPercent ?? null
  const networkValue = snapshot?.network.downlink != null ? Math.min(snapshot.network.downlink, 50) : null
  const memorySource: 'live' | 'unavailable' = snapshot?.memory.source === 'live' ? 'live' : 'unavailable'
  const networkSource: 'live' | 'unavailable' = snapshot?.network.effectiveType != null || snapshot?.network.downlink != null ? 'live' : 'unavailable'

  return (
    <div className="space-y-6 animate-in animate-slide-up">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">System</h1>
          <p className="text-nexus-fg-secondary mt-1">Real browser metrics, honest labels, and diagnostic console</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={isSystemHealthy ? 'success' : 'danger'} dot size="lg">
            {isSystemHealthy ? 'Healthy' : 'Degraded'}
          </Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => runAIAction('System diagnostics', {
              message: 'Diagnostics complete — metrics marked live/simulated/unavailable by source.',
              type: 'analysis',
              status: 'success',
            })}
          >
            <RefreshCw className="w-4 h-4" />
            Run Diagnostics
          </Button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 3D topology */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-2"
        >
          <Card className="overflow-hidden" padding="none">
            <div className="p-6 pb-0 flex items-center justify-between">
              <div>
                <CardTitle>Network Topology</CardTitle>
                <CardDescription>Drag, hover and click nodes to inspect services</CardDescription>
              </div>
              <Badge variant="info">
                <Radio className="w-3 h-3" />
                Visualization
              </Badge>
            </div>
            <div className="relative mt-2 h-[440px]">
              <CornerMarks color="border-nexus-accent/30" size={12} />
              <div className="absolute inset-0 bg-gradient-to-b from-nexus-bg via-[#04040c] to-nexus-bg" />
              <div className="absolute inset-0 opacity-40"
                style={{ background: 'radial-gradient(ellipse at center, rgba(0,212,170,0.06), transparent 60%)' }} />
              <div className="absolute inset-0">
                <SystemVisualization />
              </div>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-4 text-[10px] font-mono text-nexus-fg-muted bg-nexus-bg/70 backdrop-blur px-3 py-1.5 rounded-full border border-nexus-border">
                <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />Core</span>
                <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-nexus-purple" />Project</span>
                <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-nexus-blue" />Service</span>
                <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-nexus-warning" />External</span>
              </div>
            </div>
            <div className="px-6 py-3 border-t border-nexus-border flex items-center gap-2 text-[10px] font-mono text-nexus-fg-muted">
              <Info className="w-3 h-3" />
              Illustrative topology — not a live network map.
            </div>
          </Card>
        </motion.div>

        {/* Resource monitor */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Resource Monitor</CardTitle>
                  <CardDescription>Every metric is labeled by its true source</CardDescription>
                </div>
                <Badge variant="success" dot className="text-xs">Streaming</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <MetricBar
                icon={Cpu}
                color="#00d4aa"
                label="CPU Load"
                display={`${Math.round(systemMetrics.cpu)}%`}
                percent={systemMetrics.cpu}
                source="simulated"
                note="No browser API for CPU"
              />
              <MetricBar
                icon={MemoryStick}
                color="#3b82f6"
                label="Memory (JS heap)"
                display={memoryValue != null ? `${memoryValue}%` : snapshot?.memory.deviceMemoryGB != null ? `${snapshot.memory.deviceMemoryGB} GB device` : 'N/A'}
                percent={memoryValue ?? 0}
                source={memorySource}
                note={memoryValue == null ? 'Heap API unavailable in this browser' : undefined}
              />
              <MetricBar
                icon={Network}
                color="#f59e0b"
                label="Network"
                display={snapshot?.network.downlink != null ? `${snapshot.network.downlink} Mbps` : snapshot?.network.online ? 'online' : 'offline'}
                percent={networkValue ?? 0}
                source={networkSource}
                note={snapshot?.network.effectiveType ? `effective type: ${snapshot.network.effectiveType} • rtt: ${snapshot.network.rtt ?? 'n/a'}ms` : undefined}
              />
              <MetricBar
                icon={Gauge}
                color="#ec4899"
                label="Frames / sec"
                display={`${snapshot?.fps.current ?? '—'} fps`}
                percent={Math.min(100, ((snapshot?.fps.current ?? 0) / 60) * 100)}
                source="live"
                note={snapshot?.fps.samples ? `${snapshot.fps.samples} samples • min ${snapshot.fps.min} • max ${snapshot.fps.max}` : 'sampling…'}
              />
              <MetricBar
                icon={Thermometer}
                color="#ef4444"
                label="Temperature"
                display={`${Math.round(systemMetrics.temperature)}°C`}
                percent={(systemMetrics.temperature / 85) * 100}
                source="simulated"
                note="No browser API for temperature"
              />
              <MetricBar
                icon={HardDrive}
                color="#a855f7"
                label="Disk Usage"
                display="N/A"
                percent={0}
                source="unavailable"
                note="No browser API for disk"
              />

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl glass-hover text-center">
                  <div className="text-lg font-bold font-mono text-nexus-fg">{formatUptime(snapshot?.session.uptimeMs ?? 0)}</div>
                  <div className="text-xs text-nexus-fg-muted mt-0.5 flex items-center justify-center gap-1"><Timer className="w-3 h-3" /> Session uptime</div>
                </div>
                <div className="p-3 rounded-xl glass-hover text-center">
                  <div className="text-lg font-bold font-mono text-nexus-fg">{snapshot?.hardware.cores ?? '—'}</div>
                  <div className="text-xs text-nexus-fg-muted mt-0.5">CPU cores</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Environment (real, measured) */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexus-blue/10 text-nexus-blue flex items-center justify-center">
                <Monitor className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle>Browser Environment</CardTitle>
                <CardDescription>Measured from this client — all values are real</CardDescription>
              </div>
              <Badge variant="success" className="text-[10px] font-mono uppercase ml-auto">live data</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3">
              <EnvStat label="Browser" value={snapshot ? `${snapshot.browser.name} ${snapshot.browser.version}` : '—'} />
              <EnvStat label="Platform" value={snapshot?.browser.platform ?? '—'} />
              <EnvStat label="Language" value={snapshot?.browser.language ?? '—'} />
              <EnvStat label="Viewport" value={snapshot ? `${snapshot.viewport.width}×${snapshot.viewport.height}` : '—'} />
              <EnvStat label="Pixel ratio" value={snapshot ? String(snapshot.viewport.pixelRatio) : '—'} />
              <EnvStat label="Color depth" value={snapshot ? `${snapshot.viewport.colorDepth}-bit` : '—'} />
              <EnvStat label="Orientation" value={snapshot?.viewport.orientation ?? '—'} />
              <EnvStat label="Device memory" value={snapshot?.memory.deviceMemoryGB != null ? `${snapshot.memory.deviceMemoryGB} GB` : 'unavailable'} />
              <EnvStat label="JS heap used" value={snapshot?.memory.heapUsedMB != null ? `${snapshot.memory.heapUsedMB} MB` : 'unavailable'} />
              <EnvStat label="Connection" value={snapshot ? (snapshot.network.online ? 'online' : 'offline') : '—'} />
              <EnvStat label="GPU renderer" value={snapshot?.gpu.value ?? snapshot?.gpu.note ?? 'unavailable'} mono />
              <EnvStat label="Page load" value={snapshot?.performance.loadMs != null ? `${snapshot.performance.loadMs} ms` : 'loading…'} />
              <EnvStat label="DOM ready" value={snapshot?.performance.domContentLoadedMs != null ? `${snapshot.performance.domContentLoadedMs} ms` : '—'} />
              <EnvStat label="Transfer size" value={snapshot?.performance.transferSizeKB != null ? `${snapshot.performance.transferSizeKB} KB` : '—'} />
              <EnvStat label="Resources" value={snapshot ? String(snapshot.performance.resourceCount) : '—'} />
              <EnvStat label="Uptime" value={snapshot ? formatUptime(snapshot.session.uptimeMs) : '—'} />
            </div>
            <p className="text-[10px] font-mono text-nexus-fg-muted mt-4 flex items-center gap-1.5">
              <Wifi className="w-3 h-3" />
              Metrics without a browser API are reported as <span className="text-nexus-warning">SIMULATED</span> or{' '}
              <span className="text-nexus-fg-muted">UNAVAILABLE</span> — nothing is fabricated.
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {/* Processes */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
      >
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Running Processes</CardTitle>
                <CardDescription>Active services and workloads</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default" className="text-xs font-mono">{processes.length} processes</Badge>
                <Badge variant="warning" className="text-[9px] font-mono uppercase">simulated list</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[320px]">
              <div className="px-6 pb-4">
                <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1.4fr] gap-4 px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-nexus-fg-muted border-b border-nexus-border">
                  <span>Process</span>
                  <span className="text-right">PID</span>
                  <span className="text-right">CPU</span>
                  <span className="text-right">Memory</span>
                  <span className="text-right">Type</span>
                </div>
                {processes.map((proc, i) => (
                  <motion.div
                    key={proc.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 + i * 0.04 }}
                    className="grid grid-cols-[2fr_1fr_1fr_1fr_1.4fr] gap-4 px-3 py-2.5 text-sm items-center border-b border-nexus-border/50 hover:bg-nexus-bg-tertiary/60 transition-colors rounded-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', proc.status === 'running' ? 'bg-nexus-accent animate-pulse-slow' : 'bg-nexus-fg-muted')} />
                      <span className="font-mono text-nexus-fg truncate">{proc.name}</span>
                    </div>
                    <span className="font-mono text-nexus-fg-muted text-right tabular-nums">{proc.pid}</span>
                    <span className="font-mono text-nexus-fg text-right tabular-nums">{proc.cpu.toFixed(1)}%</span>
                    <span className="font-mono text-nexus-fg-muted text-right tabular-nums">{proc.memory} MB</span>
                    <span className="text-xs text-nexus-fg-secondary text-right truncate">{proc.type}</span>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </motion.div>

      {/* System log */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <SystemLog />
      </motion.div>
    </div>
  )
}

const MetricBar = ({ icon: Icon, color, label, display, percent, source, note }: {
  icon: React.ComponentType<{ className?: string }>
  color: string
  label: string
  display: string
  percent: number
  source: 'live' | 'simulated' | 'unavailable'
  note?: string
}) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${color}1c`, color }}>
          <Icon className="w-3.5 h-3.5" />
        </div>
        <span className="text-sm font-medium text-nexus-fg">{label}</span>
        <SourceTag source={source} />
      </div>
      <span className="font-mono text-sm text-nexus-fg tabular-nums">{display}</span>
    </div>
    {source !== 'unavailable' ? (
      <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
        <motion.div
          animate={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
          transition={{ type: 'spring', damping: 22, stiffness: 120 }}
          className="h-full rounded-full"
          style={{ background: color, boxShadow: `0 0 8px ${color}66` }}
        />
      </div>
    ) : (
      <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
        <div className="h-full w-0" />
      </div>
    )}
    {note && <div className="text-[10px] font-mono text-nexus-fg-muted mt-1">{note}</div>}
  </div>
)

const EnvStat = ({ label, value, mono }: { label: string; value: string; mono?: boolean }) => (
  <div className="py-1.5">
    <div className="text-[10px] font-mono uppercase tracking-wider text-nexus-fg-muted flex items-center gap-1">
      <Layers className="w-2.5 h-2.5" />
      {label}
    </div>
    <div className={cn('text-sm text-nexus-fg mt-0.5 truncate', mono && 'font-mono text-xs')} title={value}>{value}</div>
  </div>
)

export { SystemView }
