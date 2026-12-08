'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { useNexusStore } from '@/store/nexusStore'
import { NexusCore, type CoreState } from '@/components/three/NexusCore'
import { CornerMarks } from '@/components/ui'
import { useSystemSnapshot } from '@/hooks/useSystemSnapshot'
import { formatUptime } from '@/lib/systemMetrics'
import { cn } from '@/lib/utils'

const STATUS_META: Record<CoreState, { label: string; tone: string }> = {
  idle: { label: 'CORE STANDBY', tone: 'text-nexus-fg-muted' },
  thinking: { label: 'THINKING', tone: 'text-nexus-blue' },
  processing: { label: 'PROCESSING', tone: 'text-nexus-blue' },
  responding: { label: 'RESPONDING', tone: 'text-nexus-accent' },
  error: { label: 'FAULT', tone: 'text-nexus-danger' },
  online: { label: 'ONLINE', tone: 'text-nexus-accent' },
}

const NexusCoreHero = () => {
  const aiStatus = useNexusStore((s) => s.aiStatus)
  const aiConfig = useNexusStore((s) => s.aiConfig)
  const connection = useNexusStore((s) => s.connection)
  const snapshot = useSystemSnapshot(3000)
  const [isDesktop, setIsDesktop] = React.useState(false)

  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const update = () => setIsDesktop(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  const coreState: CoreState = connection.status === 'error' ? 'error' : aiStatus === 'idle' ? 'online' : aiStatus
  const meta = STATUS_META[coreState]
  const isDemo = aiConfig.provider === 'demo'

  const uptime = snapshot ? formatUptime(snapshot.session.uptimeMs) : '—'
  const latency = connection.status === 'connected' ? `${connection.latencyMs}ms` : '—'
  const fps = snapshot ? String(Math.min(240, Math.round(snapshot.fps.current ?? 0))) : '—'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.99, y: 18 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      className="relative overflow-hidden border-y border-nexus-border"
    >
      {/* Atmospheric depth — light rises from the core, space above */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 62% 78% at 74% 46%, rgba(59,130,246,0.10), transparent 62%)' }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(3,3,7,0.6), transparent 30%, transparent 70%, rgba(3,3,7,0.55))' }} />
      {/* Horizon light — the core is the light source */}
      <div className="absolute left-[56%] right-0 top-1/2 -translate-y-1/2 h-[70%]" style={{ background: 'radial-gradient(ellipse 46% 60% at 42% 50%, rgba(0,212,170,0.08), transparent 70%)' }} />

      {/* Faint grid floor */}
      <div
        className="absolute inset-0 opacity-[0.32]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(59,130,246,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.06) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 70% 60%, black, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 70% 60%, black, transparent 75%)',
        }}
      />

      <CornerMarks color="border-nexus-accent/30" size={14} />

      {/* Core canvas — single context, composed right-of-center on desktop */}
      <div className="absolute inset-0">
        <NexusCore state={coreState} offsetX={isDesktop ? 0.85 : 0} />
      </div>

      {/* HUD overlay — gradient scrim keeps text legible over the core on mobile */}
      <div className="relative z-10 flex flex-col justify-between min-h-[360px] md:min-h-[480px] p-6 md:p-10 sm:max-w-[62%] pointer-events-none">
        <div className="absolute inset-0 -z-10 sm:hidden" style={{ background: 'linear-gradient(to right, rgba(4,4,12,0.82), rgba(4,4,12,0.28) 72%, transparent)' }} />
        <div>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.5 }}
            className="flex items-center gap-2 font-mono text-[9px] tracking-[0.35em] text-nexus-fg-muted uppercase"
          >
            <span className="w-1 h-1 rounded-full bg-nexus-accent animate-pulse" />
            System 01 — Operator Console
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 font-display font-bold text-white tracking-[0.08em] text-[clamp(2.8rem,8vw,5.5rem)] leading-[0.95]"
            style={{ textShadow: '0 0 60px rgba(59,130,246,0.4), 0 2px 24px rgba(0,0,0,0.6)' }}
          >
            NEXUS
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="mt-3 font-mono text-[10px] tracking-[0.4em] text-nexus-fg-secondary uppercase"
          >
            Your Intelligence Layer
          </motion.p>
        </div>

        <div className="mt-8">
          {/* Status */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7, duration: 0.5 }}
            className="flex items-center gap-2.5"
          >
            <span className="relative flex w-2 h-2">
              <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping', coreState === 'error' ? 'bg-nexus-danger' : 'bg-nexus-accent')} />
              <span className={cn('relative inline-flex rounded-full w-2 h-2', coreState === 'error' ? 'bg-nexus-danger' : 'bg-nexus-accent')} />
            </span>
            <span className="font-mono text-[10px] tracking-[0.3em] text-nexus-fg uppercase">Core Status</span>
            <span className={cn('font-mono text-[10px] tracking-[0.3em] uppercase', meta.tone)}>{meta.label}</span>
          </motion.div>

          {/* Telemetry row — real system data */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.5 }}
            className="mt-5 grid grid-cols-3 gap-4 max-w-md"
          >
            {[
              { k: 'LATENCY', v: latency, sub: isDemo ? 'DEMO' : 'LIVE' },
              { k: 'UPTIME', v: uptime, sub: 'SESSION' },
              { k: 'FPS', v: fps, sub: 'RENDER' },
            ].map((item) => (
              <div key={item.k} className="border-l border-nexus-border pl-2.5">
                <div className="font-mono text-[9px] tracking-[0.25em] text-nexus-fg-muted">{item.k}</div>
                <div className="font-mono text-lg md:text-xl font-semibold text-nexus-fg mt-0.5 tabular-nums">{item.v}</div>
                <div className="font-mono text-[8px] tracking-[0.2em] text-nexus-fg-muted/70 mt-0.5">{item.sub}</div>
              </div>
            ))}
          </motion.div>

          {/* Model strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9, duration: 0.5 }}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-nexus-border bg-nexus-bg-secondary/60 px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] text-nexus-fg-muted uppercase"
          >
            <span className={cn('w-1.5 h-1.5 rounded-full', connection.status === 'error' ? 'bg-nexus-danger' : 'bg-nexus-accent')} />
            Model
            <span className="text-nexus-fg">{aiConfig.model}</span>
            {isDemo && <span className="text-nexus-warning">• demo</span>}
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}

export { NexusCoreHero }
