import { AIClientError, PROVIDER_META, type AIConfig, type AIProvider, type ProviderKind, type TestResult } from './types.ts'

/* ------------------------------------------------------------------ */
/* Shared OpenAI-compatible streaming core (works in browser + Node)   */
/* ------------------------------------------------------------------ */

const DEFAULT_TIMEOUT_MS = 45_000

function jsonError(status: number, body: string): AIClientError {
  let detail = ''
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string; type?: string; code?: string } }
    detail = parsed.error?.message ?? ''
  } catch {
    detail = body.slice(0, 200)
  }

  if (status === 401 || status === 403) {
    return new AIClientError('auth', `Authentication failed (HTTP ${status}). ${detail}`.trim(), { status, technical: detail })
  }
  if (status === 429) {
    return new AIClientError('rate_limit', `Rate limit exceeded (HTTP ${status}). ${detail}`.trim(), { status, technical: detail })
  }
  if (status === 404) {
    return new AIClientError('invalid_model', `Model or endpoint not found (HTTP ${status}). ${detail}`.trim(), { status, technical: detail })
  }
  if (status >= 500) {
    return new AIClientError('provider_unavailable', `Provider server error (HTTP ${status}). ${detail}`.trim(), { status, technical: detail })
  }
  return new AIClientError('server', `Unexpected provider response (HTTP ${status}). ${detail}`.trim(), { status, technical: detail })
}

/** Robust incremental SSE parser: buffers partial lines across chunks. */
export function createSSEParser(onData: (data: string) => void) {
  let buffer = ''
  return {
    push(chunk: string) {
      buffer += chunk
      let idx: number
      while ((idx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, '')
        buffer = buffer.slice(idx + 1)
        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim()
          if (payload) onData(payload)
        }
      }
    },
    flush() {
      const line = buffer.trim()
      buffer = ''
      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim()
        if (payload) onData(payload)
      }
    },
  }
}

async function readErrorBody(res: Response): Promise<string> {
  try {
    return await res.text()
  } catch {
    return ''
  }
}

export function createOpenAICompatibleProvider(kind: Exclude<ProviderKind, 'demo'>): AIProvider {
  const meta = PROVIDER_META[kind]

  async function doFetch(config: AIConfig, path: string, body: unknown, signal: AbortSignal): Promise<Response> {
    const url = `${config.baseUrl.replace(/\/+$/, '')}${path}`
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(kind === 'openrouter' ? { 'HTTP-Referer': 'http://localhost:5173', 'X-Title': 'NEXUS AI Command Center' } : {}),
    }
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`

    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      })
    } catch (err) {
      if (signal.aborted) throw new AIClientError('aborted', 'Request aborted.', { technical: String(err) })
      throw new AIClientError('network', `Network failure while contacting ${config.baseUrl}.`, { technical: String(err) })
    }

    if (!res.ok) {
      const bodyText = await readErrorBody(res)
      throw jsonError(res.status, bodyText)
    }
    return res
  }

  return {
    kind,
    displayName: meta.displayName,
    defaultBaseUrl: meta.defaultBaseUrl,
    defaultModel: meta.defaultModel,

    async streamChat({ config, messages, signal, callbacks, onFirstToken }) {
      const controller = new AbortController()
      const outerAbort = () => controller.abort()
      signal.addEventListener('abort', outerAbort)
      const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)
      let firstToken = false

      try {
        const res = await doFetch(config, '/chat/completions', {
          model: config.model,
          messages,
          stream: true,
          temperature: config.temperature,
          max_tokens: config.maxTokens || undefined,
        }, controller.signal)

        if (!res.body) throw new AIClientError('empty_response', 'Provider returned no response body.')

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        const parser = createSSEParser((payload) => {
          if (payload === '[DONE]') return
          let parsed: { choices?: { delta?: { content?: string }; message?: { content?: string } }[] }
          try {
            parsed = JSON.parse(payload)
          } catch {
            return
          }
          const delta = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content
          if (delta) {
            if (!firstToken) {
              firstToken = true
              onFirstToken?.()
            }
            callbacks.onToken(delta)
          }
        })

        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          parser.push(decoder.decode(value, { stream: true }))
        }
        parser.flush()

        if (signal.aborted) throw new AIClientError('aborted', 'Generation stopped by the operator.')

        if (!firstToken) {
          throw new AIClientError('empty_response', 'Provider returned an empty response.', { technical: 'No content tokens were received.' })
        }

        callbacks.onDone({ model: config.model })
      } catch (err) {
        if (signal.aborted) {
          callbacks.onError(new AIClientError('aborted', 'Generation stopped by the operator.'))
          return
        }
        if (err instanceof AIClientError) {
          callbacks.onError(err)
          return
        }
        callbacks.onError(new AIClientError('malformed_response', 'Provider returned a malformed response.', { technical: String(err) }))
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort', outerAbort)
        controller.abort()
      }
    },

    async test(config, signal): Promise<TestResult> {
      const start = performance.now()
      const controller = new AbortController()
      const outerAbort = () => controller.abort()
      signal.addEventListener('abort', outerAbort)
      const timer = setTimeout(() => controller.abort(), 10_000)
      try {
        const res = await doFetch(config, '/chat/completions', {
          model: config.model,
          messages: [{ role: 'user', content: 'ping' }],
          stream: false,
          max_tokens: 1,
        }, controller.signal)
        const body = await res.text()
        let parsed: { model?: string }
        try {
          parsed = JSON.parse(body)
        } catch {
          throw new AIClientError('malformed_response', 'Provider returned a malformed response.', { technical: body.slice(0, 300) })
        }
        return { ok: true, latencyMs: Math.round(performance.now() - start), model: parsed.model ?? config.model }
      } catch (err) {
        if (err instanceof AIClientError) {
          return { ok: false, latencyMs: Math.round(performance.now() - start), model: config.model, error: err }
        }
        return {
          ok: false,
          latencyMs: Math.round(performance.now() - start),
          model: config.model,
          error: new AIClientError('network', 'Connection failed.', { technical: String(err) }),
        }
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort', outerAbort)
        controller.abort()
      }
    },
  }
}

/* ------------------------------------------------------------------ */
/* Demo provider — honest, labeled, no network                        */
/* ------------------------------------------------------------------ */

function buildDemoResponse(prompt: string): string {
  const p = prompt.toLowerCase()

  if (p.includes('deploy') || p.includes('deployment plan')) {
    return [
      '## Deployment Plan',
      '',
      'I analyzed the target environment and prepared a staged rollout. This is **demo output** — no real deployment was triggered.',
      '',
      '| Stage | Action | Window | Risk |',
      '| --- | --- | --- | --- |',
      '| 1 | Build & bundle | 2 min | Low |',
      '| 2 | Canary 10% | 15 min | Low |',
      '| 3 | Rollout 50% | 30 min | Med |',
      '| 4 | Full promotion | 10 min | Low |',
      '',
      '```ts',
      "const plan = deploy({\n  strategy: 'canary',\n  stages: [10, 50, 100],\n  rollback: { auto: true, threshold: 0.01 },\n})",
      '```',
      '',
      '> Rollback is automated if error rate exceeds 1%.',
      '',
      'Execute with `/deploy` in the command palette when ready.',
    ].join('\n')
  }

  if (p.includes('analyze') || p.includes('scan') || p.includes('explain')) {
    return [
      '## Codebase Analysis',
      '',
      'Demo analysis of the workspace. Structure, dependencies and health are measured for real — reasoning about them here is simulated.',
      '',
      '- **Structure**: detected a Vite + React + TypeScript project',
      '- **Health**: build script present, dependencies resolved',
      '- **Notable**: three.js and recharts are the heaviest vendors',
      '',
      '```json',
      '{ "language": "TypeScript", "framework": "React 19", "bundler": "Vite" }',
      '```',
      '',
      'Open the **Projects → Workspace Intelligence** panel for measured data.',
    ].join('\n')
  }

  if (p.includes('status') || p.includes('health') || p.includes('system')) {
    return [
      '## System Status',
      '',
      '| Component | Status |',
      '| --- | --- |',
      '| AI Core | ● Ready |',
      '| Browser session | ● Online |',
      '| Network link | ● Connected |',
      '| Memory | see System view |',
      '',
      'The System view reports **real browser metrics** where the platform allows and marks the rest clearly as simulated.',
    ].join('\n')
  }

  if (p.includes('help') || p === '/help') {
    return [
      '## NEXUS Commands',
      '',
      '| Command | Action |',
      '| --- | --- |',
      '| `/ask <prompt>` | Ask the AI core anything |',
      '| `/analyze` | Scan the workspace |',
      '| `/projects` | Open projects |',
      '| `/system` | System status |',
      '| `/activity` | Activity stream |',
      '| `/analytics` | Analytics view |',
      '| `/settings` | Configuration |',
      '| `/model` | Model control |',
      '| `/clear` | Clear conversation |',
      '',
      'You can also just type a question — the command palette routes natural language here.',
    ].join('\n')
  }

  const responses = [
    [
      'Understood. Here is my assessment:',
      '',
      'The request is well-scoped. I would approach it in three phases:',
      '',
      '1. **Instrument** the critical path with telemetry',
      '2. **Measure** a baseline before any change',
      '3. **Optimize** only what the data supports',
      '',
      '```bash',
      'nexus run --baseline --capture trace',
      '```',
      '',
      '> This response is generated by the **demo provider** — configure a real provider in Settings → AI Engine for live intelligence.',
    ].join('\n'),
    [
      '## Analysis',
      '',
      'Here is what stands out from the available context:',
      '',
      '- The system has **no blocking issues** right now',
      '- Two areas are worth attention',
      '',
      '```ts',
      'const signals = await nexus.metrics()\nreturn signals.filter(s => s.confidence > 0.8)',
      '```',
      '',
      'Want me to dive deeper into either area?',
    ].join('\n'),
    [
      'Processing complete.',
      '',
      '| Metric | Value |',
      '| --- | --- |',
      '| Tokens | ~412 |',
      '| Latency | 8 ms/token |',
      '| Confidence | 0.94 |',
      '',
      '```ts',
      'interface Result {\n  ok: true\n  summary: string\n}',
      '```',
      '',
      'The result is cached in the conversation log for later reference.',
    ].join('\n'),
  ]
  return responses[Math.floor(Math.random() * responses.length)]
}

function tokenize(text: string): string[] {
  // Split into ~3-6 char chunks for a smooth streaming feel.
  const chunks: string[] = []
  let i = 0
  while (i < text.length) {
    const take = 3 + Math.floor(Math.random() * 4)
    chunks.push(text.slice(i, i + take))
    i += take
  }
  return chunks
}

export const DemoProvider: AIProvider = {
  kind: 'demo',
  displayName: PROVIDER_META.demo.displayName,
  defaultBaseUrl: '',
  defaultModel: PROVIDER_META.demo.defaultModel,

  async streamChat({ config, messages, signal, callbacks, onFirstToken }) {
    const userMessage = [...messages].reverse().find((m) => m.role === 'user')
    const reply = buildDemoResponse(userMessage?.content ?? '')
    const tokens = tokenize(reply)
    const start = performance.now()
    let emitted = 0

    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) {
          reject(new AIClientError('aborted', 'Generation stopped by the operator.'))
          return
        }
        if (emitted >= tokens.length) {
          resolve()
          return
        }
        if (emitted === 0) onFirstToken?.()
        const n = 1 + Math.floor(Math.random() * 2)
        const slice = tokens.slice(emitted, emitted + n).join('')
        emitted += n
        callbacks.onToken(slice)
        setTimeout(tick, 8 + Math.random() * 16)
      }
      // Small "thinking" delay before the first token.
      setTimeout(tick, 350 + Math.random() * 350)
    })

    if (signal.aborted) return
    callbacks.onDone({
      model: config.model,
      latencyMs: Math.round(performance.now() - start),
      promptTokens: userMessage?.content.length ?? 0,
      completionTokens: tokens.length,
    })
  },

  async test(config): Promise<TestResult> {
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 300))
    return { ok: true, latencyMs: 120, model: config.model }
  },
}
