'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Activity,
  Zap,
  AlertTriangle,
  PlusCircle,
  RefreshCw,
  Rocket,
  Shield,
  Search,
  Filter,
  Trash2,
  Download,
  ChevronDown,
  BrainCircuit,
  Hammer,
  Terminal,
  AlertOctagon,
  Server,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { ActivityEvent, ActivityEventType } from '@/types'
import { ACTIVITY_TYPE_COLORS } from '@/types'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button, Input, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui'
import { ScrollArea } from '@/components/ui'
import { loadWorkspaceOverview } from '@/lib/workspace'
import { testConnection } from '@/ai/client'
import { nexusEvent } from '@/lib/telemetry'

const activityTypeIcons: Record<ActivityEventType, React.ComponentType<{ className?: string }>> = {
  analysis: Activity,
  optimization: Zap,
  detection: AlertTriangle,
  initialization: PlusCircle,
  sync: RefreshCw,
  deployment: Rocket,
  security: Shield,
  custom: Activity,
  ai: BrainCircuit,
  build: Hammer,
  command: Terminal,
  error: AlertOctagon,
  system: Server,
}

const statusDot: Record<NonNullable<ActivityEvent['status']>, string> = {
  success: 'bg-nexus-accent',
  error: 'bg-nexus-danger',
  info: 'bg-nexus-blue',
  pending: 'bg-nexus-warning animate-pulse',
}

const exportEvents = (events: ActivityEvent[]) => {
  const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `nexus-activity-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const ActivityStream = () => {
  const { activityEvents, clearActivityEvents } = useNexusStore()
  const [filterType, setFilterType] = React.useState<string>('all')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [autoScroll, setAutoScroll] = React.useState(true)
  const [scanning, setScanning] = React.useState(false)
  const [testing, setTesting] = React.useState(false)
  const scrollAreaRef = React.useRef<HTMLDivElement>(null)

  const filteredEvents = React.useMemo(() => {
    return activityEvents.filter(event => {
      const matchesType = filterType === 'all' || event.type === filterType
      const matchesSearch = event.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (event.metadata?.project as string)?.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesType && matchesSearch
    })
  }, [activityEvents, filterType, searchQuery])

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return date.toLocaleDateString()
  }

  const handleScan = async () => {
    setScanning(true)
    nexusEvent({ type: 'system', message: 'Workspace scan initiated', status: 'pending', level: 'info', source: 'SCAN' })
    try {
      const { data, source } = await loadWorkspaceOverview()
      nexusEvent({
        type: 'analysis',
        message: source === 'live'
          ? `Workspace scanned — ${data.counts.files} files, ${Object.keys(data.counts.byLanguage).length} languages, health ${data.health.score}/100`
          : 'Workspace scan completed — workspace API unavailable (demo data)',
        status: 'success',
        level: 'success',
        source: 'SCAN',
        metadata: { files: data.counts.files, source },
      })
    } catch {
      nexusEvent({ type: 'error', message: 'Workspace scan failed', status: 'error', level: 'error', source: 'SCAN' })
    } finally {
      setScanning(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    try {
      const { result, route } = await testConnection(useNexusStore.getState().aiConfig)
      if (result.ok) {
        nexusEvent({
          type: 'ai',
          message: `Provider connection test — ${result.model} responded in ${result.latencyMs}ms (${route.toUpperCase()})`,
          status: 'success',
          level: 'success',
          source: 'AI',
          metadata: { latencyMs: result.latencyMs, model: result.model, route },
        })
      } else {
        nexusEvent({
          type: 'error',
          message: `Connection test failed — ${result.error?.message ?? 'unknown error'}`,
          status: 'error',
          level: 'error',
          source: 'AI',
          metadata: { code: result.error?.code },
        })
      }
    } finally {
      setTesting(false)
    }
  }

  React.useEffect(() => {
    if (autoScroll && scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [filteredEvents.length, autoScroll, activityEvents.length])

  return (
    <div className="space-y-6 animate-in animate-slide-up">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">Activity Stream</h1>
          <p className="text-nexus-fg-secondary mt-1">Events generated by real NEXUS operations</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nexus-fg-muted" />
            <Input
              placeholder="Filter activity..."
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              className="pl-10 w-56 h-10"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" className="h-10">
                <Filter className="w-4 h-4 mr-2" />
                Filter: {filterType === 'all' ? 'All' : filterType}
                <ChevronDown className="w-4 h-4 ml-2" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 max-h-72 overflow-y-auto">
              <DropdownMenuLabel>Event Types</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setFilterType('all')}>All Events</DropdownMenuItem>
              <DropdownMenuSeparator />
              {(['ai', 'analysis', 'build', 'command', 'system', 'deployment', 'security', 'optimization', 'detection', 'initialization', 'sync', 'error', 'custom'] as ActivityEventType[]).map((t) => (
                <DropdownMenuItem key={t} onSelect={() => setFilterType(t)} className="capitalize">{t}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="sm" className="h-10" onClick={() => clearActivityEvents()}>
            <Trash2 className="w-4 h-4 mr-2" />
            Clear
          </Button>
          <Button variant="ghost" size="sm" className="h-10" onClick={() => exportEvents(activityEvents)}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="grid grid-cols-1 lg:grid-cols-4 gap-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-3"
        >
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Live Event Feed</CardTitle>
                  <CardDescription>{filteredEvents.length} events • {activityEvents.length} total</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success" dot className="text-xs">Live</Badge>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoScroll}
                      onChange={(e) => setAutoScroll(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 bg-nexus-border peer-focus:ring-2 peer-focus:ring-nexus-accent rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-nexus-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-nexus-accent"></div>
                    <span className="ml-2 text-sm text-nexus-fg-secondary">Auto-scroll</span>
                  </label>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea ref={scrollAreaRef} className="h-[600px]">
                <div className="p-4 space-y-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {filteredEvents.map((event: ActivityEvent, index: number) => (
                      <ActivityEventItem
                        key={event.id}
                        event={event}
                        index={index}
                        formatTime={formatTime}
                      />
                    ))}
                  </AnimatePresence>
                  {filteredEvents.length === 0 && (
                    <div className="text-center py-12">
                      <Activity className="w-12 h-12 mx-auto text-nexus-fg-muted/50 mb-4" />
                      <p className="text-nexus-fg-secondary">No activity matches your filters</p>
                      <p className="text-sm text-nexus-fg-muted mt-1">Trigger an action — ask the AI core, scan the workspace, or run a build.</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Event Statistics</CardTitle>
              <CardDescription>Breakdown by event type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {(Object.keys(activityTypeIcons) as ActivityEventType[]).map((type) => {
                  const count = activityEvents.filter(e => e.type === type).length
                  const color = ACTIVITY_TYPE_COLORS[type]
                  const IconComponent = activityTypeIcons[type]
                  return (
                    <motion.div
                      key={type}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 }}
                      className="flex items-center gap-3 p-3 rounded-xl glass-hover group"
                    >
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${color}22`, color }}>
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-nexus-fg capitalize">{type}</span>
                          <span className="font-mono text-nexus-fg">{count}</span>
                        </div>
                        <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden mt-1">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(count / Math.max(activityEvents.length, 1)) * 100}%` }}
                            className="h-full rounded-full"
                            style={{ background: color }}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Operations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="secondary" className="w-full justify-start" onClick={handleScan} disabled={scanning}>
                <Search className="w-4 h-4 mr-2" />
                {scanning ? 'Scanning workspace…' : 'Scan Workspace'}
              </Button>
              <Button variant="secondary" className="w-full justify-start" onClick={handleTest} disabled={testing}>
                <BrainCircuit className="w-4 h-4 mr-2" />
                {testing ? 'Testing connection…' : 'Test AI Connection'}
              </Button>
              <Button variant="ghost" className="w-full justify-start" onClick={() => exportEvents(activityEvents)}>
                <Download className="w-4 h-4 mr-2" />
                Export JSON
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  )
}

const ActivityEventItem = ({ event, index, formatTime }: { event: ActivityEvent; index: number; formatTime: (ts: number) => string }) => {
  const Icon = activityTypeIcons[event.type] ?? Activity
  const color = ACTIVITY_TYPE_COLORS[event.type]

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ delay: Math.min(index * 0.02, 0.3) }}
      className="flex items-start gap-3 p-3 rounded-xl glass-hover group relative overflow-hidden"
      style={{ borderLeft: `3px solid ${color}` }}
    >
      <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${color}22`, color }}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-nexus-fg">{event.message}</p>
        <div className="flex items-center gap-3 mt-2">
          {event.status && (
            <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', statusDot[event.status])} title={event.status} />
          )}
          {typeof event.metadata?.project === 'string' && (
            <Badge variant="accent" className="text-xs">
              {event.metadata.project}
            </Badge>
          )}
          {typeof event.metadata?.model === 'string' && (
            <span className="text-[10px] font-mono text-nexus-fg-muted">{event.metadata.model}</span>
          )}
          <span className="text-xs text-nexus-fg-muted font-mono">{formatTime(event.timestamp)}</span>
          <Badge variant="default" className="text-[10px] capitalize">{event.type}</Badge>
        </div>
      </div>
    </motion.div>
  )
}

export { ActivityStream }
