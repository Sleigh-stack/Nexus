import { useNexusStore } from '@/store/nexusStore'
import type { ActivityEventType, ActivityEventStatus, SystemLogLevel } from '@/types'

export interface NexusEventOptions {
  type: ActivityEventType
  message: string
  status?: ActivityEventStatus
  level?: SystemLogLevel
  metadata?: Record<string, unknown>
  source?: string
  toast?: boolean
}

/** Emit a real NEXUS event: activity stream entry + system log line (+ optional toast). */
export function nexusEvent(options: NexusEventOptions) {
  const { type, message, status = 'info', level = status === 'error' ? 'error' : status === 'success' ? 'success' : 'info', metadata, source, toast } = options
  const store = useNexusStore.getState()

  store.addActivityEvent({ type, message, status, metadata })
  store.addLogEntry({ level, message, source })

  if (toast) {
    store.addToast({
      type: status === 'error' ? 'error' : status === 'success' ? 'success' : 'info',
      title: source ?? 'NEXUS',
      message,
    })
  }
}

export function logLine(message: string, level: SystemLogLevel = 'info', source?: string) {
  useNexusStore.getState().addLogEntry({ level, message, source })
}

/** Short, technical message for the system console. */
export function logCommand(command: string, detail?: string) {
  nexusEvent({
    type: 'command',
    message: detail ? `Command executed: ${command} — ${detail}` : `Command executed: ${command}`,
    status: 'success',
    level: 'success',
    source: 'CMD',
    metadata: { command },
  })
}

export function logAIRequestStarted(model: string, provider: string) {
  nexusEvent({
    type: 'ai',
    message: `AI request started — ${model} via ${provider}`,
    status: 'pending',
    level: 'info',
    source: 'AI',
    metadata: { model, provider },
  })
}

export function logAIRequestComplete(detail: string, metadata?: Record<string, unknown>) {
  nexusEvent({
    type: 'ai',
    message: `AI request completed — ${detail}`,
    status: 'success',
    level: 'success',
    source: 'AI',
    metadata,
  })
}

export function logAIRequestFailed(detail: string, metadata?: Record<string, unknown>) {
  nexusEvent({
    type: 'error',
    message: `AI request failed — ${detail}`,
    status: 'error',
    level: 'error',
    source: 'AI',
    metadata,
  })
}

export function logScanCompleted(detail: string, metadata?: Record<string, unknown>) {
  nexusEvent({
    type: 'analysis',
    message: `Project scanned — ${detail}`,
    status: 'success',
    level: 'success',
    source: 'SCAN',
    metadata,
  })
}

export function logBuildStarted() {
  nexusEvent({ type: 'build', message: 'Build started — npm run build', status: 'pending', level: 'info', source: 'BUILD' })
}

export function logBuildResult(success: boolean, durationMs: number, detail?: string) {
  nexusEvent({
    type: 'build',
    message: success ? `Build passed — ${Math.round(durationMs / 1000)}s${detail ? ` (${detail})` : ''}` : `Build failed${detail ? ` — ${detail}` : ''}`,
    status: success ? 'success' : 'error',
    level: success ? 'success' : 'error',
    source: 'BUILD',
    metadata: { durationMs, success },
  })
}
