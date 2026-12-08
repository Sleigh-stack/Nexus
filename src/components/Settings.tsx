'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  Palette,
  BrainCircuit,
  Keyboard,
  AlertTriangle,
  Info,
  Sun,
  Moon,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  Command,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  Radio,
  Server,
} from 'lucide-react'
import { useNexusStore } from '@/store/nexusStore'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Switch, Separator, Input } from '@/components/ui'
import { cn } from '@/lib/utils'
import { PROVIDER_META } from '@/ai/types'
import { saveAIConfig, maskKey } from '@/ai/config'
import { testConnection } from '@/ai/client'
import type { ProviderKind } from '@/types'
import { nexusEvent, logLine } from '@/lib/telemetry'

const shortcuts = [
  { keys: ['⌘', 'K'], description: 'Toggle command palette' },
  { keys: ['⌘', '1'], description: 'Go to Dashboard' },
  { keys: ['⌘', '2'], description: 'Go to Projects' },
  { keys: ['⌘', '3'], description: 'Go to AI Console' },
  { keys: ['⌘', '4'], description: 'Go to Analytics' },
  { keys: ['⌘', '5'], description: 'Go to Activity' },
  { keys: ['⌘', '6'], description: 'Go to System' },
  { keys: ['⌘', '7'], description: 'Go to Settings' },
  { keys: ['⌘', '⇧', 'T'], description: 'Toggle theme' },
  { keys: ['⌘', ','], description: 'Open settings' },
]

const commonModels: Record<ProviderKind, string[]> = {
  demo: ['nexus-demo-1'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
  openrouter: ['deepseek/deepseek-chat', 'anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini', 'meta-llama/llama-3.1-70b-instruct'],
  local: ['llama3.1', 'llama3.2', 'mistral', 'qwen2.5', 'deepseek-r1'],
}

const SettingRow = ({
  icon: Icon,
  title,
  description,
  control,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  control: React.ReactNode
}) => (
  <div className="flex items-center gap-4 py-4">
    <div className="w-10 h-10 rounded-xl bg-nexus-bg-tertiary flex items-center justify-center text-nexus-fg-secondary flex-shrink-0">
      <Icon className="w-4.5 h-4.5" />
    </div>
    <div className="flex-1 min-w-0">
      <div className="text-sm font-medium text-nexus-fg">{title}</div>
      <div className="text-xs text-nexus-fg-muted mt-0.5">{description}</div>
    </div>
    <div className="flex-shrink-0">{control}</div>
  </div>
)

const providerIcons: Record<ProviderKind, React.ComponentType<{ className?: string }>> = {
  demo: Sparkles,
  openai: BrainCircuit,
  openrouter: Radio,
  local: Server,
}

const Settings = () => {
  const {
    theme,
    setTheme,
    reducedMotion,
    setReducedMotion,
    notificationsEnabled,
    toggleNotifications,
    aiConfig,
    setAIConfig,
    connection,
    setConnection,
    keyboardShortcutsEnabled,
    toggleKeyboardShortcuts,
    developerMode,
    toggleDeveloperMode,
    resetState,
    addToast,
  } = useNexusStore()

  const [showKey, setShowKey] = React.useState(false)
  const [testing, setTesting] = React.useState(false)

  const handleProviderChange = (provider: ProviderKind) => {
    const meta = PROVIDER_META[provider]
    const next = { ...aiConfig, provider, baseUrl: meta.defaultBaseUrl, model: meta.defaultModel }
    setAIConfig(next)
    saveAIConfig(next)
    logLine(`Provider changed to ${meta.displayName}`, 'info', 'CFG')
  }

  const commitConfig = (patch: Partial<typeof aiConfig>) => {
    const next = { ...aiConfig, ...patch }
    setAIConfig(next)
    saveAIConfig(next)
  }

  const handleTest = async () => {
    setTesting(true)
    setConnection({ status: 'testing' })
    try {
      const { result, route } = await testConnection(useNexusStore.getState().aiConfig)
      if (result.ok) {
        setConnection({ status: 'connected', latencyMs: result.latencyMs, model: result.model, provider: aiConfig.provider, testedAt: Date.now() })
        nexusEvent({
          type: 'ai',
          message: `Provider connected — ${result.model} • ${result.latencyMs}ms • ${route === 'relay' ? 'server relay' : route === 'direct' ? 'direct' : 'demo'}`,
          status: 'success',
          level: 'success',
          source: 'NET',
          metadata: { latencyMs: result.latencyMs, model: result.model, route },
        })
        addToast({ type: 'success', title: 'Connected', message: `${result.model} responded in ${result.latencyMs}ms` })
      } else {
        setConnection({ status: 'error', code: result.error?.code ?? 'server', message: result.error?.message ?? 'Connection failed', testedAt: Date.now() })
        nexusEvent({
          type: 'error',
          message: `Connection test failed — [${result.error?.code}] ${result.error?.message ?? 'unknown'}`,
          status: 'error',
          level: 'error',
          source: 'NET',
          metadata: { code: result.error?.code },
        })
        addToast({ type: 'error', title: 'Connection failed', message: result.error?.message })
      }
    } finally {
      setTesting(false)
    }
  }

  const handleReset = () => {
    resetState()
    addToast({ type: 'warning', title: 'State reset', message: 'NEXUS preferences restored to defaults.' })
  }

  const isDemo = aiConfig.provider === 'demo'
  const routeLabel = isDemo ? 'demo' : (aiConfig.apiKey && aiConfig.baseUrl) ? 'direct' : null

  return (
    <div className="space-y-6 animate-in animate-slide-up max-w-4xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <h1 className="text-3xl font-bold text-nexus-fg tracking-tight">Settings</h1>
        <p className="text-nexus-fg-secondary mt-1">Configure NEXUS behavior and AI provider</p>
      </motion.div>

      {/* Appearance */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexus-accent/10 text-nexus-accent flex items-center justify-center">
                <Palette className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>Customize the look and feel of NEXUS</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <button
                onClick={() => setTheme('dark')}
                className={cn(
                  'p-4 rounded-xl border transition-all duration-200 flex items-center gap-3',
                  theme === 'dark'
                    ? 'border-nexus-accent/50 bg-nexus-accent/10 shadow-glow'
                    : 'border-nexus-border glass-hover'
                )}
              >
                <Moon className="w-5 h-5 text-nexus-accent" />
                <div className="text-left">
                  <div className="text-sm font-semibold text-nexus-fg">Dark</div>
                  <div className="text-xs text-nexus-fg-muted">Default ambient theme</div>
                </div>
              </button>
              <button
                onClick={() => setTheme('light')}
                className={cn(
                  'p-4 rounded-xl border transition-all duration-200 flex items-center gap-3',
                  theme === 'light'
                    ? 'border-nexus-accent/50 bg-nexus-accent/10 shadow-glow'
                    : 'border-nexus-border glass-hover'
                )}
              >
                <Sun className="w-5 h-5 text-nexus-warning" />
                <div className="text-left">
                  <div className="text-sm font-semibold text-nexus-fg">Light</div>
                  <div className="text-xs text-nexus-fg-muted">Bright workspace mode</div>
                </div>
              </button>
            </div>

            <Separator className="my-1" />

            <SettingRow
              icon={Sparkles}
              title="Reduced motion"
              description="Minimize animations and transitions across the interface"
              control={
                <Switch checked={reducedMotion} onCheckedChange={setReducedMotion} aria-label="Reduced motion" />
              }
            />
            <SettingRow
              icon={Info}
              title="Notifications"
              description="Show toast alerts for AI operations and system events"
              control={
                <Switch checked={notificationsEnabled} onCheckedChange={toggleNotifications} aria-label="Notifications" />
              }
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* AI Engine */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexus-purple/10 text-nexus-purple flex items-center justify-center">
                <BrainCircuit className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle>AI Engine</CardTitle>
                <CardDescription>Provider, model and connection configuration</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Provider selection */}
            <div className="text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-2">Provider</div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {(Object.keys(PROVIDER_META) as ProviderKind[]).map((kind) => {
                const meta = PROVIDER_META[kind]
                const Icon = providerIcons[kind]
                const active = aiConfig.provider === kind
                return (
                  <button
                    key={kind}
                    onClick={() => handleProviderChange(kind)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all duration-200',
                      active ? 'border-nexus-accent/50 bg-nexus-accent/10 shadow-glow' : 'border-nexus-border glass-hover'
                    )}
                  >
                    <Icon className={cn('w-4.5 h-4.5 mb-2', active ? 'text-nexus-accent' : 'text-nexus-fg-secondary')} />
                    <div className={cn('text-sm font-semibold', active ? 'text-nexus-accent' : 'text-nexus-fg')}>{meta.displayName}</div>
                    <div className="text-[10px] text-nexus-fg-muted mt-0.5 leading-snug">{meta.hint}</div>
                  </button>
                )
              })}
            </div>

            {/* Base URL + API key */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-1.5">Base URL</label>
                <Input
                  value={aiConfig.baseUrl}
                  onChange={(e) => commitConfig({ baseUrl: e.target.value })}
                  placeholder={PROVIDER_META[aiConfig.provider].defaultBaseUrl || 'Not required in demo mode'}
                  disabled={isDemo}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-1.5">API Key</label>
                <div className="relative">
                  <Input
                    type={showKey ? 'text' : 'password'}
                    value={aiConfig.apiKey}
                    onChange={(e) => commitConfig({ apiKey: e.target.value })}
                    placeholder={isDemo ? 'No key needed' : 'sk-…'}
                    disabled={isDemo}
                    spellCheck={false}
                    autoComplete="off"
                    className="pr-10 font-mono"
                  />
                  {!isDemo && aiConfig.apiKey && (
                    <button
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-nexus-fg-muted hover:text-nexus-fg"
                      aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-nexus-fg-muted mt-1.5">
                  {isDemo
                    ? 'Demo mode — no key required, replies are simulated.'
                    : aiConfig.apiKey
                      ? `Stored locally • ${maskKey(aiConfig.apiKey)} • never logged or displayed`
                      : 'Not set — a key is required to reach this provider.'}
                </p>
              </div>
            </div>

            {/* Model + temperature */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-1.5">Model</label>
                <Input
                  value={aiConfig.model}
                  onChange={(e) => commitConfig({ model: e.target.value })}
                  placeholder={PROVIDER_META[aiConfig.provider].defaultModel}
                  disabled={isDemo}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {commonModels[aiConfig.provider].map((m) => (
                    <button
                      key={m}
                      onClick={() => commitConfig({ model: m })}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors',
                        aiConfig.model === m
                          ? 'border-nexus-accent/50 bg-nexus-accent/10 text-nexus-accent'
                          : 'border-nexus-border text-nexus-fg-muted hover:text-nexus-fg'
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase tracking-widest text-nexus-fg-muted mb-1.5">
                  Temperature <span className="text-nexus-fg">{aiConfig.temperature.toFixed(1)}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={aiConfig.temperature}
                  onChange={(e) => commitConfig({ temperature: Number(e.target.value) })}
                  disabled={isDemo}
                  className="w-full accent-nexus-accent"
                />
                <div className="flex justify-between text-[10px] font-mono text-nexus-fg-muted mt-1">
                  <span>deterministic</span>
                  <span>creative</span>
                </div>
              </div>
            </div>

            {/* Connection status + test */}
            <div className="mt-5 p-4 rounded-xl border border-nexus-border bg-nexus-bg-secondary/60">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="min-w-0">
                  <ConnectionStatus connection={connection} providerKind={aiConfig.provider} routeLabel={routeLabel} />
                </div>
                <Button variant="secondary" size="sm" onClick={handleTest} disabled={testing} className="flex-shrink-0">
                  {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  {testing ? 'Testing…' : 'Test Connection'}
                </Button>
              </div>
              <p className="text-[11px] text-nexus-fg-muted mt-3 leading-relaxed">
                {routeLabel === 'direct'
                  ? 'Requests go directly from this browser to the provider. The API key lives only in this browser\'s local storage.'
                  : isDemo
                    ? 'Demo mode is active — no network requests are made. Configure a provider to go live.'
                    : 'Requests route through the NEXUS server relay, which holds the API key server-side. Set NEXUS_AI_BASE_URL / NEXUS_AI_API_KEY / NEXUS_AI_MODEL in the server environment to enable it.'}
              </p>
            </div>

            <div className="mt-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => nexusEvent({
                  type: 'ai',
                  message: `Benchmark requested — ${aiConfig.model} (${PROVIDER_META[aiConfig.provider].displayName})`,
                  status: 'info',
                  level: 'info',
                  source: 'CFG',
                  metadata: { model: aiConfig.model },
                })}
              >
                <Sparkles className="w-4 h-4" />
                Log Model Benchmark
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Keyboard */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexus-blue/10 text-nexus-blue flex items-center justify-center">
                <Keyboard className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle>Keyboard Shortcuts</CardTitle>
                <CardDescription>Move through NEXUS at the speed of thought</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <SettingRow
              icon={Command}
              title="Enable shortcuts"
              description="Allow global keyboard shortcuts while NEXUS is focused"
              control={
                <Switch checked={keyboardShortcutsEnabled} onCheckedChange={toggleKeyboardShortcuts} aria-label="Keyboard shortcuts" />
              }
            />
            <Separator />
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
              {shortcuts.map((sc) => (
                <div key={sc.description} className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-nexus-fg-secondary">{sc.description}</span>
                  <span className="flex items-center gap-1">
                    {sc.keys.map((k) => (
                      <kbd
                        key={k}
                        className="px-1.5 py-0.5 text-[10px] font-mono text-nexus-fg-muted bg-nexus-bg-tertiary border border-nexus-border rounded min-w-[20px] text-center"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Danger zone */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Card className="border-nexus-danger/30">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-nexus-danger/10 text-nexus-danger flex items-center justify-center">
                <AlertTriangle className="w-4.5 h-4.5" />
              </div>
              <div>
                <CardTitle>Danger Zone</CardTitle>
                <CardDescription>Advanced options with system-level impact</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <SettingRow
              icon={ShieldCheck}
              title="Developer mode"
              description="Expose diagnostics overlays and experimental instrumentation"
              control={
                <Switch checked={developerMode} onCheckedChange={toggleDeveloperMode} aria-label="Developer mode" />
              }
            />
            <Separator />
            <div className="flex items-center justify-between py-4">
              <div>
                <div className="text-sm font-medium text-nexus-danger">Reset all preferences</div>
                <div className="text-xs text-nexus-fg-muted mt-0.5">Restore NEXUS to its factory defaults</div>
              </div>
              <Button variant="danger" size="sm" onClick={handleReset}>
                <RotateCcw className="w-4 h-4" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* About */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        <div className="text-center py-6">
          <div className="font-display font-bold text-xl tracking-[0.3em] gradient-text">NEXUS</div>
          <div className="text-xs font-mono text-nexus-fg-muted mt-2">AI COMMAND CENTER • VERSION 1.0.0</div>
          <div className="text-xs text-nexus-fg-muted mt-1">Phase 2 • provider abstraction • real intelligence</div>
        </div>
      </motion.div>
    </div>
  )
}

const ConnectionStatus = ({
  connection,
  providerKind,
  routeLabel,
}: {
  connection: ReturnType<typeof useNexusStore.getState>['connection']
  providerKind: ProviderKind
  routeLabel: string | null
}) => {
  if (connection.status === 'testing') {
    return (
      <div className="flex items-center gap-3">
        <Loader2 className="w-4 h-4 text-nexus-warning animate-spin" />
        <div>
          <div className="font-mono text-sm text-nexus-fg">◉ TESTING CONNECTION</div>
          <div className="text-xs text-nexus-fg-muted mt-0.5">Contacting {PROVIDER_META[providerKind].displayName}…</div>
        </div>
      </div>
    )
  }

  if (connection.status === 'connected') {
    return (
      <div className="flex items-center gap-3">
        <CheckCircle2 className="w-4.5 h-4.5 text-nexus-accent" />
        <div>
          <div className="font-mono text-sm text-nexus-accent">● CONNECTED</div>
          <div className="text-xs text-nexus-fg-secondary mt-0.5">
            Model: <span className="font-mono text-nexus-fg">{connection.model}</span> • Provider: {PROVIDER_META[providerKind].displayName} • Latency: <span className="font-mono text-nexus-fg">{connection.latencyMs}ms</span>
            {routeLabel ? ` • ${routeLabel}` : ''}
          </div>
        </div>
      </div>
    )
  }

  if (connection.status === 'error') {
    return (
      <div className="flex items-center gap-3">
        <XCircle className="w-4.5 h-4.5 text-nexus-danger" />
        <div>
          <div className="font-mono text-sm text-nexus-danger">✕ CONNECTION FAILED</div>
          <div className="text-xs text-nexus-fg-secondary mt-0.5">
            <span className="font-mono text-nexus-danger">[{connection.code}]</span> {connection.message}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <div className="w-4.5 h-4.5 rounded-full border-2 border-nexus-fg-muted/50 flex items-center justify-center">
        <div className="w-1.5 h-1.5 rounded-full bg-nexus-fg-muted" />
      </div>
      <div>
        <div className="font-mono text-sm text-nexus-fg-muted">○ NOT TESTED</div>
        <div className="text-xs text-nexus-fg-muted mt-0.5">Run a connection test to verify {PROVIDER_META[providerKind].displayName}</div>
      </div>
    </div>
  )
}

export { Settings }
