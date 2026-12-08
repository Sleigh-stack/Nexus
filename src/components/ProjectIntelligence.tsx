'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderGit,
  FileCode2,
  RefreshCw,
  GitBranch,
  Package,
  HeartPulse,
  Clock,
  Hammer,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { WorkspaceOverview } from '@/types'
import { loadWorkspaceOverview, runWorkspaceBuild, type BuildStreamHandlers } from '@/lib/workspace'
import { logScanCompleted, logBuildStarted, logBuildResult, nexusEvent } from '@/lib/telemetry'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button } from '@/components/ui'

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3b82f6',
  JavaScript: '#f59e0b',
  JSON: '#a1a1aa',
  CSS: '#a855f7',
  HTML: '#ef4444',
  Markdown: '#22c55e',
  Python: '#ec4899',
  Rust: '#00d4aa',
  Go: '#3b82f6',
  Shell: '#84cc16',
  SQL: '#06b6d4',
}

const formatBytes = (b: number) => {
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`
  if (b >= 1024) return `${Math.round(b / 1024)} KB`
  return `${b} B`
}

const formatWhen = (ts: number) => {
  const diff = Date.now() - ts
  if (diff < 60000) return 'just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return new Date(ts).toLocaleDateString()
}

const ProjectIntelligence = () => {
  const addToast = useNexusStore((s) => s.addToast)
  const [overview, setOverview] = React.useState<WorkspaceOverview | null>(null)
  const [source, setSource] = React.useState<'live' | 'demo'>('demo')
  const [loading, setLoading] = React.useState(true)
  const [building, setBuilding] = React.useState(false)
  const [buildOpen, setBuildOpen] = React.useState(false)
  const [buildLines, setBuildLines] = React.useState<string[]>([])
  const buildScrollRef = React.useRef<HTMLDivElement>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    const { data, source } = await loadWorkspaceOverview()
    setOverview(data)
    setSource(source)
    setLoading(false)
    return { data, source }
  }, [])

  React.useEffect(() => {
    void load().then(({ data, source }) => {
      logScanCompleted(
        source === 'live'
          ? `${data.counts.files} files • ${Object.keys(data.counts.byLanguage).length} languages • health ${data.health.score}/100`
          : 'workspace API unavailable (demo)',
        { files: data.counts.files, source }
      )
    })
  }, [load])

  React.useEffect(() => {
    if (buildOpen && buildScrollRef.current) {
      buildScrollRef.current.scrollTop = buildScrollRef.current.scrollHeight
    }
  }, [buildLines, buildOpen])

  const handleRefresh = () => {
    void load().then(({ data, source }) => {
      nexusEvent({ type: 'system', message: `Workspace rescan — ${data.counts.files} files (${source})`, status: 'success', level: 'success', source: 'SCAN' })
    })
  }

  const handleBuild = () => {
    if (building) return
    setBuilding(true)
    setBuildOpen(true)
    setBuildLines([])
    logBuildStarted()
    const handlers: BuildStreamHandlers = {
      onLine: (line) => setBuildLines((prev) => [...prev.slice(-119), line]),
      onDone: (result) => {
        setBuilding(false)
        logBuildResult(result.success, result.durationMs)
        addToast({
          type: result.success ? 'success' : 'error',
          title: result.success ? 'Build passed' : 'Build failed',
          message: result.success ? `Completed in ${Math.round(result.durationMs / 1000)}s` : `Exited with code ${result.exitCode}`,
        })
        void load()
      },
      onError: (message) => {
        setBuilding(false)
        nexusEvent({ type: 'build', message: `Build error — ${message}`, status: 'error', level: 'error', source: 'BUILD' })
        addToast({ type: 'error', title: 'Build failed to start', message })
      },
    }
    void runWorkspaceBuild(handlers)
  }

  const langs = overview ? Object.entries(overview.counts.byLanguage).sort((a, b) => b[1].lines - a[1].lines) : []
  const maxLangLines = langs[0]?.[1].lines ?? 1
  const depCount = (overview?.packageInfo?.dependencies ? Object.keys(overview.packageInfo.dependencies).length : 0)
    + (overview?.packageInfo?.devDependencies ? Object.keys(overview.packageInfo.devDependencies).length : 0)

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-nexus-blue/10 text-nexus-blue flex items-center justify-center">
              <FolderGit className="w-4.5 h-4.5" />
            </div>
            <div>
              <CardTitle>Workspace Intelligence</CardTitle>
              <CardDescription>
                Real scan of the project on disk{source === 'demo' ? ' — API unavailable, showing demo data' : ` — ${overview?.name ?? ''}`}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={source === 'live' ? 'success' : 'warning'} dot className="text-xs font-mono uppercase tracking-wider">
              {source === 'live' ? 'live scan' : 'simulated data'}
            </Badge>
            <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={loading} aria-label="Rescan workspace">
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {loading && !overview ? (
          <div className="py-16 text-center">
            <div className="w-8 h-8 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-nexus-fg-muted font-mono">SCANNING WORKSPACE…</p>
          </div>
        ) : overview ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Health + counts */}
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 text-nexus-accent" /> Health Score
                  </span>
                  <span className={cn('font-mono text-lg font-bold', overview.health.score >= 70 ? 'text-nexus-accent' : overview.health.score >= 40 ? 'text-nexus-warning' : 'text-nexus-danger')}>
                    {overview.health.score}
                  </span>
                </div>
                <div className="h-2 bg-nexus-bg-tertiary rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${overview.health.score}%` }}
                    className={cn('h-full rounded-full', overview.health.score >= 70 ? 'bg-nexus-accent' : overview.health.score >= 40 ? 'bg-nexus-warning' : 'bg-nexus-danger')}
                  />
                </div>
                <div className="mt-3 space-y-1">
                  {overview.health.notes.map((note) => (
                    <div key={note} className="flex items-start gap-1.5 text-[11px] text-nexus-fg-secondary">
                      <AlertTriangle className="w-3 h-3 text-nexus-warning mt-0.5 flex-shrink-0" />
                      {note}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <StatTile value={overview.counts.files} label="Files" />
                <StatTile value={overview.counts.dirs} label="Dirs" />
                <StatTile value={overview.counts.totalLines.toLocaleString()} label="Lines" />
              </div>

              <div>
                <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2 flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5" /> Languages
                </div>
                <div className="space-y-2">
                  {langs.slice(0, 6).map(([lang, info]) => (
                    <div key={lang}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-nexus-fg-secondary">{lang}</span>
                        <span className="font-mono text-nexus-fg-muted">{info.files} files • {info.lines.toLocaleString()} lines</span>
                      </div>
                      <div className="h-1.5 bg-nexus-bg-tertiary rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(info.lines / maxLangLines) * 100}%` }}
                          className="h-full rounded-full"
                          style={{ background: LANG_COLORS[lang] ?? '#3b82f6' }}
                        />
                      </div>
                    </div>
                  ))}
                  {langs.length === 0 && <p className="text-xs text-nexus-fg-muted">No source files detected</p>}
                </div>
              </div>
            </div>

            {/* Package + git */}
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50">
                <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" /> Package
                </div>
                {overview.packageInfo ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-nexus-fg-muted">Name</span><span className="font-mono text-nexus-fg">{overview.packageInfo.name ?? '—'}</span></div>
                    <div className="flex justify-between"><span className="text-nexus-fg-muted">Version</span><span className="font-mono text-nexus-fg">{overview.packageInfo.version ?? '—'}</span></div>
                    <div className="flex justify-between"><span className="text-nexus-fg-muted">Manager</span><span className="font-mono text-nexus-fg capitalize">{overview.packageInfo.packageManager ?? '—'}</span></div>
                    <div className="flex justify-between"><span className="text-nexus-fg-muted">Dependencies</span><span className="font-mono text-nexus-fg">{depCount}</span></div>
                    <div className="pt-2 border-t border-nexus-border/50">
                      <div className="text-[11px] text-nexus-fg-muted mb-1.5">Scripts</div>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(overview.packageInfo.scripts ?? {}).map(([name]) => (
                          <Badge key={name} variant="default" className="text-[10px] font-mono">{name}</Badge>
                        ))}
                        {!overview.packageInfo.scripts && <span className="text-xs text-nexus-fg-muted">none</span>}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-nexus-fg-muted">No package manifest detected{source === 'demo' ? ' (demo data)' : ''}</p>
                )}
              </div>

              <div className="p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50">
                <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5" /> Git
                </div>
                {overview.git.isRepo ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-nexus-fg-muted">Branch</span><span className="font-mono text-nexus-accent">{overview.git.branch}</span></div>
                    {overview.git.status && (
                      <div className="grid grid-cols-4 gap-2 text-center pt-1">
                        <GitStat value={overview.git.status.staged} label="staged" color="text-nexus-accent" />
                        <GitStat value={overview.git.status.modified} label="modified" color="text-nexus-warning" />
                        <GitStat value={overview.git.status.untracked} label="untracked" color="text-nexus-blue" />
                        <GitStat value={overview.git.status.ahead - overview.git.status.behind} label="ahead" color="text-nexus-purple" />
                      </div>
                    )}
                    {overview.git.lastCommit && (
                      <div className="pt-2 border-t border-nexus-border/50 text-xs">
                        <div className="font-mono text-nexus-fg truncate">{overview.git.lastCommit.hash} {overview.git.lastCommit.message}</div>
                        <div className="text-nexus-fg-muted mt-0.5">{overview.git.lastCommit.author} • {new Date(overview.git.lastCommit.date).toLocaleString()}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-nexus-fg-muted">Not a git repository{source === 'demo' ? ' (demo data)' : ''}</p>
                )}
              </div>

              <div className="p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50">
                <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Recent Files
                </div>
                <div className="space-y-1.5">
                  {overview.recentFiles.slice(0, 6).map((f) => (
                    <div key={f.path} className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-nexus-fg-secondary truncate">{f.path}</span>
                      <span className="text-nexus-fg-muted flex-shrink-0 text-[10px]">{formatBytes(f.size)} • {formatWhen(f.modifiedAt)}</span>
                    </div>
                  ))}
                  {overview.recentFiles.length === 0 && <p className="text-xs text-nexus-fg-muted">No files scanned</p>}
                </div>
              </div>
            </div>

            {/* Build status */}
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50">
                <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2 flex items-center gap-1.5">
                  <Hammer className="w-3.5 h-3.5" /> Build
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-nexus-fg-muted">Script</span>
                    <span className="font-mono text-nexus-fg">{overview.health.buildScript ? 'npm run build' : 'not configured'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-nexus-fg-muted">Output</span>
                    <span className="font-mono text-nexus-fg">{overview.health.distExists ? 'dist/ exists' : 'no dist/'}</span>
                  </div>
                  {overview.health.distModifiedAt && (
                    <div className="flex justify-between items-center">
                      <span className="text-nexus-fg-muted">Built</span>
                      <span className="font-mono text-nexus-fg">{formatWhen(overview.health.distModifiedAt)}</span>
                    </div>
                  )}
                  {overview.health.lastBuild && (
                    <div className="flex justify-between items-center">
                      <span className="text-nexus-fg-muted">Last run</span>
                      <span className={cn('font-mono flex items-center gap-1.5', overview.health.lastBuild.success ? 'text-nexus-accent' : 'text-nexus-danger')}>
                        {overview.health.lastBuild.success ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {overview.health.lastBuild.success ? 'passed' : 'failed'} • {Math.round(overview.health.lastBuild.durationMs / 1000)}s
                      </span>
                    </div>
                  )}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full mt-3"
                  onClick={handleBuild}
                  disabled={building || source === 'demo'}
                >
                  {building ? (
                    <><span className="w-3.5 h-3.5 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin" /> Building…</>
                  ) : (
                    <><Hammer className="w-3.5 h-3.5" /> Run Build</>
                  )}
                </Button>
                {source === 'demo' && (
                  <p className="text-[10px] text-nexus-fg-muted mt-2">Build requires the workspace API (dev server).</p>
                )}
              </div>

              <AnimatePresence>
                {buildOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="rounded-xl border border-nexus-border bg-nexus-bg-secondary/80 overflow-hidden">
                      <button
                        onClick={() => setBuildOpen((v) => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 text-[10px] font-mono uppercase tracking-widest text-nexus-fg-muted hover:text-nexus-fg"
                      >
                        BUILD OUTPUT
                        {buildOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <div ref={buildScrollRef} className="h-48 overflow-y-auto scrollbar-hide px-3 pb-3 font-mono text-[10.5px] leading-relaxed text-nexus-fg-secondary whitespace-pre-wrap break-all">
                        {buildLines.length === 0 && !building && <span className="text-nexus-fg-muted">— no build output yet —</span>}
                        {buildLines.map((line, i) => (
                          <div key={i} className={cn(line.toLowerCase().includes('error') || line.toLowerCase().includes('failed') ? 'text-nexus-danger' : line.toLowerCase().includes('built') ? 'text-nexus-accent' : '')}>
                            {line || '\u00A0'}
                          </div>
                        ))}
                        {building && <div className="text-nexus-accent animate-pulse">▊</div>}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : null}
        {overview && (
          <p className="text-[10px] font-mono text-nexus-fg-muted mt-4">{overview.limits.note}</p>
        )}
      </CardContent>
    </Card>
  )
}

const StatTile = ({ value, label }: { value: number | string; label: string }) => (
  <div className="p-2.5 rounded-xl border border-nexus-border bg-nexus-bg-secondary/50 text-center">
    <div className="font-mono text-lg font-bold text-nexus-fg">{value}</div>
    <div className="text-[10px] font-mono uppercase tracking-wider text-nexus-fg-muted">{label}</div>
  </div>
)

const GitStat = ({ value, label, color }: { value: number; label: string; color: string }) => (
  <div className="rounded-lg bg-nexus-bg-tertiary/50 py-1.5">
    <div className={cn('font-mono font-bold', color)}>{value}</div>
    <div className="text-[9px] font-mono uppercase tracking-wider text-nexus-fg-muted">{label}</div>
  </div>
)

export { ProjectIntelligence }
