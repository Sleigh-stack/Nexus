'use client'

/**
 * Audio-ready design: NEXUS emits lifecycle events that a future sound engine
 * can subscribe to. Silent by default — the experience must be perfect with
 * audio disabled.
 *
 * Events:
 *  boot-start        boot sequence begins
 *  boot-complete     boot sequence finished
 *  navigate          view changed (payload: view id)
 *  command           command palette action executed
 *  ai-request        AI request transmitted
 *  ai-token          first stream token received
 *  ai-complete       AI response finished
 *  ai-error          AI request failed (payload: error code)
 *  success           generic success feedback
 *  error             generic error feedback
 */

type SoundEvent =
  | 'boot-start'
  | 'boot-complete'
  | 'navigate'
  | 'command'
  | 'ai-request'
  | 'ai-token'
  | 'ai-complete'
  | 'ai-error'
  | 'success'
  | 'error'

type Listener = (payload?: unknown) => void

const listeners = new Map<SoundEvent, Set<Listener>>()

const sfx = {
  emit(event: SoundEvent, payload?: unknown) {
    listeners.get(event)?.forEach((fn) => fn(payload))
  },
  on(event: SoundEvent, fn: Listener) {
    if (!listeners.has(event)) listeners.set(event, new Set())
    listeners.get(event)!.add(fn)
    return () => listeners.get(event)?.delete(fn)
  },
}

export { sfx }
export type { SoundEvent }
