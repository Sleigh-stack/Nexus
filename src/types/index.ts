export interface Project {
  id: string
  name: string
  description: string
  technology: string[]
  status: 'active' | 'beta' | 'maintenance' | 'archived'
  progress: number
  lastUpdated: number
  stars: number
  language: string
  deployments: number
  issues: number
  contributors: number
}

export type ActivityEventType =
  | 'analysis'
  | 'optimization'
  | 'detection'
  | 'initialization'
  | 'sync'
  | 'deployment'
  | 'security'
  | 'custom'
  | 'ai'
  | 'build'
  | 'command'
  | 'error'
  | 'system'

export interface ActivityEvent {
  id: string
  type: ActivityEventType
  message: string
  timestamp: number
  status?: 'success' | 'error' | 'info' | 'pending'
  metadata?: Record<string, unknown>
}

export interface SystemMetrics {
  cpu: number
  memory: number
  disk: number
  network: number
  gpu: number
  temperature: number
  uptime: number
  processes: number
}

export interface CommandItem {
  id: string
  title: string
  description: string
  icon: string
  shortcut?: string
  action: () => void
  category: string
  keywords: string[]
}

export interface NodeData {
  id: string
  label: string
  type: 'core' | 'project' | 'service' | 'external'
  position: { x: number; y: number; z: number }
  connections: string[]
  metadata?: Record<string, unknown>
}

export interface ChartDataPoint {
  timestamp: number
  value: number
  label?: string
}

export interface TimeSeriesData {
  name: string
  data: ChartDataPoint[]
  color: string
}

export interface AnalyticsData {
  projectsCompleted: TimeSeriesData[]
  codingActivity: TimeSeriesData[]
  deployments: TimeSeriesData[]
  aiUsage: TimeSeriesData[]
  systemPerformance: TimeSeriesData[]
}

export interface SettingsCategory {
  id: string
  label: string
  icon: string
  description: string
}

export interface SettingItem {
  id: string
  category: string
  label: string
  description: string
  type: 'toggle' | 'select' | 'input' | 'slider' | 'keybind'
  value: unknown
  options?: { label: string; value: string }[]
  min?: number
  max?: number
  step?: number
}

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  message?: string
  duration?: number
}

export interface KeyboardShortcut {
  id: string
  keys: string[]
  description: string
  action: string
  global: boolean
}

export const STATUS_COLORS: Record<Project['status'], string> = {
  active: '#00d4aa',
  beta: '#a855f7',
  maintenance: '#f59e0b',
  archived: '#71717a',
}

export const STATUS_LABELS: Record<Project['status'], string> = {
  active: 'Active',
  beta: 'Beta',
  maintenance: 'Maintenance',
  archived: 'Archived',
}

export const ACTIVITY_TYPE_ICONS: Record<ActivityEventType, string> = {
  analysis: 'search',
  optimization: 'zap',
  detection: 'alert-triangle',
  initialization: 'plus-circle',
  sync: 'refresh-cw',
  deployment: 'rocket',
  security: 'shield',
  custom: 'activity',
  ai: 'brain',
  build: 'hammer',
  command: 'terminal',
  error: 'alert-octagon',
  system: 'server',
}

export const ACTIVITY_TYPE_COLORS: Record<ActivityEventType, string> = {
  analysis: '#3b82f6',
  optimization: '#00d4aa',
  detection: '#ef4444',
  initialization: '#a855f7',
  sync: '#f59e0b',
  deployment: '#22c55e',
  security: '#ec4899',
  custom: '#71717a',
  ai: '#00d4aa',
  build: '#f59e0b',
  command: '#3b82f6',
  error: '#ef4444',
  system: '#a855f7',
}

export type ActivityEventStatus = NonNullable<ActivityEvent['status']>

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  status?: 'pending' | 'streaming' | 'complete' | 'error'
  error?: { code: string; message: string; technical?: string }
  model?: string
  latencyMs?: number
  promptTokens?: number
  completionTokens?: number
  stopped?: boolean
}

export interface ChatConversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export type SystemLogLevel = 'info' | 'success' | 'warn' | 'error'

export interface SystemLogEntry {
  id: string
  timestamp: number
  level: SystemLogLevel
  message: string
  source?: string
}

export type { ProviderKind, AIConfig, ConnectionState } from '@/ai/types.ts'

export interface WorkspaceOverview {
  name: string
  root: string
  scannedAt: number
  simulated?: boolean
  counts: {
    files: number
    dirs: number
    totalLines: number
    byExtension: Record<string, number>
    byLanguage: Record<string, { files: number; lines: number }>
  }
  packageInfo: {
    name?: string
    version?: string
    scripts?: Record<string, string>
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
    packageManager?: string
  } | null
  git: {
    isRepo: boolean
    branch?: string
    status?: { staged: number; modified: number; untracked: number; ahead: number; behind: number }
    lastCommit?: { hash: string; message: string; author: string; date: string }
  }
  recentFiles: { path: string; modifiedAt: number; size: number; extension: string }[]
  health: {
    buildScript: boolean
    distExists: boolean
    distModifiedAt?: number
    lastBuild: { time: number; success: boolean; durationMs: number } | null
    score: number
    notes: string[]
  }
  limits: { note: string }
}