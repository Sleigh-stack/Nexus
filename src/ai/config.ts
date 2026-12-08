import type { AIConfig, ProviderKind } from '@/types'
import { PROVIDER_META } from './types'

export const AI_CONFIG_KEY = 'nexus-ai-config'

/** Client-side defaults. Server-side env (NEXUS_AI_*) is applied through the relay. */
function envDefaults(): Partial<AIConfig> {
  const provider = (import.meta.env.VITE_NEXUS_AI_PROVIDER as ProviderKind | undefined)
  return {
    provider: provider ?? 'demo',
    baseUrl: import.meta.env.VITE_NEXUS_AI_BASE_URL ?? '',
    apiKey: import.meta.env.VITE_NEXUS_AI_API_KEY ?? '',
    model: import.meta.env.VITE_NEXUS_AI_MODEL ?? '',
  }
}

export function defaultAIConfig(): AIConfig {
  const env = envDefaults()
  const meta = PROVIDER_META[env.provider ?? 'demo']
  return {
    provider: env.provider ?? 'demo',
    baseUrl: env.baseUrl || meta.defaultBaseUrl,
    apiKey: env.apiKey ?? '',
    model: env.model || meta.defaultModel,
    temperature: 0.7,
    maxTokens: 2048,
  }
}

export function loadAIConfig(): AIConfig {
  const defaults = defaultAIConfig()
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<AIConfig>
    return {
      ...defaults,
      ...parsed,
      provider: parsed.provider && parsed.provider in PROVIDER_META ? parsed.provider : defaults.provider,
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : defaults.baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : defaults.apiKey,
      model: typeof parsed.model === 'string' && parsed.model ? parsed.model : defaults.model,
      temperature: typeof parsed.temperature === 'number' ? parsed.temperature : defaults.temperature,
      maxTokens: typeof parsed.maxTokens === 'number' ? parsed.maxTokens : defaults.maxTokens,
    }
  } catch {
    return defaults
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config))
  } catch {
    // Storage unavailable — ignore.
  }
}

export function maskKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return '••••'
  return `••••••••${key.slice(-4)}`
}

export function providerLabel(kind: ProviderKind): string {
  return PROVIDER_META[kind].displayName
}
