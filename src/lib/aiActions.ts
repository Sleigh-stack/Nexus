import { useNexusStore } from '@/store/nexusStore'
import type { ActivityEventType, ActivityEventStatus } from '@/types'
import { nexusEvent } from './telemetry'

let actionTimers: ReturnType<typeof setTimeout>[] = []

function clearPending() {
  actionTimers.forEach(clearTimeout)
  actionTimers = []
}

/**
 * Runs the NEXUS action pipeline: thinking -> processing -> responding -> idle,
 * emitting activity events and system-log entries along the way.
 * Used for clearly-labeled simulated operations (e.g. notification checks).
 */
export function runAIAction(
  title: string,
  options: {
    message?: string
    type?: ActivityEventType
    duration?: number
    status?: ActivityEventStatus
  } = {}
) {
  const {
    message = title,
    type = 'analysis',
    duration = 2400,
    status = 'success',
  } = options

  const store = useNexusStore.getState()
  store.setAIStatus('thinking')

  nexusEvent({
    type,
    message: `${title} — initiated`,
    status: 'pending',
    level: 'info',
    source: 'OP',
    toast: true,
  })

  actionTimers.push(
    setTimeout(() => {
      useNexusStore.getState().setAIStatus('processing')
      useNexusStore.getState().addLogEntry({ level: 'info', message: `${title} — processing`, source: 'OP' })
    }, Math.round(duration * 0.4))
  )

  actionTimers.push(
    setTimeout(() => {
      useNexusStore.getState().setAIStatus('responding')
      nexusEvent({
        type,
        message,
        status,
        source: 'OP',
        metadata: { simulated: true },
      })
      useNexusStore.getState().addToast({ type: status === 'error' ? 'error' : status === 'success' ? 'success' : 'info', title: 'Complete', message })
    }, duration)
  )

  actionTimers.push(
    setTimeout(() => {
      useNexusStore.getState().setAIStatus('idle')
    }, duration + 900)
  )
}

export function clearAIActions() {
  clearPending()
  useNexusStore.getState().setAIStatus('idle')
}
