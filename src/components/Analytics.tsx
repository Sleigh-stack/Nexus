'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import {
  Activity,
  Rocket,
  Brain,
  CheckCircle2,
  TrendingUp,
  Layers,
  ArrowUpRight,
} from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import { runAIAction } from '@/lib/aiActions'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button } from '@/components/ui'
import { AnimatedNumber } from '@/components/ui/motion'
import { cn } from '@/lib/utils'

type Range = '7d' | '30d' | '90d'

const rangeOptions: { id: Range; label: string }[] = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
]

// Deterministic pseudo-random generator so data is stable across renders
function seededRandom(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

function generateSeries(range: Range) {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
  const rand = seededRandom(days * 7919 + 13)
  const now = Date.now()
  const dayMs = 86400000

  const codingActivity = Array.from({ length: days }, (_, i) => {
    const base = 60 + rand() * 80
    const weekend = new Date(now - (days - 1 - i) * dayMs).getDay()
    const dip = weekend === 0 || weekend === 6 ? 0.45 : 1
    const trend = 1 + (i / days) * 0.5
    return {
      label: new Date(now - (days - 1 - i) * dayMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      events: Math.round(base * dip * trend),
      ai: Math.round(base * 0.55 * dip * trend),
      commits: Math.round(base * 0.3 * dip * trend),
    }
  })

  const deployments = Array.from({ length: Math.max(6, Math.round(days / 5)) }, (_, i) => ({
    label: `W${i + 1}`,
    production: Math.round(4 + rand() * 12),
    staging: Math.round(8 + rand() * 16),
  }))

  const projectStatus = [
    { name: 'Active', value: 3, color: '#00d4aa' },
    { name: 'Beta', value: 1, color: '#a855f7' },
    { name: 'Maintenance', value: 1, color: '#f59e0b' },
    { name: 'Archived', value: 1, color: '#71717a' },
  ]

  const aiUsage = Array.from({ length: 24 }, (_, i) => ({
    hour: `${String(i).padStart(2, '0')}:00`,
    queries: Math.round(rand() * 40 + (i >= 9 && i <= 18 ? 60 : 15)),
    tokens: Math.round(rand() * 25 + (i >= 9 && i <= 18 ? 40 : 8)),
  }))

  return { codingActivity, deployments, projectStatus, aiUsage }
}

const statCards = [
  { id: 'events', title: 'Total Events', value: 128.4, format: (n: number) => `${n.toFixed(1)}K`, change: '+12.3%', icon: Activity, color: '#3b82f6', positive: true },
  { id: 'deploys', title: 'Deployments', value: 589, format: (n: number) => String(Math.round(n)), change: '+8.1%', icon: Rocket, color: '#00d4aa', positive: true },
  { id: 'ai', title: 'AI Queries', value: 12.4, format: (n: number) => `${n.toFixed(1)}K`, change: '+21.4%', icon: Brain, color: '#a855f7', positive: true },
  { id: 'success', title: 'Success Rate', value: 98.2, format: (n: number) => `${n.toFixed(1)}%`, change: '+0.4%', icon: CheckCircle2, color: '#f59e0b', positive: true },
]

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-strong border border-nexus-border rounded-xl px-3 py-2 shadow-glow-lg">
      {label && <div className="text-xs font-mono text-nexus-fg-muted mb-1">{label}</div>}
      {payload.map((entry: any) => (
        <div key={entry.dataKey} className="flex items-center gap-2 text-sm">
          <span className="w-2 h-2 rounded-full" style={{ background: entry.color ?? entry.fill }} />
          <span className="text-nexus-fg-secondary capitalize">{entry.name}:</span>
          <span className="font-mono text-nexus-fg">{entry.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  )
}

const Analytics = () => {
  const [range, setRange] = React.useState<Range>('30d')
  const data = React.useMemo(() => generateSeries(range), [range])
  const projects = useNexusStore((s) => s.projects)
  const theme = useNexusStore((s) => s.theme)

  // Chart chrome follows the active theme (recharts needs concrete values).
  const isLight = theme === 'light'
  const chart = React.useMemo(
    () => ({
      tick: isLight ? '#64748b' : '#71717a',
      axis: isLight ? '#cbd5e1' : '#1e1e2e',
      grid: isLight ? 'rgba(100,116,139,0.14)' : 'rgba(30,30,46,0.6)',
      legend: isLight ? '#64748b' : '#a1a1aa',
    }),
    [isLight]
  )

  const statusCounts = React.useMemo(() => {
    const counts: Record<string, number> = {}
    projects.forEach((p) => { counts[p.status] = (counts[p.status] ?? 0) + 1 })
    return counts
  }, [projects])

  const insights = React.useMemo(() => [
    { id: '1', label: 'Peak AI activity', value: '14:00 – 17:00', detail: 'Highest query volume window', trend: 'up', color: '#00d4aa' },
    { id: '2', label: 'Deployment cadence', value: '2.4 / day', detail: 'Across all environments', trend: 'up', color: '#3b82f6' },
    { id: '3', label: 'Cache hit ratio', value: '94.7%', detail: '+3.2% vs last period', trend: 'up', color: '#a855f7' },
    { id: '4', label: 'Median latency', value: '38ms', detail: 'p95 at 91ms', trend: 'down', color: '#f59e0b' },
  ], [])

  return (
    <div className="space-y-6 animate-in animate-slide-up">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">Analytics</h1>
          <p className="text-nexus-fg-secondary mt-1">Performance, activity and AI usage insights</p>
        </div>
        <div className="flex items-center gap-1 bg-nexus-bg-secondary border border-nexus-border rounded-xl p-1">
          {rangeOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setRange(opt.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200',
                range === opt.id
                  ? 'bg-nexus-accent/15 text-nexus-accent border border-nexus-accent/30'
                  : 'text-nexus-fg-secondary hover:text-nexus-fg'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
          >
            <Card hover className="relative overflow-hidden">
              <div
                className="absolute inset-0"
                style={{ background: `radial-gradient(ellipse at top right, ${stat.color}1f, transparent 70%)` }}
              />
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: `${stat.color}22`, color: stat.color }}
                  >
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <Badge variant="success" className="text-xs">
                    <ArrowUpRight className="w-3 h-3" />
                    {stat.change}
                  </Badge>
                </div>
                <div className="text-3xl font-bold text-nexus-fg font-mono">
                  <AnimatedNumber value={stat.value} format={stat.format} />
                </div>
                <div className="text-sm text-nexus-fg-muted mt-1">{stat.title}</div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coding activity */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>AI Coding Activity</CardTitle>
                  <CardDescription>Events generated by NEXUS agents over time</CardDescription>
                </div>
                <Badge variant="accent" dot>Live</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.codingActivity} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradEvents" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00d4aa" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#00d4aa" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="gradAI" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: chart.tick, fontSize: 11 }}
                      axisLine={{ stroke: chart.axis }}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fill: chart.tick, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="events"
                      name="Events"
                      stroke="#00d4aa"
                      strokeWidth={2}
                      fill="url(#gradEvents)"
                      dot={false}
                      activeDot={{ r: 4, fill: '#00d4aa', strokeWidth: 0 }}
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="ai"
                      name="AI Queries"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#gradAI)"
                      dot={false}
                      activeDot={{ r: 4, fill: '#3b82f6', strokeWidth: 0 }}
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 12, color: chart.legend }}
                      iconType="circle"
                      iconSize={8}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Project status */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Portfolio Mix</CardTitle>
              <CardDescription>Projects by status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.projectStatus}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      strokeWidth={0}
                    >
                      {data.projectStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-2">
                {data.projectStatus.map((entry) => (
                  <div key={entry.name} className="flex items-center gap-2 text-sm">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: entry.color }} />
                    <span className="text-nexus-fg-secondary flex-1">{entry.name}</span>
                    <span className="font-mono text-nexus-fg">{statusCounts[entry.name.toLowerCase()] ?? entry.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Deployments */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="lg:col-span-2"
        >
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Deployment Frequency</CardTitle>
                  <CardDescription>Production vs staging releases per week</CardDescription>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => runAIAction('Trigger deploy', {
                    message: 'Deployment pipeline initiated for production edge nodes.',
                    type: 'deployment',
                  })}
                >
                  <Rocket className="w-4 h-4" />
                  Trigger Deploy
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.deployments} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: chart.tick, fontSize: 11 }} axisLine={{ stroke: chart.axis }} tickLine={false} />
                    <YAxis tick={{ fill: chart.tick, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,212,170,0.05)' }} />
                    <Legend wrapperStyle={{ fontSize: 12, color: chart.legend }} iconType="circle" iconSize={8} />
                    <Bar dataKey="production" name="Production" fill="#00d4aa" radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={900} animationEasing="ease-out" />
                    <Bar dataKey="staging" name="Staging" fill="#a855f7" radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={900} animationEasing="ease-out" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* AI usage hourly */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle>AI Usage by Hour</CardTitle>
              <CardDescription>Query volume across the day</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.aiUsage} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradQueries" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a855f7" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#a855f7" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                    <XAxis
                      dataKey="hour"
                      tick={{ fill: chart.tick, fontSize: 10 }}
                      axisLine={{ stroke: chart.axis }}
                      tickLine={false}
                      interval={5}
                    />
                    <YAxis tick={{ fill: chart.tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="queries"
                      name="Queries"
                      stroke="#a855f7"
                      strokeWidth={2}
                      fill="url(#gradQueries)"
                      dot={false}
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>NEXUS Insights</CardTitle>
                <CardDescription>Automated findings from the analysis engine</CardDescription>
              </div>
              <Badge variant="info">
                <TrendingUp className="w-3 h-3" />
                Auto-generated
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {insights.map((insight, i) => (
                <motion.div
                  key={insight.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.55 + i * 0.05 }}
                  className="p-4 rounded-xl glass-hover"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Layers className="w-4 h-4" style={{ color: insight.color }} />
                    <span className="text-xs text-nexus-fg-muted uppercase tracking-wider">{insight.label}</span>
                  </div>
                  <div className="text-xl font-bold font-mono text-nexus-fg">{insight.value}</div>
                  <div className="text-xs text-nexus-fg-muted mt-1">{insight.detail}</div>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

export { Analytics }
