import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fsp from 'fs/promises'
import fs from 'fs'
import { execFile, spawn } from 'child_process'
import type { IncomingMessage, ServerResponse } from 'http'
import { createOpenAICompatibleProvider } from './src/ai/providers.ts'
import type { ProviderMessage } from './src/ai/types.ts'
import type { AIConfig, ProviderKind, WorkspaceOverview } from './src/types/index.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), 'NEXUS_') }

  const plugin: Plugin = {
    name: 'nexus-server',
    configResolved() {
      /* env already captured */
    },
    configureServer(server) {
      server.middlewares.use(apiMiddleware(env))
    },
    configurePreviewServer(server) {
      server.middlewares.use(apiMiddleware(env))
    },
  }

  return {
    plugins: [react(), plugin],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (!id.includes('node_modules')) return
            if (
              id.includes('/three/') ||
              id.includes('three-stdlib') ||
              id.includes('@react-three') ||
              id.includes('@use-gesture') ||
              id.includes('maath')
            ) {
              return 'three-vendor'
            }
            if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
              return 'charts'
            }
            if (
              id.includes('/react/') ||
              id.includes('framer-motion') ||
              id.includes('zustand') ||
              id.includes('/scheduler/') ||
              id.includes('react-markdown') ||
              id.includes('remark-') ||
              id.includes('rehype-') ||
              id.includes('unified') ||
              id.includes('micromark') ||
              id.includes('hast') ||
              id.includes('lowlight') ||
              id.includes('highlight.js') ||
              id.includes('mdast')
            ) {
              return 'react-vendor'
            }
          },
        },
      },
    },
  }
})

/* ------------------------------------------------------------------ */
/* NEXUS server-side API (dev + preview)                              */
/* ------------------------------------------------------------------ */

interface ServerAIEnv {
  provider: Exclude<ProviderKind, 'demo'>
  baseUrl: string
  apiKey: string
  model: string
  configured: boolean
}

function resolveServerAIEnv(env: Record<string, string | undefined>): ServerAIEnv {
  const raw = (env.NEXUS_AI_PROVIDER as ProviderKind) || 'openai'
  const provider: Exclude<ProviderKind, 'demo'> = raw === 'openrouter' || raw === 'local' ? raw : 'openai'
  const baseUrl = env.NEXUS_AI_BASE_URL ?? ''
  const apiKey = env.NEXUS_AI_API_KEY ?? ''
  const model = env.NEXUS_AI_MODEL ?? ''
  const configured = Boolean(apiKey && baseUrl && model)
  return { provider, baseUrl, apiKey, model, configured }
}

function serverAIConfig(env: ServerAIEnv, overrides: Partial<AIConfig> = {}): AIConfig {
  return {
    provider: env.provider,
    baseUrl: env.baseUrl,
    apiKey: env.apiKey,
    model: env.model,
    temperature: 0.7,
    maxTokens: 2048,
    ...overrides,
  }
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = ''
    req.on('data', (chunk: Buffer) => {
      data += chunk.toString()
      if (data.length > 2_000_000) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'))
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })
}

function sendJSON(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

function sendSSE(res: ServerResponse) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
}

function safeWrite(res: ServerResponse, chunk: string) {
  try {
    res.write(chunk)
  } catch {
    /* client gone */
  }
}

async function handleAIChat(req: IncomingMessage, res: ServerResponse, env: ServerAIEnv) {
  const body = await readBody(req)
  const rawMessages = Array.isArray(body.messages) ? body.messages : []
  const messages: ProviderMessage[] = rawMessages
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof (m as Record<string, unknown>).content === 'string'))
    .map((m) => ({
      role: m.role === 'system' || m.role === 'assistant' ? m.role : 'user',
      content: String(m.content),
    }))
  if (messages.length === 0) {
    sendJSON(res, 400, { error: { code: 'server', message: 'No messages provided to the relay.' } })
    return
  }

  const config = serverAIConfig(env, {
    model: typeof body.model === 'string' && body.model ? body.model : env.model,
    temperature: typeof body.temperature === 'number' ? body.temperature : 0.7,
    maxTokens: typeof body.maxTokens === 'number' ? body.maxTokens : 2048,
  })

  const controller = new AbortController()
  req.on('close', () => controller.abort())

  const provider = createOpenAICompatibleProvider(env.provider)
  sendSSE(res)
  await provider.streamChat({
    config,
    messages,
    signal: controller.signal,
    callbacks: {
      onToken: (d) => safeWrite(res, `data: ${JSON.stringify({ delta: d })}\n\n`),
      onDone: (m) => {
        safeWrite(res, `data: ${JSON.stringify({ done: true, model: m.model })}\n\n`)
        res.end()
      },
      onError: (e) => {
        safeWrite(res, `data: ${JSON.stringify({ error: { code: e.code, message: e.message } })}\n\n`)
        res.end()
      },
    },
    onFirstToken: () => safeWrite(res, `data: ${JSON.stringify({ firstToken: true })}\n\n`),
  })
}

async function handleAITest(req: IncomingMessage, res: ServerResponse, env: ServerAIEnv) {
  const body = await readBody(req)
  const config = serverAIConfig(env, { model: typeof body.model === 'string' && body.model ? body.model : env.model })
  const provider = createOpenAICompatibleProvider(env.provider)
  const result = await provider.test(config, new AbortController().signal)
  if (result.ok) {
    sendJSON(res, 200, { ok: true, latencyMs: result.latencyMs, model: result.model })
  } else {
    sendJSON(res, 200, { ok: false, error: { code: result.error?.code, message: result.error?.message } })
  }
}

/* ------------------------------------------------------------------ */
/* Workspace inspection (read-only) + build trigger                   */
/* ------------------------------------------------------------------ */

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', '.next', '.vite', '.turbo', 'coverage', '.cache', '.parcel-cache', '.output'])
const MAX_FILES = 4000
const MAX_DEPTH = 8
const MAX_FILE_BYTES = 256 * 1024

function languageFor(ext: string): string | null {
  switch (ext) {
    case '.ts': case '.tsx': case '.mts': return 'TypeScript'
    case '.js': case '.jsx': case '.mjs': case '.cjs': return 'JavaScript'
    case '.json': return 'JSON'
    case '.css': return 'CSS'
    case '.scss': case '.sass': return 'SCSS'
    case '.html': return 'HTML'
    case '.md': return 'Markdown'
    case '.py': return 'Python'
    case '.rs': return 'Rust'
    case '.go': return 'Go'
    case '.java': return 'Java'
    case '.c': case '.h': return 'C'
    case '.cpp': case '.hpp': case '.cc': return 'C++'
    case '.rb': return 'Ruby'
    case '.php': return 'PHP'
    case '.swift': return 'Swift'
    case '.kt': return 'Kotlin'
    case '.sh': return 'Shell'
    case '.sql': return 'SQL'
    case '.yaml': case '.yml': return 'YAML'
    case '.toml': return 'TOML'
    case '.xml': return 'XML'
    case '.vue': return 'Vue'
    case '.svelte': return 'Svelte'
    case '.graphql': return 'GraphQL'
    case '.proto': return 'Protobuf'
    case '.dockerfile': return 'Dockerfile'
    default: return null
  }
}

async function scanWorkspace(root: string) {
  let files = 0
  let dirs = 0
  let totalLines = 0
  let skipped = 0
  const byExtension: Record<string, number> = {}
  const byLanguage: Record<string, { files: number; lines: number }> = {}
  const recentFiles: { path: string; modifiedAt: number; size: number; extension: string }[] = []

  async function walk(dir: string, depth: number) {
    if (files >= MAX_FILES || depth > MAX_DEPTH) {
      skipped++
      return
    }
    let entries: fs.Dirent[]
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (files >= MAX_FILES) {
        skipped++
        return
      }
      if (entry.name.startsWith('.')) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue
        dirs++
        await walk(full, depth + 1)
      } else if (entry.isFile()) {
        files++
        const extension = path.extname(entry.name).toLowerCase() || '(none)'
        byExtension[extension] = (byExtension[extension] ?? 0) + 1
        let stat
        try {
          stat = await fsp.stat(full)
        } catch {
          continue
        }
        let lines = 0
        if (stat.size <= MAX_FILE_BYTES) {
          try {
            lines = (await fsp.readFile(full, 'utf8')).split('\n').length
          } catch {
            lines = 0
          }
        }
        totalLines += lines
        const lang = languageFor(extension)
        if (lang) {
          byLanguage[lang] = { files: (byLanguage[lang]?.files ?? 0) + 1, lines: (byLanguage[lang]?.lines ?? 0) + lines }
        }
        recentFiles.push({ path: full.slice(root.length + 1).replace(/\\/g, '/'), modifiedAt: stat.mtimeMs, size: stat.size, extension })
      }
    }
  }

  await walk(root, 0)
  recentFiles.sort((a, b) => b.modifiedAt - a.modifiedAt)
  return { files, dirs, totalLines, byExtension, byLanguage, recentFiles: recentFiles.slice(0, 15), skipped }
}

async function packageInfo(root: string): Promise<WorkspaceOverview['packageInfo']> {
  try {
    const raw = await fsp.readFile(path.join(root, 'package.json'), 'utf8')
    const pkg = JSON.parse(raw) as {
      name?: string
      version?: string
      scripts?: Record<string, string>
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    let packageManager: string | undefined
    const lockfiles: [string, string][] = [
      ['bun.lockb', 'bun'],
      ['bun.lock', 'bun'],
      ['pnpm-lock.yaml', 'pnpm'],
      ['yarn.lock', 'yarn'],
      ['package-lock.json', 'npm'],
    ]
    for (const [file, pm] of lockfiles) {
      try {
        await fsp.access(path.join(root, file))
        packageManager = pm
        break
      } catch {
        /* not found */
      }
    }
    return {
      name: pkg.name,
      version: pkg.version,
      scripts: pkg.scripts,
      dependencies: pkg.dependencies,
      devDependencies: pkg.devDependencies,
      packageManager,
    }
  } catch {
    return null
  }
}

function runGit(root: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: root, timeout: 4000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
      resolve(err ? null : stdout.toString().trim())
    })
  })
}

async function gitInfo(root: string): Promise<WorkspaceOverview['git']> {
  const isRepo = (await runGit(root, ['rev-parse', '--is-inside-work-tree'])) === 'true'
  if (!isRepo) return { isRepo: false }

  const branch = await runGit(root, ['branch', '--show-current'])
  const porcelain = (await runGit(root, ['status', '--porcelain'])) ?? ''
  const lines = porcelain.split('\n').filter((l) => l.trim())
  let staged = 0
  let modified = 0
  let untracked = 0
  for (const l of lines) {
    const s = l.slice(0, 2)
    if (s === '??') untracked++
    else if (s.trim().length > 0 && s[0] !== ' ') staged++
    else if (s[1] !== ' ') modified++
  }
  const aheadBehind = await runGit(root, ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'])
  let ahead = 0
  let behind = 0
  if (aheadBehind) {
    const [a, b] = aheadBehind.split(/\s+/).map(Number)
    ahead = a || 0
    behind = b || 0
  }
  const lastCommitRaw = await runGit(root, ['log', '-1', '--format=%h%x09%s%x09%an%x09%aI'])
  let lastCommit: WorkspaceOverview['git']['lastCommit']
  if (lastCommitRaw) {
    const [hash, message, author, date] = lastCommitRaw.split('\t')
    lastCommit = { hash, message, author, date }
  }

  return { isRepo: true, branch: branch || 'detached', status: { staged, modified, untracked, ahead, behind }, lastCommit }
}

let lastBuildResult: { time: number; success: boolean; durationMs: number } | null = null

async function buildStatus(root: string, pkg: WorkspaceOverview['packageInfo']): Promise<WorkspaceOverview['health']> {
  const dist = path.join(root, 'dist')
  let distExists = false
  let distModifiedAt: number | undefined
  try {
    const st = await fsp.stat(dist)
    distExists = st.isDirectory()
    distModifiedAt = st.mtimeMs
  } catch {
    /* no dist */
  }

  const notes: string[] = []
  let score = 100
  if (!pkg) {
    score -= 30
    notes.push('No package.json detected')
  }
  if (pkg && !pkg.scripts?.build) {
    score -= 20
    notes.push('No build script configured')
  }
  if (!distExists) {
    score -= 15
    notes.push('No build output (dist/) found')
  }
  if (pkg && Object.keys(pkg.dependencies ?? {}).length > 40) {
    score -= 5
    notes.push('Large dependency surface')
  }
  if (lastBuildResult) {
    notes.push(lastBuildResult.success ? `Last build passed (${Math.round(lastBuildResult.durationMs / 1000)}s)` : 'Last build failed')
  }
  score = Math.max(0, Math.min(100, score))

  return { buildScript: Boolean(pkg?.scripts?.build), distExists, distModifiedAt, lastBuild: lastBuildResult, score, notes }
}

async function handleWorkspaceOverview(_req: IncomingMessage, res: ServerResponse) {
  const root = process.cwd()
  const started = Date.now()
  const [scan, pkg, git, health] = await Promise.all([
    scanWorkspace(root),
    packageInfo(root),
    gitInfo(root),
    (async () => {
      const p = await packageInfo(root)
      return buildStatus(root, p)
    })(),
  ])

  const overview: WorkspaceOverview = {
    name: path.basename(root),
    root,
    scannedAt: Date.now(),
    counts: {
      files: scan.files,
      dirs: scan.dirs,
      totalLines: scan.totalLines,
      byExtension: scan.byExtension,
      byLanguage: scan.byLanguage,
    },
    packageInfo: pkg,
    git,
    recentFiles: scan.recentFiles,
    health,
    limits: {
      note: `Scanned in ${Date.now() - started}ms — max ${MAX_FILES} files, depth ${MAX_DEPTH}, ${IGNORED_DIRS.size} ignored directories.`,
    },
  }
  sendJSON(res, 200, overview)
}

interface TreeNode {
  name: string
  type: 'dir' | 'file'
  size?: number
  children?: TreeNode[]
}

async function buildTree(dir: string, depth: number, budget: { remaining: number }): Promise<TreeNode[]> {
  if (depth > 4 || budget.remaining <= 0) return []
  let entries: fs.Dirent[]
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true })
  } catch {
    return []
  }
  const dirs: fs.Dirent[] = []
  const files: fs.Dirent[] = []
  for (const e of entries) {
    if (e.name.startsWith('.')) continue
    if (e.isDirectory()) {
      if (!IGNORED_DIRS.has(e.name)) dirs.push(e)
    } else if (e.isFile()) {
      files.push(e)
    }
  }
  dirs.sort((a, b) => a.name.localeCompare(b.name))
  files.sort((a, b) => a.name.localeCompare(b.name))
  const combined = [...dirs, ...files]

  const nodes: TreeNode[] = []
  const cap = 14
  for (const entry of combined.slice(0, cap)) {
    if (budget.remaining <= 0) break
    budget.remaining--
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      nodes.push({ name: entry.name, type: 'dir', children: await buildTree(full, depth + 1, budget) })
    } else {
      let size: number | undefined
      try {
        size = (await fsp.stat(full)).size
      } catch {
        /* ignore */
      }
      nodes.push({ name: entry.name, type: 'file', size })
    }
  }
  return nodes
}

async function handleWorkspaceStructure(_req: IncomingMessage, res: ServerResponse) {
  const root = process.cwd()
  const budget = { remaining: 220 }
  const tree = await buildTree(root, 0, budget)
  sendJSON(res, 200, { tree, truncated: budget.remaining <= 0 })
}

function detectPackageManager(root: string): 'npm' | 'pnpm' | 'yarn' | 'bun' {
  const candidates: [string, 'npm' | 'pnpm' | 'yarn' | 'bun'][] = [
    ['bun.lockb', 'bun'],
    ['bun.lock', 'bun'],
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['package-lock.json', 'npm'],
  ]
  for (const [file, pm] of candidates) {
    try {
      fs.accessSync(path.join(root, file))
      return pm
    } catch {
      /* not found */
    }
  }
  return 'npm'
}

function handleWorkspaceBuild(req: IncomingMessage, res: ServerResponse) {
  const root = process.cwd()
  const pm = detectPackageManager(root)
  const cmd = pm === 'bun' ? 'bun' : pm === 'pnpm' ? 'pnpm' : pm === 'yarn' ? 'yarn' : 'npm'
  const started = Date.now()

  sendSSE(res)
  // On Windows, .cmd shims need an explicit binary and no shell (avoids shell-arg deprecation).
  const binary = process.platform === 'win32' ? `${cmd}.cmd` : cmd
  const child = spawn(binary, ['run', 'build'], {
    cwd: root,
    shell: false,
    env: { ...process.env, NODE_ENV: 'production' },
  })
  const killTimer = setTimeout(() => child.kill(), 180_000)

  child.stdout.on('data', (d: Buffer) => safeWrite(res, `data: ${JSON.stringify({ line: d.toString() })}\n\n`))
  child.stderr.on('data', (d: Buffer) => safeWrite(res, `data: ${JSON.stringify({ line: d.toString() })}\n\n`))
  child.on('close', (code) => {
    clearTimeout(killTimer)
    const durationMs = Date.now() - started
    lastBuildResult = { time: Date.now(), success: code === 0, durationMs }
    safeWrite(res, `data: ${JSON.stringify({ done: true, success: code === 0, durationMs, exitCode: code })}\n\n`)
    try {
      res.end()
    } catch {
      /* client gone */
    }
  })
  child.on('error', () => {
    clearTimeout(killTimer)
    safeWrite(res, `data: ${JSON.stringify({ done: true, success: false, durationMs: Date.now() - started, error: `Failed to spawn ${cmd}` })}\n\n`)
    try {
      res.end()
    } catch {
      /* client gone */
    }
  })
  req.on('close', () => {
    if (child.exitCode === null) child.kill()
  })
}

function apiMiddleware(env: Record<string, string | undefined>) {
  const serverEnv = resolveServerAIEnv(env)
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = (req.url ?? '').split('?')[0]
    try {
      if (url === '/api/ai/ping') {
        sendJSON(res, 200, { available: serverEnv.configured, provider: serverEnv.configured ? serverEnv.provider : null, model: serverEnv.configured ? serverEnv.model : null })
        return
      }
      if (url === '/api/ai/chat' && req.method === 'POST') {
        if (!serverEnv.configured) {
          sendJSON(res, 400, { error: { code: 'server', message: 'NEXUS relay is not configured. Set NEXUS_AI_BASE_URL, NEXUS_AI_API_KEY and NEXUS_AI_MODEL in the server environment.' } })
          return
        }
        void handleAIChat(req, res, serverEnv)
        return
      }
      if (url === '/api/ai/test' && req.method === 'POST') {
        if (!serverEnv.configured) {
          sendJSON(res, 400, { error: { code: 'server', message: 'NEXUS relay is not configured.' } })
          return
        }
        void handleAITest(req, res, serverEnv)
        return
      }
      if (url === '/api/workspace/overview') {
        void handleWorkspaceOverview(req, res)
        return
      }
      if (url === '/api/workspace/structure') {
        void handleWorkspaceStructure(req, res)
        return
      }
      if (url === '/api/workspace/build' && req.method === 'POST') {
        handleWorkspaceBuild(req, res)
        return
      }
    } catch (err) {
      sendJSON(res, 500, { error: { code: 'server', message: `NEXUS server error: ${err instanceof Error ? err.message : String(err)}` } })
      return
    }
    next()
  }
}
