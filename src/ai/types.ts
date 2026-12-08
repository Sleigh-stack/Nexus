export type ProviderKind = 'demo' | 'openai' | 'openrouter' | 'local'

export interface AIConfig {
  provider: ProviderKind
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

export type ConnectionState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'connected'; latencyMs: number; model: string; provider: ProviderKind; testedAt: number }
  | { status: 'error'; code: string; message: string; testedAt: number }

export type AIErrorCode =
  | 'timeout'
  | 'rate_limit'
  | 'invalid_model'
  | 'provider_unavailable'
  | 'network'
  | 'malformed_response'
  | 'empty_response'
  | 'auth'
  | 'server'
  | 'aborted'

export class AIClientError extends Error {
  code: AIErrorCode
  status?: number
  retryable: boolean
  technical: string

  constructor(code: AIErrorCode, message: string, opts: { status?: number; retryable?: boolean; technical?: string } = {}) {
    super(message)
    this.name = 'AIClientError'
    this.code = code
    this.status = opts.status
    this.retryable = opts.retryable ?? ['timeout', 'network', 'rate_limit', 'server', 'provider_unavailable'].includes(code)
    this.technical = opts.technical ?? message
  }
}

export const ERROR_MESSAGES: Record<AIErrorCode, string> = {
  timeout: 'Request timed out. The provider did not respond in time.',
  rate_limit: 'Rate limit exceeded. The provider is throttling requests.',
  invalid_model: 'The configured model is not available on this provider.',
  provider_unavailable: 'The provider is unreachable or returned a server error.',
  network: 'Network failure. Check your connection and try again.',
  malformed_response: 'The provider returned a malformed response.',
  empty_response: 'The provider returned an empty response.',
  auth: 'Authentication failed. Check your API key.',
  server: 'NEXUS relay server error.',
  aborted: 'Generation stopped by the operator.',
}

export interface ProviderMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface StreamCallbacks {
  onToken: (delta: string) => void
  onDone: (meta: { model: string; latencyMs?: number; promptTokens?: number; completionTokens?: number }) => void
  onError: (error: AIClientError) => void
}

export interface ChatStreamOptions {
  config: AIConfig
  messages: ProviderMessage[]
  signal: AbortSignal
  callbacks: StreamCallbacks
  onFirstToken?: () => void
}

export interface TestResult {
  ok: boolean
  latencyMs: number
  model: string
  error?: AIClientError
}

export interface AIProvider {
  kind: ProviderKind
  displayName: string
  defaultBaseUrl: string
  defaultModel: string
  /** Stream a chat completion. Resolves when the stream finishes (or rejects with AIClientError). */
  streamChat(options: ChatStreamOptions): Promise<void>
  /** Lightweight connection + model check. */
  test(config: AIConfig, signal: AbortSignal): Promise<TestResult>
}

export const PROVIDER_META: Record<ProviderKind, { displayName: string; defaultBaseUrl: string; defaultModel: string; hint: string }> = {
  demo: {
    displayName: 'NEXUS Demo',
    defaultBaseUrl: '',
    defaultModel: 'nexus-demo-1',
    hint: 'Simulated local intelligence — no network required.',
  },
  openai: {
    displayName: 'OpenAI-compatible',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    hint: 'Any OpenAI-compatible chat completions endpoint.',
  },
  openrouter: {
    displayName: 'OpenRouter-compatible',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat',
    hint: 'Multi-model gateway. Model names use the vendor/model format.',
  },
  local: {
    displayName: 'Local Provider',
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1',
    hint: 'Local model servers (Ollama, LM Studio, vLLM) with OpenAI-compatible APIs.',
  },
}
