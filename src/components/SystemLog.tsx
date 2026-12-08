'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { Terminal, Trash2, Pause, Play, ChevronDown } from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import type { SystemLogLevel } from '@/types'
import { cn } from '@/lib/utils'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button, CornerMarks, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui'

const levelColor: Record<SystemLogLevel, string> = {
  info: 'text-nexus-blue',
  success: 'text-nexus-accent',
  warn: 'text-nexus-warning',
  error: 'text-nexus-danger',
}

const levelTag: Record<SystemLogLevel, string> = {
  info: 'INFO',
  success: 'OK',
  warn: 'WARN',
  error: 'ERR ',
}

const formatClock = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

const SystemLog = () => {
  const systemLog = useNexusStore((s) => s.systemLog)
  const clearLog = useNexusStore((s) => s.clearLog)
  const [filter, setFilter] = React.useState<'all' | SystemLogLevel>('all')
  const [paused, setPaused] = React.useState(false)
  const scrollRef = React.useRef<HTMLDivElement>(null)

  const filtered = React.useMemo(
    () => (filter === 'all' ? systemLog : systemLog.filter((e) => e.level === filter)),
    [systemLog, filter]
  )

  React.useEffect(() => {
    if (!paused && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [filtered.length, paused])

  const counts = React.useMemo(() => ({
    total: systemLog.length,
    error: systemLog.filter((e) => e.level === 'error').length,
    warn: systemLog.filter((e) => e.level === 'warn').length,
  }), [systemLog])

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-nexus-danger/10 text-nexus-danger flex items-center justify-center">
              <Terminal className="w-4.5 h-4.5" />
            </div>
            <div>
              <CardTitle className="font-mono">NEXUS SYSTEM LOG</CardTitle>
              <CardDescription className="font-mono text-[11px]">
                {counts.total} entries • {counts.error} errors • {counts.warn} warnings
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" className="font-mono text-[11px]">
                  LEVEL: {filter.toUpperCase()}
                  <ChevronDown className="w-3 h-3 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onSelect={() => setFilter('all')}>ALL</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setFilter('info')}>INFO</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setFilter('success')}>OK</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setFilter('warn')}>WARN</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setFilter('error')}>ERROR</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="secondary" size="sm" onClick={() => setPaused((v) => !v)} aria-label={paused ? 'Resume log' : 'Pause log'}>
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={clearLog} aria-label="Clear log">
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="relative">
          <CornerMarks color="border-nexus-accent/20" size={10} />
          <div
            ref={scrollRef}
            className="h-[300px] overflow-y-auto scrollbar-hide bg-nexus-bg-secondary/70 px-4 py-3 font-mono text-[11.5px] leading-[1.8]"
          >
            {filtered.length === 0 && (
              <div className="text-nexus-fg-muted py-8 text-center">
                <span className="text-nexus-accent">&gt;</span> log buffer empty
              </div>
            )}
            {filtered.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex gap-2 hover:bg-nexus-bg-tertiary/50 rounded px-1 -mx-1"
              >
                <span className="text-nexus-fg-muted flex-shrink-0">[{formatClock(entry.timestamp)}]</span>
                <span className={cn('flex-shrink-0 font-semibold', levelColor[entry.level])}>[{levelTag[entry.level]}]</span>
                {entry.source && <span className="text-nexus-purple flex-shrink-0">[{entry.source}]</span>}
                <span className={cn('break-all', entry.level === 'error' ? 'text-nexus-danger' : entry.level === 'warn' ? 'text-nexus-warning' : 'text-nexus-fg-secondary')}>
                  {entry.message}
                </span>
              </motion.div>
            ))}
            {!paused && (
              <div className="flex items-center gap-1 text-nexus-accent">
                <span className="animate-pulse">▊</span>
                <span className="text-nexus-fg-muted">awaiting next event…</span>
              </div>
            )}
          </div>
          {/* Scanline animation */}
          <div className="log-scanline pointer-events-none absolute inset-x-0 top-0 h-full opacity-40" />
        </div>
        <div className="px-4 py-2 border-t border-nexus-border flex items-center gap-2 text-[10px] font-mono text-nexus-fg-muted">
          <Badge variant="default" className="text-[9px] font-mono">DIAGNOSTIC CONSOLE</Badge>
          {paused ? <Badge variant="warning" className="text-[9px] font-mono">PAUSED</Badge> : <Badge variant="success" className="text-[9px] font-mono">STREAMING</Badge>}
          <span className="ml-auto">NEXUS v1.0.0 • log retention {systemLog.length}/250</span>
        </div>
      </CardContent>
    </Card>
  )
}

export { SystemLog }
