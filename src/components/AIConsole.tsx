'use client'

import * as React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BrainCircuit,
  Plus,
  Trash2,
  Download,
  Square,
  RefreshCw,
  Copy,
  Check,
  CornerDownLeft,
  MessageSquare,
  History,
  Search,
  Rocket,
  Activity,
  Terminal,
  X,
  ShieldAlert,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNexusStore } from '@/store/nexusStore'
import type { ChatMessage, ChatConversation } from '@/types'
import { PROVIDER_META } from '@/ai/types'
import { streamChat, buildMessages } from '@/ai/client'
import { logAIRequestStarted, logAIRequestComplete, logAIRequestFailed, logLine } from '@/lib/telemetry'
import { sfx } from '@/lib/sound'
import { Markdown } from '@/components/chat/Markdown'
import { NeuralCore } from '@/components/three'
import { Button, Badge, CornerMarks } from '@/components/ui'

const suggestions = [
  { icon: Search, label: 'Analyze my project', prompt: 'Analyze my project and summarize its health, languages, and structure.' },
  { icon: Rocket, label: 'Deployment plan', prompt: 'Generate a deployment plan for the current workspace.' },
  { icon: Activity, label: 'System status', prompt: 'Show system status — what is measured and what is unavailable.' },
  { icon: Terminal, label: 'View commands', prompt: '/help' },
]

const AIConsole = () => {
  const conversations = useNexusStore((s) => s.conversations)
  const activeConversationId = useNexusStore((s) => s.activeConversationId)
  const aiConfig = useNexusStore((s) => s.aiConfig)
  const connection = useNexusStore((s) => s.connection)
  const setActiveConversation = useNexusStore((s) => s.setActiveConversation)
  const pendingAIPrompt = useNexusStore((s) => s.pendingAIPrompt)
  const setPendingAIPrompt = useNexusStore((s) => s.setPendingAIPrompt)
  const addConversation = useNexusStore((s) => s.addConversation)
  const deleteConversation = useNexusStore((s) => s.deleteConversation)
  const updateConversation = useNexusStore((s) => s.updateConversation)
  const updateChatMessage = useNexusStore((s) => s.updateChatMessage)
  const clearConversationMessages = useNexusStore((s) => s.clearConversationMessages)
  const addToast = useNexusStore((s) => s.addToast)

  const [input, setInput] = React.useState('')
  const [isStreaming, setIsStreaming] = React.useState(false)
  const [transmission, setTransmission] = React.useState<'received' | 'analyzing' | null>(null)
  const [showHistory, setShowHistory] = React.useState(false)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const nearBottomRef = React.useRef(true)
  const controllerRef = React.useRef<AbortController | null>(null)
  const streamMetaRef = React.useRef<{ conversationId: string; messageId: string; content: string; pending: string; timer: number | null } | null>(null)
  const streamIdRef = React.useRef(0)

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null
  const messages = activeConversation?.messages ?? []
  const isDemo = aiConfig.provider === 'demo'

  /* Ensure a conversation exists */
  React.useEffect(() => {
    if (useNexusStore.getState().conversations.length === 0) {
      useNexusStore.getState().addConversation()
    }
    textareaRef.current?.focus()
  }, [])

  /* Auto-scroll to bottom when messages change and we're near the bottom */
  const lastMessageContent = messages[messages.length - 1]?.content
  React.useEffect(() => {
    if (nearBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages.length, lastMessageContent])

  /* Cleanup on unmount: commit partial stream */
  React.useEffect(() => {
    return () => {
      stopCurrentStream(true)
      useNexusStore.getState().setAIStatus('idle')
      if (transmissionTimer.current) clearTimeout(transmissionTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const transmissionTimer = React.useRef<number | null>(null)

  const commitPending = () => {
    const meta = streamMetaRef.current
    if (!meta) return
    if (meta.timer !== null) {
      clearTimeout(meta.timer)
      meta.timer = null
    }
    if (meta.pending) {
      meta.content += meta.pending
      meta.pending = ''
      useNexusStore.getState().updateChatMessage(meta.conversationId, meta.messageId, { content: meta.content })
    }
  }

  const flushScheduler = (delta: string) => {
    const meta = streamMetaRef.current
    if (!meta) return
    meta.pending += delta
    if (meta.timer === null) {
      meta.timer = window.setTimeout(() => {
        meta.timer = null
        const next = meta.content + meta.pending
        meta.content = next
        meta.pending = ''
        useNexusStore.getState().updateChatMessage(meta.conversationId, meta.messageId, { content: next })
      }, 40)
    }
  }

  const stopCurrentStream = (commit: boolean) => {
    const meta = streamMetaRef.current
    if (meta) {
      if (commit) {
        commitPending()
        useNexusStore.getState().updateChatMessage(meta.conversationId, meta.messageId, { status: 'complete' })
      }
      streamMetaRef.current = null
    }
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsStreaming(false)
  }

  const finishStream = React.useCallback((conversationId: string, messageId: string, meta: { latencyMs?: number; promptTokens?: number; completionTokens?: number }) => {
    commitPending()
    streamMetaRef.current = null
    controllerRef.current = null
    setIsStreaming(false)
    useNexusStore.getState().setAIStatus('idle')
    updateChatMessage(conversationId, messageId, {
      status: 'complete',
      latencyMs: meta.latencyMs,
      promptTokens: meta.promptTokens,
      completionTokens: meta.completionTokens,
      model: aiConfig.model,
    })
    logAIRequestComplete(`${aiConfig.model} • ${meta.latencyMs != null ? `${meta.latencyMs}ms` : 'stream complete'}`, {
      model: aiConfig.model,
      latencyMs: meta.latencyMs,
      promptTokens: meta.promptTokens,
      completionTokens: meta.completionTokens,
    })
    setTransmission(null)
    sfx.emit('ai-complete')
  }, [aiConfig.model, updateChatMessage])

  const handleStreamError = React.useCallback((conversationId: string, messageId: string, err: { code: string; message: string }) => {
    // If the stream was already finalized (unmount / switch / clear), ignore the late error.
    if (controllerRef.current === null) return

    commitPending()
    streamMetaRef.current = null
    controllerRef.current = null
    setIsStreaming(false)
    useNexusStore.getState().setAIStatus('idle')

    if (err.code === 'aborted') {
      updateChatMessage(conversationId, messageId, { status: 'complete', stopped: true, model: aiConfig.model })
      logLine('Generation stopped by operator', 'info', 'AI')
      addToast({ type: 'info', title: 'Generation stopped', message: 'Partial response retained.' })
      return
    }

    updateChatMessage(conversationId, messageId, { status: 'error', error: { code: err.code, message: err.message }, model: aiConfig.model })
    logAIRequestFailed(`[${err.code}] ${err.message}`, { code: err.code })
    addToast({ type: 'error', title: 'AI request failed', message: err.message })
    setTransmission(null)
    sfx.emit('ai-error', err.code)
  }, [aiConfig.model, updateChatMessage, addToast])

  const sendMessage = React.useCallback((rawText: string) => {
    const text = rawText.trim()
    if (!text) return
    const store = useNexusStore.getState()

    let conversationId = store.activeConversationId
    if (!conversationId || !store.conversations.some((c) => c.id === conversationId)) {
      conversationId = store.addConversation()
    }
    const conv = store.conversations.find((c) => c.id === conversationId)!

    // Title from the first user message
    if (conv.messages.length === 0 || conv.title === 'New session') {
      store.updateConversation(conversationId, { title: text.length > 42 ? `${text.slice(0, 42)}…` : text })
    }

    const userMessageId = store.addChatMessage(conversationId, { role: 'user', content: text, status: 'complete' })
    const assistantMessageId = store.addChatMessage(conversationId, { role: 'assistant', content: '', status: 'pending' })

    // History for context (exclude the message we just added)
    const history = store.conversations
      .find((c) => c.id === conversationId)!
      .messages.filter((m) => m.id !== userMessageId && m.role !== 'system')
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

    setInput('')
    setIsStreaming(true)
    store.setAIStatus('thinking')
    sfx.emit('ai-request')
    logAIRequestStarted(store.aiConfig.model, PROVIDER_META[store.aiConfig.provider].displayName)

    // Cinematic acknowledgement → analyzing
    setTransmission('received')
    if (transmissionTimer.current) clearTimeout(transmissionTimer.current)
    transmissionTimer.current = window.setTimeout(() => setTransmission('analyzing'), 900)

    const controller = new AbortController()
    controllerRef.current = controller
    streamMetaRef.current = { conversationId, messageId: assistantMessageId, content: '', pending: '', timer: null }
    const streamId = ++streamIdRef.current

    void streamChat({
      config: store.aiConfig,
      messages: buildMessages(text, history),
      signal: controller.signal,
      callbacks: {
        onToken: (delta) => {
          if (streamIdRef.current !== streamId) return
          if (!streamMetaRef.current?.content && !streamMetaRef.current?.pending) {
            store.updateChatMessage(conversationId, assistantMessageId, { status: 'streaming' })
            store.setAIStatus('responding')
            setTransmission(null)
            sfx.emit('ai-token')
          }
          flushScheduler(delta)
        },
        onDone: (meta) => {
          if (streamIdRef.current !== streamId) return
          finishStream(conversationId, assistantMessageId, meta)
        },
        onError: (err) => {
          if (streamIdRef.current !== streamId) return
          handleStreamError(conversationId, assistantMessageId, err)
        },
      },
    })
  }, [finishStream, handleStreamError])

  const handleRegenerate = () => {
    const conv = activeConversation
    if (!conv || isStreaming) return
    const lastUser = [...conv.messages].reverse().find((m) => m.role === 'user')
    if (!lastUser) return

    // Remove the trailing assistant message(s) and the user message that prompted them,
    // then re-send the same prompt so the exchange is regenerated in place.
    const messagesCopy = [...conv.messages]
    while (messagesCopy.length > 0 && messagesCopy[messagesCopy.length - 1].role !== 'user') {
      messagesCopy.pop()
    }
    if (messagesCopy.length > 0 && messagesCopy[messagesCopy.length - 1].role === 'user') {
      messagesCopy.pop()
    }
    updateConversation(conv.id, { messages: messagesCopy })
    sendMessage(lastUser.content)
  }

  const handleStop = () => {
    controllerRef.current?.abort()
  }

  const handleClear = () => {
    if (!activeConversation) return
    if (isStreaming) stopCurrentStream(true)
    clearConversationMessages(activeConversation.id)
    logLine('Conversation cleared', 'info', 'AI')
  }

  const handleNewChat = () => {
    if (isStreaming) stopCurrentStream(true)
    addConversation()
    setShowHistory(false)
  }

  const handleExport = () => {
    if (!activeConversation) return
    const blob = new Blob([JSON.stringify(activeConversation, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexus-conversation-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  /* Consume a prompt handed off from the command palette */
  React.useEffect(() => {
    if (pendingAIPrompt) {
      setPendingAIPrompt(null)
      sendMessage(pendingAIPrompt)
    }
  }, [pendingAIPrompt, setPendingAIPrompt, sendMessage])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      if (isStreaming) handleStop()
      else sendMessage(input)
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (!isStreaming) sendMessage(input)
    }
  }

  const copyMessage = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      setTimeout(() => setCopiedId(null), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }

  const connectionDot = connection.status === 'connected'
    ? 'bg-nexus-accent'
    : connection.status === 'error'
      ? 'bg-nexus-danger'
      : 'bg-nexus-fg-muted'

  return (
    <div className="space-y-4 animate-in animate-slide-up h-[calc(100vh-8.5rem)] min-h-[520px] flex flex-col">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Live core — the shader reacts to AI status (pulses while thinking/responding) */}
          <div className="relative flex-shrink-0 w-11 h-11 rounded-xl overflow-hidden border border-nexus-border/60 shadow-glow">
            <NeuralCore intensity={1.2} className="rounded-xl" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-nexus-fg tracking-tight">AI Core</h1>
              <Badge variant={isDemo ? 'warning' : 'success'} className="text-[10px] font-mono uppercase tracking-wider">
                {isDemo ? 'demo mode' : 'live'}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-nexus-fg-muted font-mono mt-0.5 min-w-0">
              <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', connectionDot)} />
              <span className="truncate">{PROVIDER_META[aiConfig.provider].displayName} • {aiConfig.model}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setShowHistory((v) => !v)} aria-label="Toggle history">
            <History className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleExport} aria-label="Export conversation" title="Export conversation">
            <Download className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={handleClear} aria-label="Clear conversation" title="Clear conversation">
            <Trash2 className="w-4 h-4" />
          </Button>
          <Button size="sm" onClick={handleNewChat}>
            <Plus className="w-4 h-4" />
            New Session
          </Button>
        </div>
      </motion.div>

      <div className="flex-1 min-h-0 flex gap-4">
        {/* Conversation history (desktop) */}
        <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col glass-strong rounded-2xl border border-nexus-border overflow-hidden">
          <div className="px-4 py-3 border-b border-nexus-border flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-nexus-fg-muted">Sessions</span>
            <span className="text-[10px] font-mono text-nexus-fg-muted">{conversations.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-hide p-2 space-y-1">
            {conversations.map((conv) => (
              <ConversationRow
                key={conv.id}
                conv={conv}
                active={conv.id === activeConversationId}
                onSelect={() => {
                  if (isStreaming) stopCurrentStream(true)
                  setActiveConversation(conv.id)
                }}
                onDelete={() => {
                  if (isStreaming) stopCurrentStream(true)
                  deleteConversation(conv.id)
                }}
              />
            ))}
            {conversations.length === 0 && (
              <p className="text-xs text-nexus-fg-muted text-center py-8">No sessions yet</p>
            )}
          </div>
        </aside>

        {/* Chat column */}
        <div className="relative flex-1 min-w-0 flex flex-col glass-strong rounded-2xl border border-nexus-border overflow-hidden">
          <CornerMarks color="border-nexus-accent/25" size={10} />
          <div
            ref={scrollRef}
            onScroll={(e) => {
              const el = e.currentTarget
              nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140
            }}
            className="flex-1 overflow-y-auto scrollbar-hide"
          >
            <div className="px-4 md:px-6 py-5 space-y-5">
              {messages.length === 0 && !isStreaming && (
                <EmptyState onPick={sendMessage} demo={isDemo} />
              )}
              {messages.map((message, index) => (
                <MessageRow
                  key={message.id}
                  message={message}
                  isLast={index === messages.length - 1}
                  isStreaming={isStreaming && index === messages.length - 1 && message.role === 'assistant'}
                  onRegenerate={handleRegenerate}
                  onStop={handleStop}
                  onCopy={() => copyMessage(message)}
                  copied={copiedId === message.id}
                />
              ))}

              {/* Cinematic transmission acknowledgement */}
              <AnimatePresence>
                {transmission && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="flex justify-center"
                  >
                    <div
                      className={cn(
                        'flex items-center gap-2.5 rounded-full border px-4 py-1.5 font-mono text-[10px] tracking-[0.3em]',
                        transmission === 'received'
                          ? 'border-nexus-accent/30 bg-nexus-accent/10 text-nexus-accent'
                          : 'border-nexus-blue/30 bg-nexus-blue/10 text-nexus-blue'
                      )}
                    >
                      {transmission === 'received' ? (
                        <>
                          <span className="relative flex w-1.5 h-1.5">
                            <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-60 animate-ping" />
                            <span className="relative inline-flex rounded-full w-1.5 h-1.5 bg-current" />
                          </span>
                          REQUEST RECEIVED
                        </>
                      ) : (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                          ANALYZING
                          <span className="flex gap-0.5">
                            {[0, 1, 2].map((i) => (
                              <span key={i} className="w-0.5 h-0.5 rounded-full bg-current animate-bounce" style={{ animationDelay: `${i * 130}ms` }} />
                            ))}
                          </span>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-nexus-border p-3 md:p-4">
            <div className="relative rounded-xl border border-nexus-border bg-nexus-bg-secondary/80 focus-within:border-nexus-accent/60 focus-within:ring-1 focus-within:ring-nexus-accent/40 transition-all">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={Math.min(6, Math.max(1, input.split('\n').length))}
                placeholder={isStreaming ? 'Response streaming — press Enter to stop…' : 'Transmit to the NEXUS core…  (Enter to send, Shift+Enter for newline)'}
                className="w-full bg-transparent resize-none outline-none px-4 pt-3.5 pb-11 text-sm text-nexus-fg placeholder-nexus-fg-muted/60 font-mono"
                spellCheck={false}
              />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
                <span className="text-[10px] font-mono text-nexus-fg-muted flex items-center gap-1.5">
                  <Terminal className="w-3 h-3 text-nexus-accent" />
                  {isDemo ? 'DEMO' : aiConfig.model}
                </span>
                <div className="flex items-center gap-2 pointer-events-auto">
                  {isStreaming ? (
                    <Button size="sm" variant="danger" onClick={handleStop}>
                      <Square className="w-3.5 h-3.5" />
                      Stop
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => sendMessage(input)} disabled={!input.trim()}>
                      <CornerDownLeft className="w-3.5 h-3.5" />
                      Send
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <p className="text-[10px] text-nexus-fg-muted mt-2 px-1">
              {isDemo
                ? 'Demo provider active — responses are simulated. Configure a real provider in Settings → AI Engine.'
                : 'Requests may route through the NEXUS relay. Keys never appear in this interface.'}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile history drawer */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 z-40 bg-nexus-bg/70 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed inset-y-0 left-0 z-50 w-[264px] glass-strong border-r border-nexus-border lg:hidden flex flex-col"
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-nexus-border">
                <span className="text-xs font-mono uppercase tracking-[0.2em] text-nexus-fg-muted">Sessions</span>
                <button onClick={() => setShowHistory(false)} className="text-nexus-fg-muted hover:text-nexus-fg" aria-label="Close history">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {conversations.map((conv) => (
                  <ConversationRow
                    key={conv.id}
                    conv={conv}
                    active={conv.id === activeConversationId}
                    onSelect={() => {
                      if (isStreaming) stopCurrentStream(true)
                      setActiveConversation(conv.id)
                      setShowHistory(false)
                    }}
                    onDelete={() => deleteConversation(conv.id)}
                  />
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------------ */

const ConversationRow = ({ conv, active, onSelect, onDelete }: {
  conv: ChatConversation
  active: boolean
  onSelect: () => void
  onDelete: () => void
}) => {
  const count = conv.messages.filter((m) => m.role === 'user').length
  const time = new Date(conv.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <div
      className={cn(
        'group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer transition-colors',
        active ? 'bg-nexus-accent/10 text-nexus-accent' : 'hover:bg-nexus-bg-tertiary text-nexus-fg-secondary'
      )}
      onClick={onSelect}
    >
      <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium truncate text-nexus-fg">{conv.title}</div>
        <div className="text-[10px] font-mono text-nexus-fg-muted">{count} messages • {time}</div>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete() }}
        className="opacity-0 group-hover:opacity-100 text-nexus-fg-muted hover:text-nexus-danger transition-opacity flex-shrink-0"
        aria-label="Delete session"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

const EmptyState = ({ onPick, demo }: { onPick: (prompt: string) => void; demo: boolean }) => (
  <div className="py-10 flex flex-col items-center text-center">
    <div className="relative mb-5">
      <div className="absolute inset-0 bg-nexus-accent/20 blur-2xl rounded-full" />
      <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-nexus-accent to-nexus-blue flex items-center justify-center shadow-glow-lg">
        <BrainCircuit className="w-8 h-8 text-nexus-bg" />
      </div>
    </div>
    <h2 className="text-2xl font-bold text-nexus-fg tracking-tight">NEXUS AI Core</h2>
    <p className="text-sm text-nexus-fg-muted mt-1.5 max-w-md">
      {demo
        ? 'Operational in demo mode — intelligence is simulated until a provider is configured.'
        : 'Command core online. Transmit a request to begin.'}
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-7 w-full max-w-lg">
      {suggestions.map((s) => (
        <button
          key={s.label}
          onClick={() => onPick(s.prompt)}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-nexus-border glass-hover text-left group"
        >
          <div className="w-9 h-9 rounded-lg bg-nexus-accent/10 text-nexus-accent flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
            <s.icon className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-medium text-nexus-fg">{s.label}</div>
            <div className="text-[11px] text-nexus-fg-muted mt-0.5">Transmit to the core</div>
          </div>
        </button>
      ))}
    </div>
  </div>
)

/* ------------------------------------------------------------------ */

const ThinkingIndicator = () => (
  <div className="flex items-center gap-2 py-1 font-mono text-xs text-nexus-warning">
    <span className="relative flex w-2 h-2">
      <span className="absolute inline-flex h-full w-full rounded-full bg-nexus-warning opacity-60 animate-ping" />
      <span className="relative inline-flex rounded-full w-2 h-2 bg-nexus-warning" />
    </span>
    THINKING
    <span className="flex gap-0.5">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-1 h-1 rounded-full bg-nexus-warning animate-bounce" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  </div>
)

const MessageRow = React.memo(({ message, isLast, isStreaming, onRegenerate, onStop, onCopy, copied }: {
  message: ChatMessage
  isLast: boolean
  isStreaming: boolean
  onRegenerate: () => void
  onStop: () => void
  onCopy: () => void
  copied: boolean
}) => {
  const time = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

  if (message.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="max-w-[85%] md:max-w-[70%]">
          <div className="flex items-center justify-end gap-2 mb-1.5">
            <span className="text-[10px] font-mono text-nexus-fg-muted">OPERATOR • {time}</span>
          </div>
          <div className="rounded-2xl rounded-tr-md bg-nexus-accent/10 border border-nexus-accent/25 px-4 py-3 text-sm text-nexus-fg whitespace-pre-wrap break-words">
            {message.content}
          </div>
        </div>
      </motion.div>
    )
  }

  if (message.role === 'system') {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-center">
        <span className="text-[11px] font-mono text-nexus-fg-muted bg-nexus-bg-tertiary/60 border border-nexus-border rounded-full px-3 py-1">
          {message.content}
        </span>
      </motion.div>
    )
  }

  const isError = message.status === 'error'
  const isPending = message.status === 'pending'

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex">
      <div className="max-w-full w-full">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="w-5 h-5 rounded-md bg-gradient-to-br from-nexus-accent to-nexus-blue flex items-center justify-center">
            <BrainCircuit className="w-3 h-3 text-nexus-bg" />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-nexus-accent">Nexus Core</span>
          <span className="text-[10px] font-mono text-nexus-fg-muted">{time}</span>
          {message.model && !isError && (
            <span className="text-[10px] font-mono text-nexus-fg-muted truncate">{message.model}</span>
          )}
          {message.stopped && <Badge variant="warning" className="text-[9px] font-mono uppercase">stopped</Badge>}
        </div>

        <div className={cn(
          'rounded-2xl rounded-tl-md border px-4 py-3.5',
          isError
            ? 'border-nexus-danger/40 bg-nexus-danger/5'
            : 'border-nexus-border bg-nexus-bg-secondary/60'
        )}>
          {isPending && <ThinkingIndicator />}

          {(isStreaming || message.content) && !isError && (
            <div className="relative">
              <Markdown content={message.content} />
              {isStreaming && <span className="inline-block w-2 h-4 align-middle bg-nexus-accent/80 animate-pulse ml-0.5" />}
            </div>
          )}

          {isError && message.error && (
            <div>
              <div className="flex items-center gap-2 text-nexus-danger font-mono text-sm">
                <ShieldAlert className="w-4 h-4" />
                <span className="uppercase tracking-wider text-xs">[{message.error.code}]</span>
              </div>
              <p className="text-sm text-nexus-fg-secondary mt-2">{message.error.message}</p>
              <div className="mt-3 flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={onRegenerate}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </Button>
                <Button size="sm" variant="ghost" onClick={onStop}>
                  <X className="w-3.5 h-3.5" />
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {message.status === 'complete' && !isError && message.content && (
            <div className="flex items-center gap-3 mt-3 pt-2.5 border-t border-nexus-border/60">
              <button onClick={onCopy} className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-nexus-fg-muted hover:text-nexus-fg transition-colors" aria-label="Copy response">
                {copied ? <Check className="w-3 h-3 text-nexus-accent" /> : <Copy className="w-3 h-3" />}
                {copied ? 'copied' : 'copy'}
              </button>
              <button onClick={onRegenerate} className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-nexus-fg-muted hover:text-nexus-fg transition-colors" aria-label="Regenerate response">
                <RefreshCw className="w-3 h-3" />
                regenerate
              </button>
              {isLast && isStreaming && (
                <button onClick={onStop} className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-nexus-danger hover:text-nexus-danger/80 transition-colors" aria-label="Stop generation">
                  <Square className="w-3 h-3" />
                  stop
                </button>
              )}
              {message.latencyMs != null && (
                <span className="ml-auto text-[10px] font-mono text-nexus-fg-muted">
                  {message.completionTokens != null && `${message.completionTokens} tok • `}{message.latencyMs}ms
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
})
MessageRow.displayName = 'MessageRow'

export { AIConsole }
