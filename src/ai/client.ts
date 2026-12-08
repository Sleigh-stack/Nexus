import type { AIConfig } from '@/types'
import { DemoProvider, createOpenAICompatibleProvider } from './providers'
import { AIClientError, type AIErrorCode, type AIProvider, type ChatStreamOptions, type ProviderMessage, type StreamCallbacks, type TestResult } from './types'

export type AIRoute = 'relay' | 'direct' | 'demo'

const CHAT_TIMEOUT_MS = 45_000

export const SYSTEM_PROMPT =
  'You are NEXUS, the command core of an industrial AI operations center. ' +
  'Respond concisely and technically, favoring structured markdown: short headings, tables, and code blocks where useful. ' +
  'Never fabricate system metrics — if asked about live system data you do not have, say what is measured and what is unavailable. ' +
  'Keep responses focused and under ~300 words unless the operator asks for detail.'

let relayCache: { available: boolean; checkedAt: number } | null = null

export async function checkRelay(force = false): Promise<boolean> {
  if (relayCache && !force && Date.now() - relayCache.checkedAt < 60_000) return relayCache.available
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const res = await fetch('/api/ai/ping', { signal: controller.signal })
    const data = (await res.json().catch(() => ({}))) as { available?: boolean }
    relayCache = { available: res.ok && data.available === true, checkedAt: Date.now() }
  } catch {
    relayCache = { available: false, checkedAt: Date.now() }
  } finally {
    clearTimeout(timer)
  }
  return relayCache.available
}

export function getProvider(kind: AIConfig['provider']): AIProvider {
  if (kind === 'demo') return DemoProvider
  return createOpenAICompatibleProvider(kind)
}

/**
 * Decide how a request should be executed:
 *  - demo:   no network, simulated replies
 *  - direct: browser talks straight to the provider (user-configured key)
 *  - relay:  NEXUS dev-server relay holds the key server-side (preferred)
 */
export async function resolveRoute(config: AIConfig): Promise<AIRoute> {
  if (config.provider === 'demo') return 'demo'
  if (config.apiKey && config.baseUrl) return 'direct'
  if (await checkRelay()) return 'relay'
  if (config.baseUrl) return 'direct'
  return 'demo'
}

export function buildMessages(content: string, history: { role: 'user' | 'assistant'; content: string }[]): ProviderMessage[] {
  const messages: ProviderMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }]
  // Compact context window: last 12 turns.
  for (const m of history.slice(-12)) messages.push(m)
  messages.push({ role: 'user', content })
  return messages
}

function abortableSignal(signal: AbortSignal): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal.addEventListener('abort', onAbort)
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS)
  return {
    signal: controller.signal,
    cancel: () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      controller.abort()
    },
  }
}

async function relayChat({ config, messages, signal, callbacks, onFirstToken }: ChatStreamOptions): Promise<void> {
  const { signal: inner, cancel } = abortableSignal(signal)
  let firstToken = false
  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, model: config.model, temperature: config.temperature, maxTokens: config.maxTokens }),
      signal: inner,
    })
    if (!res.ok || !res.body) {
      let detail = ''
      try {
        const body = (await res.json()) as { error?: { message?: string } }
        detail = body.error?.message ?? ''
      } catch {
        // ignore
      }
      throw new AIClientError('server', `NEXUS relay error (HTTP ${res.status}). ${detail}`.trim(), { status: res.status, technical: detail })
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let sawEvent = false

    const handleLine = (line: string) => {
      if (!line.startsWith('data:')) return
      const payload = line.slice(5).trim()
      if (!payload) return
      sawEvent = true
      let evt: { delta?: string; done?: boolean; firstToken?: boolean; error?: { code?: string; message?: string } }
      try {
        evt = JSON.parse(payload)
      } catch {
        return
      }
      if (evt.error) {
        throw new AIClientError(
          (evt.error.code as AIErrorCode) ?? 'server',
          evt.error.message ?? 'Relay reported an error.',
          { technical: evt.error.message }
        )
      }
      if (evt.firstToken && !firstToken) {
        firstToken = true
        onFirstToken?.()
      }
      if (evt.delta) callbacks.onToken(evt.delta)
      if (evt.done) {
        callbacks.onDone({ model: config.model })
      }
    }

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let idx: number
      while ((idx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, '')
        buffer = buffer.slice(idx + 1)
        handleLine(line)
      }
    }
    const tail = buffer.trim()
    if (tail) handleLine(tail)

    if (signal.aborted) throw new AIClientError('aborted', 'Generation stopped by the operator.')
    if (!firstToken && !sawEvent) {
      throw new AIClientError('empty_response', 'Relay returned no response data.')
    }
  } catch (err) {
    if (err instanceof AIClientError) {
      callbacks.onError(err)
      return
    }
    if (signal.aborted) {
      callbacks.onError(new AIClientError('aborted', 'Generation stopped by the operator.'))
      return
    }
    callbacks.onError(new AIClientError('network', 'Failed to reach the NEXUS relay.', { technical: String(err) }))
  } finally {
    cancel()
  }
}

export async function streamChat(options: ChatStreamOptions): Promise<void> {
  const { config, callbacks } = options
  const route = await resolveRoute(config)

  if (route === 'relay') {
    return relayChat(options)
  }

  const provider = getProvider(config.provider)
  try {
    await provider.streamChat(options)
  } catch (err) {
    if (err instanceof AIClientError) {
      callbacks.onError(err)
      return
    }
    callbacks.onError(new AIClientError('malformed_response', 'Provider returned a malformed response.', { technical: String(err) }))
  }
}

export async function testConnection(config: AIConfig): Promise<{ result: TestResult; route: AIRoute }> {
  const route = await resolveRoute(config)
  const controller = new AbortController()

  if (route === 'demo') {
    const result = await DemoProvider.test(config, controller.signal)
    return { result, route }
  }

  if (route === 'relay') {
    const start = performance.now()
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.model }),
        signal: controller.signal,
      })
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        latencyMs?: number
        model?: string
        error?: { code?: string; message?: string }
      }
      if (res.ok && body.ok) {
        return { result: { ok: true, latencyMs: body.latencyMs ?? Math.round(performance.now() - start), model: body.model ?? config.model }, route }
      }
      return {
        result: {
          ok: false,
          latencyMs: Math.round(performance.now() - start),
          model: config.model,
          error: new AIClientError((body.error?.code as AIErrorCode) ?? 'server', body.error?.message ?? 'Relay connection test failed.'),
        },
        route,
      }
    } catch (err) {
      return {
        result: {
          ok: false,
          latencyMs: Math.round(performance.now() - start),
          model: config.model,
          error: new AIClientError('network', 'Failed to reach the NEXUS relay.', { technical: String(err) }),
        },
        route,
      }
    }
  }

  const result = await getProvider(config.provider).test(config, controller.signal)
  return { result, route }
}

export type { StreamCallbacks, TestResult, AIProvider }
