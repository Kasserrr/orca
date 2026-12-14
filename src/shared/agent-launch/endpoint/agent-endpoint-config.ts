import { isTuiAgent } from '../catalog/tui-agent-config'
import type { TuiAgent } from '../catalog/tui-agent'
import { agentEndpointPreset } from './agent-endpoint-presets'

/** Stored custom endpoint for one agent; every field is optional so a partial edit never loses the rest. */
export type AgentEndpointConfig = {
  /** Base URL without its port, normalized (always has a scheme). */
  baseUrl?: string
  /** Explicit port, applied over anything `baseUrl` carried. */
  port?: number
  /** Optional model ID for the custom endpoint (e.g. deepseek-v4.1-flash). */
  model?: string
  /** Overrides the agent's preset endpoint variable name. */
  endpointEnvVar?: string
  /** Overrides the agent's preset API key variable name. */
  apiKeyEnvVar?: string
  /** Plaintext at rest; the launch-settings projection exposes `hasApiKey` instead. */
  apiKey?: string
}

/** What a settings read publishes: the resolved names and URL, never the key itself. */
export type AgentEndpointProjection = {
  /** The URL the launch injects, port applied. */
  baseUrl?: string
  port?: number
  model?: string
  endpointEnvVar?: string
  apiKeyEnvVar?: string
  hasApiKey: boolean
}

export type AgentEndpointPatch = Partial<{
  baseUrl: string | null
  port: number | null
  model: string | null
  endpointEnvVar: string | null
  apiKeyEnvVar: string | null
  apiKey: string
  clearApiKey: true
}>

export const AGENT_ENDPOINT_ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'])
const DEFAULT_PORT_URL = 'http://127.0.0.1'
const MAX_BASE_URL_LENGTH = 2048
const MAX_API_KEY_LENGTH = 8 * 1024

export function isValidAgentEndpointEnvName(name: string): boolean {
  return AGENT_ENDPOINT_ENV_NAME_PATTERN.test(name)
}

/** A scheme-less host gets `https`, or `http` for a loopback address, the usual local proxy. */
function withScheme(raw: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    return raw
  }
  if (raw.startsWith('//')) {
    return `https:${raw}`
  }
  const authority = (raw.split(/[/?#]/)[0] ?? '').toLowerCase().replace(/:\d+$/, '')
  return `${LOCAL_HOSTS.has(authority) ? 'http' : 'https'}://${raw}`
}

/** Parsed `baseUrl` input: a normalized URL without its port, plus the port it carried. */
export type AgentEndpointUrlInput = { url?: string; port?: number } | null

/** `null` when valid, else the reason the settings write rejects it. */
export function parseAgentEndpointUrl(raw: string | null | undefined): AgentEndpointUrlInput {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed) {
    return {}
  }
  if (trimmed.length > MAX_BASE_URL_LENGTH || trimmed.includes('\0')) {
    return null
  }
  let parsed: URL
  try {
    parsed = new URL(withScheme(trimmed))
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null
  }
  const port = parsed.port ? Number(parsed.port) : undefined
  parsed.port = ''
  const url = parsed.toString().replace(/\/$/, '')
  return port === undefined ? { url } : { url, port }
}

/** The port, or `undefined` when empty and `null` when rejected. */
export function parseAgentEndpointPort(
  raw: number | string | null | undefined
): number | undefined | null {
  const text = raw === null || raw === undefined ? '' : String(raw).trim()
  if (!text) {
    return undefined
  }
  if (!/^\d+$/.test(text)) {
    return null
  }
  const port = Number(text)
  return port >= 1 && port <= 65535 ? port : null
}

/** The URL a launch injects. A port alone targets the local proxy at that port. */
export function composeAgentEndpointUrl(
  baseUrl: string | undefined,
  port: number | undefined
): string | undefined {
  if (baseUrl === undefined && port === undefined) {
    return undefined
  }
  let url: URL
  try {
    url = new URL(baseUrl ?? DEFAULT_PORT_URL)
  } catch {
    return undefined
  }
  if (port !== undefined) {
    url.port = String(port)
  }
  return url.toString().replace(/\/$/, '')
}

/** The names an agent's endpoint variables use: the user's overrides, else the preset's. */
export function resolveAgentEndpointEnvNames(
  agent: string,
  config: AgentEndpointConfig | undefined
): { endpointEnvVar?: string; apiKeyEnvVar?: string } {
  const preset = agentEndpointPreset(agent)
  return {
    ...(config?.endpointEnvVar || preset?.endpointEnvVar
      ? { endpointEnvVar: config?.endpointEnvVar || preset?.endpointEnvVar }
      : {}),
    ...(config?.apiKeyEnvVar || preset?.apiKeyEnvVar
      ? { apiKeyEnvVar: config?.apiKeyEnvVar || preset?.apiKeyEnvVar }
      : {})
  }
}

/** The endpoint and key variables a launch adds; empty unless something is actually configured. */
export function agentEndpointEnvVars(
  agent: string,
  config: AgentEndpointConfig | undefined
): Record<string, string> {
  if (!config) {
    return {}
  }
  const names = resolveAgentEndpointEnvNames(agent, config)
  const modelEnvVar = agentEndpointPreset(agent)?.modelEnvVar
  const url = composeAgentEndpointUrl(config.baseUrl, config.port)
  const key = config.apiKey
  const model = config.model
  return {
    ...(names.endpointEnvVar && url ? { [names.endpointEnvVar]: url } : {}),
    ...(names.apiKeyEnvVar && key ? { [names.apiKeyEnvVar]: key } : {}),
    ...(modelEnvVar && model ? { [modelEnvVar]: model } : {})
  }
}

/** The endpoint variables to inject, minus names the user already set (and any the visitor drops). */
export function agentEndpointEnvEntries(
  agent: string,
  config: AgentEndpointConfig | undefined,
  taken: (name: string) => boolean | undefined,
  visitBaseEntry?: (name: string, value: string) => true
): [string, string][] {
  return Object.entries(agentEndpointEnvVars(agent, config)).filter(
    ([name, value]) => !taken(name) && (visitBaseEntry?.(name, value) ?? true)
  )
}

export function projectAgentEndpoint(
  agent: string,
  config: AgentEndpointConfig | undefined
): AgentEndpointProjection | undefined {
  if (!config) {
    return undefined
  }
  const names = resolveAgentEndpointEnvNames(agent, config)
  return {
    ...(config.baseUrl ? { baseUrl: config.baseUrl } : {}),
    ...(config.port === undefined ? {} : { port: config.port }),
    ...(config.model ? { model: config.model } : {}),
    ...names,
    hasApiKey: Boolean(config.apiKey)
  }
}

export function isAgentEndpointConfigEmpty(config: AgentEndpointConfig): boolean {
  return (
    config.baseUrl === undefined &&
    config.port === undefined &&
    config.model === undefined &&
    config.endpointEnvVar === undefined &&
    config.apiKeyEnvVar === undefined &&
    config.apiKey === undefined
  )
}

function trimmedValue(value: string | null, max: number): string | undefined {
  const trimmed = value?.trim() ?? ''
  return trimmed && trimmed.length <= max ? trimmed : undefined
}

/** Apply one settings edit over the stored config; throws on input the write must reject. */
export function applyAgentEndpointPatch(
  current: AgentEndpointConfig | undefined,
  patch: AgentEndpointPatch
): AgentEndpointConfig {
  const next: AgentEndpointConfig = { ...current }
  if (patch.baseUrl !== undefined) {
    const parsed = parseAgentEndpointUrl(patch.baseUrl)
    if (parsed === null) {
      throw new Error('invalid_endpoint_base_url')
    }
    if (parsed.url === undefined) {
      delete next.baseUrl
    } else {
      next.baseUrl = parsed.url
      // A URL typed with a port hands it to the port field, so both edits mean the same thing.
      if (parsed.port === undefined) {
        delete next.port
      } else {
        next.port = parsed.port
      }
    }
  }
  if (patch.port !== undefined) {
    const port = parseAgentEndpointPort(patch.port)
    if (port === null) {
      throw new Error('invalid_endpoint_port')
    }
    if (port === undefined) {
      delete next.port
    } else {
      next.port = port
    }
  }
  for (const field of ['endpointEnvVar', 'apiKeyEnvVar'] as const) {
    const raw = patch[field]
    if (raw === undefined) {
      continue
    }
    const name = trimmedValue(raw, 128)
    if (!name) {
      if (raw !== null) {
        throw new Error('invalid_endpoint_env_name')
      }
      delete next[field]
      continue
    }
    if (!isValidAgentEndpointEnvName(name)) {
      throw new Error('invalid_endpoint_env_name')
    }
    next[field] = name
  }
  if (patch.model !== undefined) {
    const model = patch.model === null ? '' : patch.model.trim()
    if (model.includes('\0') || model.length > 256) {
      throw new Error('invalid_endpoint_model')
    }
    if (model) {
      next.model = model
    } else {
      delete next.model
    }
  }
  if (patch.apiKey !== undefined) {
    const key = patch.apiKey.trim()
    if (key.includes('\0') || key.length > MAX_API_KEY_LENGTH) {
      throw new Error('invalid_endpoint_api_key')
    }
    if (key) {
      next.apiKey = key
    } else {
      delete next.apiKey
    }
  }
  if (patch.clearApiKey) {
    delete next.apiKey
  }
  return next
}

/** Stored-record normalizer for settings writes; drops agents and fields it cannot read. */
export function normalizeAgentEndpointRecord(
  value: unknown
): Partial<Record<TuiAgent, AgentEndpointConfig>> {
  const normalized: Partial<Record<TuiAgent, AgentEndpointConfig>> = {}
  if (!value || typeof value !== 'object') {
    return normalized
  }
  for (const [agent, raw] of Object.entries(value)) {
    if (!isTuiAgent(agent) || !isRecord(raw)) {
      continue
    }
    const config = normalizeOne(raw)
    if (config) {
      normalized[agent] = config
    }
  }
  return normalized
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeOne(raw: Record<string, unknown>): AgentEndpointConfig | undefined {
  try {
    const config = applyAgentEndpointPatch(undefined, {
      ...(typeof raw.baseUrl === 'string' ? { baseUrl: raw.baseUrl } : {}),
      ...(typeof raw.port === 'number' ? { port: raw.port } : {}),
      ...(typeof raw.model === 'string' ? { model: raw.model } : {}),
      ...(typeof raw.endpointEnvVar === 'string' ? { endpointEnvVar: raw.endpointEnvVar } : {}),
      ...(typeof raw.apiKeyEnvVar === 'string' ? { apiKeyEnvVar: raw.apiKeyEnvVar } : {}),
      ...(typeof raw.apiKey === 'string' ? { apiKey: raw.apiKey } : {})
    })
    return isAgentEndpointConfigEmpty(config) ? undefined : config
  } catch {
    return undefined
  }
}
