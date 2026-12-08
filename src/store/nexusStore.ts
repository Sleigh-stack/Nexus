import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  Project, ActivityEvent, SystemMetrics, Toast, ChatConversation, ChatMessage, SystemLogEntry, AIConfig, ConnectionState,
} from '@/types'
import { defaultAIConfig } from '@/ai/config'

interface NexusState {
  // UI State
  isCommandPaletteOpen: boolean
  activeView: 'dashboard' | 'projects' | 'analytics' | 'activity' | 'system' | 'settings' | 'ai'
  sidebarCollapsed: boolean
  theme: 'dark' | 'light'
  reducedMotion: boolean
  bootSequenceSeen: boolean

  // Command Palette
  commandPaletteQuery: string
  commandHistory: string[]
  pendingAIPrompt: string | null

  // Projects
  projects: Project[]
  selectedProject: Project | null

  // Activity Stream
  activityEvents: ActivityEvent[]
  maxActivityEvents: number

  // System
  systemMetrics: SystemMetrics
  isSystemHealthy: boolean

  // AI
  aiStatus: 'idle' | 'thinking' | 'processing' | 'responding'
  lastAIResponse: string
  aiConfig: AIConfig
  connection: ConnectionState

  // Conversations
  conversations: ChatConversation[]
  activeConversationId: string | null

  // System log
  systemLog: SystemLogEntry[]

  // Settings
  notificationsEnabled: boolean
  keyboardShortcutsEnabled: boolean

  // Toasts
  toasts: Toast[]

  // Easter eggs
  konamiProgress: number
  coreClickCount: number
  developerMode: boolean

  // Actions
  setCommandPaletteOpen: (open: boolean) => void
  setActiveView: (view: NexusState['activeView']) => void
  markBootSequenceSeen: () => void
  toggleSidebar: () => void
  setTheme: (theme: 'dark' | 'light') => void
  setReducedMotion: (reduced: boolean) => void
  setCommandPaletteQuery: (query: string) => void
  setPendingAIPrompt: (prompt: string | null) => void
  addCommandToHistory: (command: string) => void
  setProjects: (projects: Project[]) => void
  selectProject: (project: Project | null) => void
  addActivityEvent: (event: Omit<ActivityEvent, 'id' | 'timestamp'>) => void
  clearActivityEvents: () => void
  updateSystemMetrics: (metrics: Partial<SystemMetrics>) => void
  setSystemHealthy: (healthy: boolean) => void
  setAIStatus: (status: NexusState['aiStatus']) => void
  setLastAIResponse: (response: string) => void
  setAIConfig: (config: Partial<AIConfig>) => void
  setConnection: (connection: ConnectionState) => void
  toggleNotifications: () => void
  toggleKeyboardShortcuts: () => void
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
  checkKonami: (key: string) => void
  incrementCoreClick: () => void
  toggleDeveloperMode: () => void
  resetState: () => void

  // Conversations
  addConversation: () => string
  setActiveConversation: (id: string | null) => void
  deleteConversation: (id: string) => void
  updateConversation: (id: string, patch: Partial<ChatConversation>) => void
  addChatMessage: (conversationId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>) => string
  updateChatMessage: (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => void
  clearConversationMessages: (conversationId: string) => void

  // System log
  addLogEntry: (entry: { level: SystemLogEntry['level']; message: string; source?: string }) => void
  clearLog: () => void
}

const defaultSystemMetrics: SystemMetrics = {
  cpu: 23,
  memory: 45,
  disk: 67,
  network: 12,
  gpu: 34,
  temperature: 42,
  uptime: 86400000 * 7,
  processes: 142,
}

const mockProjects: Project[] = [
  {
    id: '1',
    name: 'Nexus Core',
    description: 'The central intelligence layer powering all Nexus operations. A distributed AI orchestration platform.',
    technology: ['TypeScript', 'Rust', 'WebAssembly', 'Kubernetes'],
    status: 'active',
    progress: 78,
    lastUpdated: Date.now() - 86400000 * 2,
    stars: 2847,
    language: 'TypeScript',
    deployments: 142,
    issues: 23,
    contributors: 12,
  },
  {
    id: '2',
    name: 'Quantum Mesh',
    description: 'Real-time synchronization protocol for distributed neural networks across edge devices.',
    technology: ['Go', 'gRPC', 'Protocol Buffers', 'eBPF'],
    status: 'active',
    progress: 62,
    lastUpdated: Date.now() - 86400000 * 5,
    stars: 1523,
    language: 'Go',
    deployments: 89,
    issues: 15,
    contributors: 8,
  },
  {
    id: '3',
    name: 'Aether Analytics',
    description: 'Next-generation observability platform with predictive anomaly detection and automated root cause analysis.',
    technology: ['Python', 'ClickHouse', 'React', 'Three.js'],
    status: 'beta',
    progress: 45,
    lastUpdated: Date.now() - 86400000 * 1,
    stars: 3421,
    language: 'Python',
    deployments: 67,
    issues: 31,
    contributors: 15,
  },
  {
    id: '4',
    name: 'Void Runtime',
    description: 'Ultra-lightweight WebAssembly runtime optimized for AI inference at the edge.',
    technology: ['Rust', 'WASM', 'Cranelift', 'WASI'],
    status: 'active',
    progress: 91,
    lastUpdated: Date.now() - 86400000 * 10,
    stars: 4156,
    language: 'Rust',
    deployments: 234,
    issues: 8,
    contributors: 19,
  },
  {
    id: '5',
    name: 'Chronicle DB',
    description: 'Immutable event store with cryptographic verification and time-travel queries.',
    technology: ['Rust', 'RocksDB', 'Blake3', 'Merkle Trees'],
    status: 'maintenance',
    progress: 100,
    lastUpdated: Date.now() - 86400000 * 30,
    stars: 987,
    language: 'Rust',
    deployments: 45,
    issues: 3,
    contributors: 6,
  },
  {
    id: '6',
    name: 'Lumina UI',
    description: 'Design system and component library built for high-performance, accessible interfaces.',
    technology: ['TypeScript', 'React', 'Tailwind', 'Framer Motion'],
    status: 'active',
    progress: 34,
    lastUpdated: Date.now() - 86400000 * 3,
    stars: 567,
    language: 'TypeScript',
    deployments: 12,
    issues: 18,
    contributors: 4,
  },
]

const mockActivityEvents: ActivityEvent[] = [
  { id: '1', type: 'analysis', message: 'Nexus analyzed portfolio architecture', timestamp: Date.now() - 300000, metadata: { project: 'Nexus Core' } },
  { id: '2', type: 'optimization', message: 'Deployment pipeline optimized', timestamp: Date.now() - 600000, metadata: { project: 'Quantum Mesh' } },
  { id: '3', type: 'detection', message: '3 performance bottlenecks detected', timestamp: Date.now() - 900000, metadata: { project: 'Aether Analytics' } },
  { id: '4', type: 'initialization', message: 'New project initialized: Lumina UI', timestamp: Date.now() - 1200000, metadata: { project: 'Lumina UI' } },
  { id: '5', type: 'sync', message: 'Repository synchronization complete', timestamp: Date.now() - 1800000, metadata: { project: 'Void Runtime' } },
  { id: '6', type: 'analysis', message: 'Code quality scan completed for Nexus Core', timestamp: Date.now() - 2400000, metadata: { project: 'Nexus Core' } },
  { id: '7', type: 'deployment', message: 'Void Runtime v2.1.0 deployed to edge', timestamp: Date.now() - 3600000, metadata: { project: 'Void Runtime' } },
  { id: '8', type: 'security', message: 'Security audit passed for Chronicle DB', timestamp: Date.now() - 5400000, metadata: { project: 'Chronicle DB' } },
  { id: '9', type: 'optimization', message: 'Cache layer optimized - 40% latency reduction', timestamp: Date.now() - 7200000, metadata: { project: 'Aether Analytics' } },
  { id: '10', type: 'analysis', message: 'Dependency vulnerability scan complete', timestamp: Date.now() - 10800000, metadata: { project: 'Quantum Mesh' } },
]

const initialState = {
  isCommandPaletteOpen: false,
  activeView: 'dashboard' as const,
  sidebarCollapsed: false,
  theme: 'dark' as const,
  reducedMotion: false,
  bootSequenceSeen: false,
  commandPaletteQuery: '',
  commandHistory: [],
  pendingAIPrompt: null,
  projects: mockProjects,
  selectedProject: null,
  activityEvents: mockActivityEvents,
  maxActivityEvents: 100,
  systemMetrics: defaultSystemMetrics,
  isSystemHealthy: true,
  aiStatus: 'idle' as const,
  lastAIResponse: '',
  aiConfig: defaultAIConfig(),
  connection: { status: 'idle' } as ConnectionState,
  conversations: [] as ChatConversation[],
  activeConversationId: null,
  systemLog: [] as SystemLogEntry[],
  notificationsEnabled: true,
  keyboardShortcutsEnabled: true,
  toasts: [],
  konamiProgress: 0,
  coreClickCount: 0,
  developerMode: false,
}

const MAX_CONVERSATIONS = 20
const MAX_MESSAGES = 200
const MAX_LOG = 250

export const useNexusStore = create<NexusState>()(
  persist(
    (set, get) => ({
      ...initialState,

      setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
      setActiveView: (view) => set({ activeView: view }),
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setTheme: (theme) => set({ theme }),
      setReducedMotion: (reduced) => set({ reducedMotion: reduced }),
      markBootSequenceSeen: () => set({ bootSequenceSeen: true }),
      setCommandPaletteQuery: (query) => set({ commandPaletteQuery: query }),
      setPendingAIPrompt: (prompt) => set({ pendingAIPrompt: prompt }),
      addCommandToHistory: (command) => set((state) => ({
        commandHistory: [command, ...state.commandHistory.slice(0, 49)]
      })),
      setProjects: (projects) => set({ projects }),
      selectProject: (project) => set({ selectedProject: project }),
      addActivityEvent: (event) => set((state) => {
        // Dedupe identical consecutive events (StrictMode double-effects in dev).
        const newest = state.activityEvents[0]
        if (newest && newest.message === event.message && newest.type === event.type && Date.now() - newest.timestamp < 1500) {
          return {}
        }
        const newEvent: ActivityEvent = {
          ...event,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
        }
        return {
          activityEvents: [newEvent, ...state.activityEvents.slice(0, state.maxActivityEvents - 1)]
        }
      }),
      clearActivityEvents: () => set({ activityEvents: [] }),
      updateSystemMetrics: (metrics) => set((state) => ({
        systemMetrics: { ...state.systemMetrics, ...metrics }
      })),
      setSystemHealthy: (healthy) => set({ isSystemHealthy: healthy }),
      setAIStatus: (status) => set({ aiStatus: status }),
      setLastAIResponse: (response) => set({ lastAIResponse: response }),
      setAIConfig: (config) => set((state) => {
        const next = { ...state.aiConfig, ...config }
        return { aiConfig: next, connection: { status: 'idle' } }
      }),
      setConnection: (connection) => set({ connection }),
      toggleNotifications: () => set((state) => ({ notificationsEnabled: !state.notificationsEnabled })),
      toggleKeyboardShortcuts: () => set((state) => ({ keyboardShortcutsEnabled: !state.keyboardShortcutsEnabled })),
      addToast: (toast) => set((state) => ({
        toasts: [...state.toasts.slice(-3), { ...toast, id: crypto.randomUUID() }]
      })),
      removeToast: (id) => set((state) => ({
        toasts: state.toasts.filter(t => t.id !== id)
      })),
      checkKonami: (key) => {
        const sequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']
        const state = get()
        if (key === sequence[state.konamiProgress]) {
          set({ konamiProgress: state.konamiProgress + 1 })
          if (state.konamiProgress + 1 === sequence.length) {
            set({ konamiProgress: 0 })
            get().toggleDeveloperMode()
          }
        } else {
          set({ konamiProgress: 0 })
        }
      },
      incrementCoreClick: () => set((state) => ({ coreClickCount: state.coreClickCount + 1 })),
      toggleDeveloperMode: () => set((state) => ({ developerMode: !state.developerMode })),
      resetState: () => set({ ...initialState, aiConfig: defaultAIConfig(), systemLog: [{ id: crypto.randomUUID(), timestamp: Date.now(), level: 'info', message: 'NEXUS state reset to defaults', source: 'CORE' }] }),

      // Conversations
      addConversation: () => {
        const id = crypto.randomUUID()
        const now = Date.now()
        set((state) => ({
          conversations: [
            { id, title: 'New session', messages: [], createdAt: now, updatedAt: now },
            ...state.conversations,
          ].slice(0, MAX_CONVERSATIONS),
          activeConversationId: id,
        }))
        return id
      },
      setActiveConversation: (id) => set({ activeConversationId: id }),
      deleteConversation: (id) => set((state) => {
        const conversations = state.conversations.filter((c) => c.id !== id)
        const activeConversationId = state.activeConversationId === id ? (conversations[0]?.id ?? null) : state.activeConversationId
        return { conversations, activeConversationId }
      }),
      updateConversation: (id, patch) => set((state) => ({
        conversations: state.conversations.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)),
      })),
      addChatMessage: (conversationId, message) => {
        const id = crypto.randomUUID()
        set((state) => ({
          conversations: state.conversations.map((c) => {
            if (c.id !== conversationId) return c
            const messages = [...c.messages, { ...message, id, timestamp: Date.now() } as ChatMessage].slice(-MAX_MESSAGES)
            return { ...c, messages, updatedAt: Date.now() }
          }),
        }))
        return id
      },
      updateChatMessage: (conversationId, messageId, patch) => set((state) => ({
        conversations: state.conversations.map((c) => {
          if (c.id !== conversationId) return c
          return { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) }
        }),
      })),
      clearConversationMessages: (conversationId) => set((state) => ({
        conversations: state.conversations.map((c) => (c.id === conversationId ? { ...c, messages: [], updatedAt: Date.now() } : c)),
      })),

      // System log
      addLogEntry: (entry) => set((state) => {
        // Dedupe identical consecutive entries (e.g. React StrictMode double-effects in dev).
        const newest = state.systemLog[0]
        if (newest && newest.message === entry.message && newest.source === entry.source && Date.now() - newest.timestamp < 1500) {
          return {}
        }
        return {
          systemLog: [
            { id: crypto.randomUUID(), timestamp: Date.now(), ...entry },
            ...state.systemLog,
          ].slice(0, MAX_LOG),
        }
      }),
      clearLog: () => set({ systemLog: [] }),
    }),
    {
      name: 'nexus-state',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        reducedMotion: state.reducedMotion,
        bootSequenceSeen: state.bootSequenceSeen,
        notificationsEnabled: state.notificationsEnabled,
        keyboardShortcutsEnabled: state.keyboardShortcutsEnabled,
        developerMode: state.developerMode,
        commandHistory: state.commandHistory,
        sidebarCollapsed: state.sidebarCollapsed,
        activeView: state.activeView,
        aiConfig: state.aiConfig,
        conversations: state.conversations,
        activeConversationId: state.activeConversationId,
        activityEvents: state.activityEvents,
        systemLog: state.systemLog,
      }),
      migrate: (persisted: unknown, version: number) => {
        const base = (persisted ?? {}) as Record<string, unknown>
        if (version < 2) {
          // v1 persisted `aiModel` as a string; fold it into the new aiConfig.
          const defaults = defaultAIConfig()
          const legacyModel = typeof base.aiModel === 'string' && base.aiModel ? base.aiModel : null
          return {
            ...base,
            aiConfig: {
              ...defaults,
              model: legacyModel && legacyModel.startsWith('nexus-') ? defaults.model : (legacyModel ?? defaults.model),
            },
            conversations: Array.isArray(base.conversations) ? base.conversations : [],
            activeConversationId: typeof base.activeConversationId === 'string' ? base.activeConversationId : null,
            systemLog: Array.isArray(base.systemLog) ? base.systemLog : [],
          }
        }
        return base
      },
    }
  )
)
