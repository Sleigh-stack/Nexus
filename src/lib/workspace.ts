import type { WorkspaceOverview } from '@/types'

export interface WorkspaceLoad {
  data: WorkspaceOverview
  source: 'live' | 'demo'
}

export interface BuildStreamHandlers {
  onLine: (line: string) => void
  onDone: (result: { success: boolean; durationMs: number; exitCode: number | null }) => void
  onError: (message: string) => void
}

function demoOverview(): WorkspaceOverview {
  return {
    name: 'NEXUS (no workspace API)',
    root: '—',
    scannedAt: Date.now(),
    simulated: true,
    counts: { files: 0, dirs: 0, totalLines: 0, byExtension: {}, byLanguage: {} },
    packageInfo: null,
    git: { isRepo: false },
    recentFiles: [],
    health: {
      buildScript: false,
      distExists: false,
      lastBuild: null,
      score: 0,
      notes: ['Workspace API unavailable — this deployment has no server-side access to the project files.'],
    },
    limits: { note: 'DEMO DATA — connect through the NEXUS dev server (npm run dev) to scan the real workspace.' },
  }
}

function demoTree() {
  return {
    simulated: true,
    tree: [
      { name: 'src', type: 'dir', children: [{ name: 'components', type: 'dir', children: [{ name: 'AIConsole.tsx', type: 'file', size: 0 }] }] },
      { name: 'package.json', type: 'file', size: 0 },
    ],
    truncated: false,
    note: 'DEMO DATA — the real project structure is available when running through the NEXUS dev server.',
  }
}

export async function loadWorkspaceOverview(): Promise<WorkspaceLoad> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch('/api/workspace/overview', { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as WorkspaceOverview
    return { data, source: 'live' }
  } catch {
    return { data: demoOverview(), source: 'demo' }
  } finally {
    clearTimeout(timer)
  }
}

export async function loadWorkspaceStructure(): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch('/api/workspace/structure', { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch {
    return demoTree()
  } finally {
    clearTimeout(timer)
  }
}

export async function runWorkspaceBuild(handlers: BuildStreamHandlers): Promise<void> {
  const controller = new AbortController()
  try {
    const res = await fetch('/api/workspace/build', { method: 'POST', signal: controller.signal })
    if (!res.ok || !res.body) {
      handlers.onError(`Build API error (HTTP ${res.status})`)
      return
    }
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let idx: number
      while ((idx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, '')
        buffer = buffer.slice(idx + 1)
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (!payload) continue
        let evt: { line?: string; done?: boolean; success?: boolean; durationMs?: number; exitCode?: number | null; error?: string }
        try {
          evt = JSON.parse(payload)
        } catch {
          continue
        }
        if (evt.line) handlers.onLine(evt.line)
        if (evt.done) {
          handlers.onDone({ success: evt.success ?? false, durationMs: evt.durationMs ?? 0, exitCode: evt.exitCode ?? null })
          return
        }
        if (evt.error) handlers.onError(evt.error)
      }
    }
    handlers.onError('Build stream ended unexpectedly')
  } catch (err) {
    handlers.onError(`Build failed to start: ${err instanceof Error ? err.message : String(err)}`)
  }
}
