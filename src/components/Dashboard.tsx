'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  BarChart2,
  FolderGit,
  Zap,
  Server,
  Brain,
  Database,
  Globe,
  Shield,
  Rocket,
  PlusCircle,
  ShieldCheck,
  Search,
  RefreshCw,
  Hammer,
  Terminal,
  AlertOctagon
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Badge, ScrollArea } from '@/components/ui'
import { AnimatedNumber } from '@/components/ui/motion'
import { NexusCoreHero } from '@/components/NexusCoreHero'
import { useNexusStore } from '@/store/nexusStore'
import { useSystemSnapshot } from '@/hooks/useSystemSnapshot'
import { formatUptime } from '@/lib/systemMetrics'
import { logCommand } from '@/lib/telemetry'
import type { ActivityEventType } from '@/types'

const quickActions = [
  { id: 'analyze', label: 'Analyze Codebase', icon: Brain, description: 'Run AI analysis on current project' },
  { id: 'deploy', label: 'Deploy Project', icon: Rocket, description: 'Deploy selected project to production' },
  { id: 'report', label: 'Generate Report', icon: BarChart2, description: 'Create comprehensive system report' },
  { id: 'optimize', label: 'Optimize Pipeline', icon: Zap, description: 'Optimize CI/CD pipeline performance' },
  { id: 'security', label: 'Security Audit', icon: Shield, description: 'Run security vulnerability scan' },
  { id: 'sync', label: 'Sync Repositories', icon: Globe, description: 'Synchronize all connected repositories' },
]

const statusIndicators = [
  { id: 'api', label: 'API Gateway', status: 'healthy', latency: '12ms' },
  { id: 'db', label: 'Database', status: 'healthy', latency: '8ms' },
  { id: 'cache', label: 'Cache Layer', status: 'healthy', latency: '2ms' },
  { id: 'queue', label: 'Message Queue', status: 'healthy', latency: '5ms' },
  { id: 'storage', label: 'Object Storage', status: 'degraded', latency: '45ms' },
  { id: 'cdn', label: 'CDN', status: 'healthy', latency: '18ms' },
]

const ACTIVITY_ICON: Record<ActivityEventType, React.ComponentType<{ className?: string }>> = {
  analysis: Search,
  optimization: Zap,
  detection: Shield,
  initialization: PlusCircle,
  sync: RefreshCw,
  deployment: Rocket,
  security: ShieldCheck,
  custom: Activity,
  ai: Brain,
  build: Hammer,
  command: Terminal,
  error: AlertOctagon,
  system: Server,
}

function timeAgo(ts: number): string {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const Dashboard = () => {
  const systemMetrics = useNexusStore((s) => s.systemMetrics)
  const setActiveView = useNexusStore((s) => s.setActiveView)
  const setPendingAIPrompt = useNexusStore((s) => s.setPendingAIPrompt)
  const activityEvents = useNexusStore((s) => s.activityEvents)
  const conversations = useNexusStore((s) => s.conversations)
  const connection = useNexusStore((s) => s.connection)
  const aiStatus = useNexusStore((s) => s.aiStatus)
  const snapshot = useSystemSnapshot(2000)

  const askAI = (prompt: string, command: string) => {
    setPendingAIPrompt(prompt)
    setActiveView('ai')
    logCommand(command)
  }

  const downlink = snapshot?.network.downlink ?? null
  const fpsNow = Math.round(snapshot?.fps.current ?? 0)
  const liveRows = [
    { label: 'CPU Load', display: Math.round(systemMetrics.cpu), bar: Math.round(systemMetrics.cpu), unit: '%', icon: Server, source: 'simulated' as const },
    { label: 'Memory (heap)', display: snapshot?.memory.heapPercent ?? 0, bar: snapshot?.memory.heapPercent ?? 0, unit: '%', icon: Database, source: (snapshot?.memory.source ?? 'unavailable') as 'live' | 'unavailable' },
    { label: 'Network', display: downlink != null ? downlink.toFixed(1) : 0, bar: downlink != null ? Math.min(100, Math.round(downlink * 4)) : 0, unit: ' Mbps', icon: Globe, source: (downlink != null ? 'live' : 'unavailable') as 'live' | 'unavailable' },
    { label: 'Frames / sec', display: fpsNow, bar: Math.min(100, Math.round((fpsNow / 60) * 100)), unit: ' fps', icon: Activity, source: 'live' as const },
    { label: 'Temperature', display: Math.round(systemMetrics.temperature), bar: Math.round(systemMetrics.temperature), unit: '°C', icon: Activity, source: 'simulated' as const },
    { label: 'Disk', display: 0, bar: 0, unit: '', icon: Globe, source: 'unavailable' as const },
  ]

  const handleQuickAction = (id: string) => {
    switch (id) {
      case 'analyze':
        askAI('Analyze my project and summarize its health, languages, and structure.', 'analyze-project')
        break
      case 'deploy':
        askAI('Generate a deployment plan for the current workspace.', 'deploy-project')
        break
      case 'report':
        askAI('Generate a comprehensive system report covering current status, metrics, and recommendations.', 'generate-report')
        break
      case 'optimize':
        askAI('Analyze the workspace and recommend performance optimizations.', 'optimize-project')
        break
      case 'security':
        askAI('Perform a security review of the current workspace and list risks.', 'security-review')
        break
      case 'sync':
        askAI('Summarize the current workspace state and what needs attention.', 'workspace-sync')
        break
    }
  }

  // Real system readouts for the instrument band
  const queryCount = conversations.reduce((n, c) => n + c.messages.filter((m) => m.role === 'user').length, 0)
  const uptime = snapshot ? formatUptime(snapshot.session.uptimeMs) : '—'
  const fps = snapshot ? String(Math.min(240, Math.round(snapshot.fps.current ?? 0))) : '—'
  const net = snapshot?.network.downlink != null ? `${snapshot.network.downlink.toFixed(1)} Mbps` : snapshot?.network.online ? 'ONLINE' : 'OFFLINE'
  const cores = snapshot?.hardware.cores != null ? `${snapshot.hardware.cores}` : '—'
  const coreLabel = connection.status === 'error' ? 'FAULT' : aiStatus === 'idle' ? 'ONLINE' : aiStatus.toUpperCase()
  const coreTone = connection.status === 'error' ? 'text-nexus-danger' : 'text-nexus-accent'
  const coreDot = connection.status === 'error' ? 'bg-nexus-danger' : 'bg-nexus-accent'

  const band = [
    { k: 'CORE', v: coreLabel, sub: 'STATUS', tone: coreTone, pulse: true },
    { k: 'QUERIES', v: String(queryCount), sub: 'SESSION', tone: 'text-nexus-fg' },
    { k: 'UPTIME', v: uptime, sub: 'LIVE', tone: 'text-nexus-fg' },
    { k: 'FPS', v: fps, sub: 'RENDER', tone: 'text-nexus-fg' },
    { k: 'NET', v: net, sub: 'DOWNLINK', tone: 'text-nexus-fg' },
    { k: 'CORES', v: cores, sub: 'HARDWARE', tone: 'text-nexus-fg' },
  ]

  return (
    <div className="space-y-6 animate-in animate-slide-up">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">Dashboard</h1>
          <p className="text-nexus-fg-secondary mt-1">System overview and key metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success" dot>LIVE</Badge>
          <Badge variant="warning" className="text-[9px] font-mono uppercase">portfolio demo</Badge>
        </div>
      </motion.div>

      {/* Cinematic core scene — edge-to-edge */}
      <NexusCoreHero />

      {/* Instrument band — real system readouts, one accent, hairline dividers */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-xl border border-nexus-border bg-nexus-bg-secondary/60"
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-nexus-accent/30 to-transparent" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y sm:divide-y-0 divide-nexus-border/70">
          {band.map((item, index) => (
            <motion.div
              key={item.k}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28 + index * 0.04, duration: 0.4 }}
              className="px-4 py-3.5 md:px-5 md:py-4"
            >
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[8px] tracking-[0.3em] text-nexus-fg-muted">{item.k}</span>
                {item.pulse && (
                  <span className="relative flex w-1.5 h-1.5">
                    <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-50 animate-ping', coreDot)} />
                    <span className={cn('relative inline-flex rounded-full w-1.5 h-1.5', coreDot)} />
                  </span>
                )}
              </div>
              <div className={cn('mt-1 font-mono text-xl md:text-2xl font-semibold tabular-nums leading-none truncate', item.tone)}>
                {item.v}
              </div>
              <div className="mt-1 font-mono text-[8px] tracking-[0.25em] text-nexus-fg-muted/70">{item.sub}</div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2 space-y-6"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>System Resources</CardTitle>
                  <CardDescription>Real browser metrics, labeled by source</CardDescription>
                </div>
                <Badge variant="success" dot>Live</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {liveRows.map((metric, index) => (
                  <motion.div
                    key={metric.label}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + index * 0.05 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-nexus-accent/10 text-nexus-accent">
                          <metric.icon className="w-4 h-4" />
                        </div>
                        <span className="font-medium">{metric.label}</span>
                        <span
                          className={cn(
                            'text-[8px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border',
                            metric.source === 'live' && 'text-nexus-accent border-nexus-accent/30 bg-nexus-accent/10',
                            metric.source === 'simulated' && 'text-nexus-warning border-nexus-warning/30 bg-nexus-warning/10',
                            metric.source === 'unavailable' && 'text-nexus-fg-muted border-nexus-border bg-nexus-bg-tertiary/60'
                          )}
                        >
                          {metric.source}
                        </span>
                      </div>
                      <span className="font-mono text-nexus-fg tabular-nums">{metric.display}{metric.unit}</span>
                    </div>
                    {metric.source !== 'unavailable' ? (
                      <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${metric.bar}%` }}
                          transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.5 + index * 0.05 }}
                          className="h-full rounded-full bg-nexus-accent"
                        />
                      </div>
                    ) : (
                      <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden" />
                    )}
                  </motion.div>
                ))}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-xl glass-hover text-center">
                    <div className="text-sm font-bold font-mono text-nexus-fg tabular-nums">{snapshot ? formatUptime(snapshot.session.uptimeMs) : '—'}</div>
                    <div className="text-[10px] text-nexus-fg-muted mt-0.5">Session uptime</div>
                  </div>
                  <div className="p-3 rounded-xl glass-hover text-center">
                    <div className="text-sm font-bold font-mono text-nexus-fg tabular-nums">{snapshot?.hardware.cores ?? '—'} cores</div>
                    <div className="text-[10px] text-nexus-fg-muted mt-0.5">{snapshot?.network.online ? 'online' : 'offline'}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Service Status</CardTitle>
                  <CardDescription>Health status of all system services</CardDescription>
                </div>
                <Badge variant="warning" className="text-[9px] font-mono uppercase">demo data</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {statusIndicators.map((service, index) => (
                  <motion.div
                    key={service.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + index * 0.04 }}
                    className="flex items-center justify-between px-3 py-2.5 rounded-lg glass-hover group"
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn('w-2 h-2 rounded-full', service.status === 'healthy' ? 'bg-nexus-accent' : 'bg-nexus-warning')} />
                      <span className="font-medium">{service.label}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-nexus-fg-muted">
                      <span className={cn('font-mono text-xs uppercase', service.status === 'healthy' ? 'text-nexus-accent' : 'text-nexus-warning')}>
                        {service.status}
                      </span>
                      <span className="font-mono tabular-nums">{service.latency}</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="space-y-6"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recent Activity</CardTitle>
                  <CardDescription>Latest AI and system events</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[400px]">
                <div className="p-3 space-y-1">
                  {activityEvents.length === 0 && (
                    <p className="p-4 text-sm text-nexus-fg-muted">No activity yet — run a command or ask NEXUS something.</p>
                  )}
                  {activityEvents.slice(0, 12).map((activity, index) => {
                    const Icon = ACTIVITY_ICON[activity.type] ?? Activity
                    return (
                      <motion.div
                        key={activity.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: Math.min(0.5 + index * 0.03, 0.8), duration: 0.35 }}
                        className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-nexus-bg-tertiary transition-colors group"
                      >
                        <div className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 bg-nexus-accent/10 text-nexus-accent">
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-medium text-nexus-fg leading-snug">{activity.message}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={cn(
                              'font-mono text-[10px] uppercase tracking-wider',
                              activity.status === 'error' ? 'text-nexus-danger' : activity.status === 'success' ? 'text-nexus-accent' : 'text-nexus-fg-muted'
                            )}>
                              {activity.status ?? 'info'}
                            </span>
                            <span className="w-0.5 h-0.5 rounded-full bg-nexus-fg-muted/50" />
                            <span className="text-[10px] text-nexus-fg-muted font-mono">{timeAgo(activity.timestamp)}</span>
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common tasks and operations</CardDescription>
            </CardHeader>
            <CardContent className="p-3">
              <div className="grid grid-cols-2 gap-2">
                {quickActions.map((action, index) => (
                  <motion.button
                    key={action.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.5 + index * 0.04, duration: 0.3 }}
                    className="p-3 rounded-lg glass-hover group text-left transition-all hover:-translate-y-px"
                    onClick={() => handleQuickAction(action.id)}
                  >
                    <div className="w-8 h-8 rounded-md flex items-center justify-center mb-2.5 bg-nexus-accent/10 text-nexus-accent group-hover:bg-nexus-accent group-hover:text-nexus-bg transition-colors">
                      <action.icon className="w-4 h-4" />
                    </div>
                    <p className="font-medium text-[13px] text-nexus-fg leading-tight">{action.label}</p>
                    <p className="text-[11px] text-nexus-fg-muted mt-0.5 leading-snug line-clamp-2">{action.description}</p>
                  </motion.button>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}

export { Dashboard }
