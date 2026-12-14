import {
  composeAgentEndpointUrl,
  isValidAgentEndpointEnvName,
  parseAgentEndpointPort,
  parseAgentEndpointUrl,
  type AgentEndpointPatch,
  type AgentEndpointProjection
} from '../../../../../../shared/agent-launch/endpoint/agent-endpoint-config'

/** Editable copy of one agent's endpoint; the API key itself stays out (it is write-only). */
export type AgentEndpointDraft = {
  baseUrl: string
  port: string
  model: string
  endpointEnvVar: string
  apiKeyEnvVar: string
}

export type AgentEndpointDraftField = keyof AgentEndpointDraft

export function agentEndpointDraftFrom(
  endpoint: AgentEndpointProjection | undefined
): AgentEndpointDraft {
  return {
    baseUrl: endpoint?.baseUrl ?? '',
    port: endpoint?.port === undefined ? '' : String(endpoint.port),
    model: endpoint?.model ?? '',
    endpointEnvVar: endpoint?.endpointEnvVar ?? '',
    apiKeyEnvVar: endpoint?.apiKeyEnvVar ?? ''
  }
}

/** The URL a launch would get; absent while an input is still invalid or nothing is set. */
export function agentEndpointDraftPreview(draft: AgentEndpointDraft): string | undefined {
  const parsed = parseAgentEndpointUrl(draft.baseUrl)
  if (parsed === null) {
    return undefined
  }
  const port = parseAgentEndpointPort(draft.port)
  return port === null ? undefined : composeAgentEndpointUrl(parsed.url, port ?? parsed.port)
}

export function agentEndpointDraftInvalid(draft: AgentEndpointDraft): Set<AgentEndpointDraftField> {
  const invalid = new Set<AgentEndpointDraftField>()
  if (parseAgentEndpointUrl(draft.baseUrl) === null) {
    invalid.add('baseUrl')
  }
  if (parseAgentEndpointPort(draft.port) === null) {
    invalid.add('port')
  }
  for (const field of ['endpointEnvVar', 'apiKeyEnvVar'] as const) {
    const name = draft[field].trim()
    if (name && !isValidAgentEndpointEnvName(name)) {
      invalid.add(field)
    }
  }
  return invalid
}

/** Only the inputs the user actually changed; empty names clear back to the preset. */
export function agentEndpointDraftPatch(
  draft: AgentEndpointDraft,
  endpoint: AgentEndpointProjection | undefined
): AgentEndpointPatch {
  const patch: AgentEndpointPatch = {}
  const saved = agentEndpointDraftFrom(endpoint)
  const urlChanged = draft.baseUrl !== saved.baseUrl
  const portChanged = draft.port !== saved.port
  if (urlChanged) {
    patch.baseUrl = draft.baseUrl.trim() || null
  }
  if (portChanged) {
    patch.port = parseAgentEndpointPort(draft.port) ?? null
  } else if (urlChanged && draft.port.trim()) {
    patch.port = parseAgentEndpointPort(draft.port) ?? null
  }
  if (draft.model !== saved.model) {
    patch.model = draft.model.trim() || null
  }
  for (const field of ['endpointEnvVar', 'apiKeyEnvVar'] as const) {
    if (draft[field] !== saved[field]) {
      patch[field] = draft[field].trim() || null
    }
  }
  return patch
}

/** Raw Environment entries the generated variables would otherwise duplicate; those win. */
export function agentEndpointEnvConflicts(
  endpoint: AgentEndpointProjection | undefined,
  rawNames: readonly string[] | undefined
): string[] {
  const generated = [endpoint?.endpointEnvVar, endpoint?.apiKeyEnvVar].filter(
    (name): name is string => Boolean(name)
  )
  return (rawNames ?? []).filter((name) =>
    generated.some((generatedName) => generatedName.toLowerCase() === name.toLowerCase())
  )
}
