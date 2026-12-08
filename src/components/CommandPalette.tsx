'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, ChevronRight, X, Command as CommandIcon, Brain, FolderGit, Activity, BarChart2, Server, Settings as SettingsIcon,
  Rocket, Trash2, HelpCircle, Terminal, Zap, Sun, FileText, History,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { CommandItem } from '@/types'
import { Button, Input } from '@/components/ui'
import { useHotkeys } from '@/hooks/useHotkeys'
import { logCommand, logLine } from '@/lib/telemetry'
import { loadWorkspaceOverview } from '@/lib/workspace'
import { sfx } from '@/lib/sound'

type CommandIconName = 'brain' | 'search' | 'folder' | 'activity' | 'chart' | 'server' | 'settings' | 'rocket' | 'trash' | 'help' | 'terminal' | 'zap' | 'sun' | 'file' | 'history'

const iconMap: Record<CommandIconName, React.ComponentType<{ className?: string }>> = {
  brain: Brain,
  search: Search,
  folder: FolderGit,
  activity: Activity,
  chart: BarChart2,
  server: Server,
  settings: SettingsIcon,
  rocket: Rocket,
  trash: Trash2,
  help: HelpCircle,
  terminal: Terminal,
  zap: Zap,
  sun: Sun,
  file: FileText,
  history: History,
}

interface CommandMeta extends Omit<CommandItem, 'action'> {
  icon: CommandIconName
}

const commandMeta: CommandMeta[] = [
  {
    id: 'ask-ai',
    title: '/ask',
    description: 'Send a prompt to the AI core — free-form request',
    icon: 'brain',
    shortcut: '⌘3',
    category: 'AI',
    keywords: ['ask', 'chat', 'ai', 'prompt', 'question', 'nexus'],
  },
  {
    id: 'analyze',
    title: '/analyze',
    description: 'Scan the workspace — files, languages, dependencies, health',
    icon: 'search',
    category: 'AI',
    keywords: ['analyze', 'scan', 'workspace', 'codebase', 'inspect', 'health'],
  },
  {
    id: 'open-ai',
    title: 'Open AI Console',
    description: 'Open the conversational command core',
    icon: 'brain',
    shortcut: '⌘3',
    category: 'Navigation',
    keywords: ['ai', 'console', 'chat', 'core'],
  },
  {
    id: 'search-projects',
    title: '/projects',
    description: 'Find and open any project in your workspace',
    icon: 'folder',
    shortcut: '⌘2',
    category: 'Navigation',
    keywords: ['search', 'find', 'project', 'open', 'projects'],
  },
  {
    id: 'open-analytics',
    title: '/analytics',
    description: 'View detailed analytics and metrics',
    icon: 'chart',
    shortcut: '⌘4',
    category: 'Navigation',
    keywords: ['analytics', 'metrics', 'dashboard', 'charts'],
  },
  {
    id: 'recent-activity',
    title: '/activity',
    description: 'View recent AI and system activity',
    icon: 'activity',
    shortcut: '⌘5',
    category: 'Navigation',
    keywords: ['recent', 'activity', 'history', 'events'],
  },
  {
    id: 'system-status',
    title: '/system',
    description: 'Check current system health and resources',
    icon: 'server',
    shortcut: '⌘6',
    category: 'System',
    keywords: ['system', 'status', 'health', 'resources'],
  },
  {
    id: 'settings',
    title: '/settings',
    description: 'Configure Nexus preferences and AI provider',
    icon: 'settings',
    shortcut: '⌘7',
    category: 'System',
    keywords: ['settings', 'preferences', 'config', 'options'],
  },
  {
    id: 'model',
    title: '/model',
    description: 'Open model control — provider, connection and test',
    icon: 'brain',
    category: 'System',
    keywords: ['model', 'provider', 'connection', 'api', 'key', 'configure'],
  },
  {
    id: 'clear',
    title: '/clear',
    description: 'Clear the active conversation',
    icon: 'trash',
    category: 'AI',
    keywords: ['clear', 'reset', 'conversation', 'delete'],
  },
  {
    id: 'help',
    title: '/help',
    description: 'Show all NEXUS commands and usage',
    icon: 'help',
    category: 'System',
    keywords: ['help', 'commands', 'usage', 'guide'],
  },
  {
    id: 'generate-report',
    title: 'Generate Report',
    description: 'Ask the AI core to produce a comprehensive system report',
    icon: 'file',
    shortcut: '⌘⇧R',
    category: 'Actions',
    keywords: ['generate', 'report', 'create', 'export'],
  },
  {
    id: 'deploy-project',
    title: 'Deployment Plan',
    description: 'Ask the AI core to generate a deployment plan',
    icon: 'rocket',
    category: 'Actions',
    keywords: ['deploy', 'release', 'publish', 'production'],
  },
  {
    id: 'analyze-project',
    title: 'Analyze My Project',
    description: 'Ask the AI core to analyze the current project',
    icon: 'zap',
    category: 'Actions',
    keywords: ['analyze', 'ai', 'codebase', 'review'],
  },
  {
    id: 'toggle-theme',
    title: 'Toggle Theme',
    description: 'Switch between dark and light mode',
    icon: 'sun',
    shortcut: '⌘⇧T',
    category: 'System',
    keywords: ['theme', 'dark', 'light', 'toggle'],
  },
  {
    id: 'command-history',
    title: 'Command History',
    description: 'View and reuse recent commands',
    icon: 'history',
    shortcut: 'Tab',
    category: 'Navigation',
    keywords: ['history', 'recent', 'commands', 'reuse'],
  },
]

const CommandPalette = () => {
  const {
    isCommandPaletteOpen,
    setCommandPaletteOpen,
    commandPaletteQuery,
    setCommandPaletteQuery,
    commandHistory,
    addCommandToHistory,
    setActiveView,
    setTheme,
    theme,
    clearConversationMessages,
    activeConversationId,
    setPendingAIPrompt,
  } = useNexusStore()
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [showHistory, setShowHistory] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const openAIWithPrompt = React.useCallback((prompt: string) => {
    setPendingAIPrompt(prompt)
    setActiveView('ai')
  }, [setPendingAIPrompt, setActiveView])

  const runScan = React.useCallback(async () => {
    setActiveView('projects')
    logCommand('/analyze', 'workspace scan')
    try {
      const { data, source } = await loadWorkspaceOverview()
      logLine(
        source === 'live'
          ? `SCAN COMPLETE — ${data.counts.files} files • ${Object.keys(data.counts.byLanguage).length} languages • health ${data.health.score}/100`
          : 'SCAN COMPLETE — workspace API unavailable (demo)',
        source === 'live' ? 'success' : 'warn',
        'SCAN'
      )
      useNexusStore.getState().addToast({
        type: 'success',
        title: 'Workspace scanned',
        message: source === 'live' ? `${data.counts.files} files • health ${data.health.score}/100` : 'Demo data (no workspace API)',
      })
    } catch {
      logLine('SCAN FAILED', 'error', 'SCAN')
    }
  }, [setActiveView])

  const execute = React.useCallback((id: string, args: string) => {
    switch (id) {
      case 'open-ai':
        setActiveView('ai')
        logCommand('open-ai')
        break
      case 'ask-ai':
        openAIWithPrompt(args || 'Hello, NEXUS. Give me a status overview.')
        logCommand('/ask', args || 'generic prompt')
        break
      case 'analyze':
        void runScan()
        break
      case 'analyze-project':
        openAIWithPrompt('Analyze my project and summarize its health, languages, and structure.')
        logCommand('analyze-project')
        break
      case 'search-projects':
      case 'open-analytics':
      case 'recent-activity':
      case 'system-status':
      case 'settings':
      case 'model': {
        const view = id === 'search-projects' ? 'projects'
          : id === 'open-analytics' ? 'analytics'
          : id === 'recent-activity' ? 'activity'
          : id === 'system-status' ? 'system'
          : 'settings'
        setActiveView(view as never)
        logCommand(id.startsWith('/') ? id : `open-${view}`)
        break
      }
      case 'clear':
        if (activeConversationId) {
          clearConversationMessages(activeConversationId)
          logLine('Conversation cleared via command palette', 'info', 'CMD')
        }
        break
      case 'help':
        openAIWithPrompt('/help')
        logCommand('/help')
        break
      case 'generate-report':
        openAIWithPrompt('Generate a comprehensive system report covering current status, metrics, and recommendations.')
        logCommand('generate-report')
        break
      case 'deploy-project':
        openAIWithPrompt('Generate a deployment plan for the current workspace.')
        logCommand('deploy-project')
        break
      case 'toggle-theme':
        setTheme(theme === 'dark' ? 'light' : 'dark')
        logCommand('toggle-theme')
        break
      case 'command-history':
        setShowHistory(true)
        setCommandPaletteQuery('')
        break
    }
  }, [setActiveView, openAIWithPrompt, runScan, activeConversationId, clearConversationMessages, setTheme, theme, setShowHistory, setCommandPaletteQuery])

  const commands = React.useMemo<CommandItem[]>(() =>
    commandMeta.map((meta) => ({ ...meta, action: () => execute(meta.id, '') })),
  [execute])

  const handleNaturalLanguage = React.useCallback((query: string): boolean => {
    const q = query.toLowerCase().trim()
    if (/analy(z|s)e/.test(q) || q.includes('scan') || q.includes('inspect')) {
      void runScan()
      return true
    }
    if (q.includes('deploy')) {
      openAIWithPrompt('Generate a deployment plan for the current workspace.')
      return true
    }
    if (q.includes('status') || q.includes('health')) {
      setActiveView('system')
      return true
    }
    if (q.includes('analytics') || q.includes('metrics')) {
      setActiveView('analytics')
      return true
    }
    if (q.includes('activity')) {
      setActiveView('activity')
      return true
    }
    if (q.includes('project')) {
      setActiveView('projects')
      return true
    }
    if (q.includes('setting') || q.includes('config')) {
      setActiveView('settings')
      return true
    }
    if (q.includes('theme') || q.includes('dark mode') || q.includes('light mode')) {
      setTheme(theme === 'dark' ? 'light' : 'dark')
      return true
    }
    if (q.includes('explain') || q.includes('file')) {
      openAIWithPrompt(query)
      return true
    }
    return false
  }, [runScan, openAIWithPrompt, setActiveView, setTheme, theme])

  const filteredCommands = React.useMemo(() => {
    const query = commandPaletteQuery.trim()

    if (!query) {
      return showHistory ? commandHistory.map((cmd, i): CommandItem => ({
        id: `history-${i}`,
        title: cmd,
        description: 'From history',
        icon: 'history',
        action: () => execute('ask-ai', cmd),
        category: 'History',
        keywords: [cmd],
      })) : commands
    }

    if (query.startsWith('/')) {
      const [slash, ...rest] = query.split(' ')
      const args = rest.join(' ')
      return commandMeta
        .filter((c) => c.title.toLowerCase().startsWith(slash.toLowerCase()) || c.id === slash.slice(1))
        .map((c): CommandItem => ({
          ...c,
          action: () => execute(c.id, args),
        }))
    }

    const q = query.toLowerCase()
    const matches = commands.filter((cmd) =>
      cmd.title.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.keywords.some((k) => k.toLowerCase().includes(q)) ||
      cmd.category.toLowerCase().includes(q)
    )

    // Route non-matching free text: natural language intents trigger real actions,
    // anything else is handed to the AI core.
    const askRow: CommandItem = {
      id: 'ask-ai',
      title: `Ask NEXUS: "${query.length > 60 ? `${query.slice(0, 60)}…` : query}"`,
      description: 'Send this request to the AI core',
      icon: 'brain',
      category: 'AI',
      keywords: [],
      action: () => {
        if (!handleNaturalLanguage(query)) execute('ask-ai', query)
      },
    }
    return [askRow, ...matches.slice(0, 8)]
  }, [commandPaletteQuery, commandHistory, showHistory, commands, execute, handleNaturalLanguage])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setCommandPaletteOpen(false)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev => Math.min(prev + 1, Math.max(filteredCommands.length - 1, 0)))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => Math.max(prev - 1, 0))
      return
    }
    if (e.key === 'Enter' && filteredCommands[selectedIndex]) {
      e.preventDefault()
      filteredCommands[selectedIndex].action()
      addCommandToHistory(filteredCommands[selectedIndex].title)
      setCommandPaletteOpen(false)
      setCommandPaletteQuery('')
      setSelectedIndex(0)
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      setShowHistory(prev => !prev)
      setSelectedIndex(0)
    }
  }

  React.useEffect(() => {
    if (isCommandPaletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setSelectedIndex(0)
      setShowHistory(false)
    }
  }, [isCommandPaletteOpen])

  useHotkeys('mod+k', () => setCommandPaletteOpen(!isCommandPaletteOpen), { enabled: true })
  useHotkeys('mod+shift+k', () => setCommandPaletteOpen(!isCommandPaletteOpen), { enabled: true })

  if (!isCommandPaletteOpen) return null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-start justify-center pt-20 px-4"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass-strong rounded-2xl border border-nexus-border shadow-glow-lg overflow-hidden">
          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-nexus-fg-muted pointer-events-none">
              <Search className="w-5 h-5" />
            </div>
            <Input
              ref={inputRef}
              type="text"
              placeholder="Ask Nexus anything… type / for commands (Tab for history)"
              value={commandPaletteQuery}
              onChange={(e) => setCommandPaletteQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-12 pr-16 py-4 text-lg bg-transparent border-none focus:ring-0 placeholder-nexus-fg-muted/50"
              autoComplete="off"
              spellCheck={false}
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <kbd className="px-2 py-1 text-xs font-mono text-nexus-fg-muted bg-nexus-bg-tertiary rounded border border-nexus-border">⌘K</kbd>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCommandPaletteOpen(false)}
                className="p-1"
                aria-label="Close command palette"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="border-t border-nexus-border max-h-[460px] overflow-y-auto scrollbar-hide">
            <AnimatePresence mode="wait">
              {filteredCommands.length > 0 ? (
                <motion.ul
                  key="commands"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="divide-y divide-nexus-border"
                >
                  {filteredCommands.map((cmd, index) => {
                    const Icon = iconMap[cmd.icon as CommandIconName] ?? CommandIcon
                    return (
                      <motion.li
                        key={`${cmd.id}-${index}`}
                        layout
                        className={cn(
                          'px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors',
                          index === selectedIndex
                            ? 'bg-nexus-accent/10 text-nexus-accent'
                            : 'hover:bg-nexus-bg-tertiary text-nexus-fg'
                        )}
                        onClick={() => {
                          setSelectedIndex(index)
                          sfx.emit('command', cmd.id)
                          cmd.action()
                          addCommandToHistory(cmd.title)
                          setCommandPaletteOpen(false)
                          setCommandPaletteQuery('')
                          setSelectedIndex(0)
                        }}
                        onMouseEnter={() => setSelectedIndex(index)}
                      >
                        <div className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                          index === selectedIndex
                            ? 'bg-nexus-accent/20 text-nexus-accent'
                            : 'bg-nexus-bg-tertiary text-nexus-fg-secondary'
                        )}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{cmd.title}</div>
                          <div className="text-sm text-nexus-fg-muted truncate">{cmd.description}</div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {cmd.shortcut && (
                            <span className="text-xs font-mono text-nexus-fg-muted px-2 py-1 rounded bg-nexus-bg-tertiary">
                              {cmd.shortcut}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-nexus-fg-muted" />
                        </div>
                      </motion.li>
                    )
                  })}
                </motion.ul>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-8 text-center"
                >
                  <CommandIcon className="w-12 h-12 mx-auto text-nexus-fg-muted/50 mb-4" />
                  <p className="text-nexus-fg-secondary">No commands found</p>
                  <p className="text-sm text-nexus-fg-muted mt-1">Try a different search term or press Enter to ask the AI core</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="px-4 py-3 border-t border-nexus-border flex items-center justify-between text-xs text-nexus-fg-muted">
            <div className="flex items-center gap-2">
              <CommandIcon className="w-3 h-3" />
              <span>{filteredCommands.length} command{filteredCommands.length !== 1 ? 's' : ''}</span>
              <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.25em] uppercase text-nexus-fg-muted/70 border-l border-nexus-border pl-3">
                <span className="w-1 h-1 rounded-full bg-nexus-accent animate-pulse" />
                System Online
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="hidden sm:flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-nexus-bg-tertiary rounded border border-nexus-border">Tab</kbd>
                history
              </span>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-nexus-bg-tertiary rounded border border-nexus-border">↑↓</kbd>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-nexus-bg-tertiary rounded border border-nexus-border">Enter</kbd>
              <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-nexus-bg-tertiary rounded border border-nexus-border">Esc</kbd>
            </div>
          </div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-4 text-center text-xs text-nexus-fg-muted font-mono"
        >
          Press <kbd className="px-2 py-0.5 bg-nexus-bg-tertiary rounded border border-nexus-border">⌘K</kbd> to close
        </motion.p>
      </motion.div>
    </motion.div>
  )
}

export { CommandPalette }
