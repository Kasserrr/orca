import { isTuiAgent } from '../catalog/tui-agent-config'
import type { TuiAgent } from '../catalog/tui-agent'
import {
  applyAgentEndpointPatch,
  isAgentEndpointConfigEmpty,
  projectAgentEndpoint,
  type AgentEndpointConfig,
  type AgentEndpointProjection
} from '../endpoint/agent-endpoint-config'
import type {
  AgentLaunchSettingsMutation,
  AgentLaunchSettingsSource
} from './agent-launch-settings'

/** Applies one endpoint edit to the stored config, dropping the agent once nothing is left. */
export function agentEndpointMutationUpdates(
  settings: AgentLaunchSettingsSource,
  mutation: Extract<AgentLaunchSettingsMutation, { type: 'endpoint' }>
): AgentLaunchSettingsSource {
  const current = settings.agentEndpoints ?? {}
  const next = applyAgentEndpointPatch(current[mutation.agent], mutation)
  const record: Partial<Record<TuiAgent, AgentEndpointConfig>> = { ...current }
  if (isAgentEndpointConfigEmpty(next)) {
    delete record[mutation.agent]
  } else {
    record[mutation.agent] = next
  }
  return { agentEndpoints: record }
}

/** One endpoint edit; `null` clears a field, `apiKey` replaces the saved key, `clearApiKey` drops it. */
export type AgentEndpointMutation = {
  type: 'endpoint'
  agent: TuiAgent
  baseUrl?: string | null
  port?: number | null
  endpointEnvVar?: string | null
  apiKeyEnvVar?: string | null
  apiKey?: string
  clearApiKey?: true
}

/** Publishes every configured endpoint with its key masked. */
export function projectAgentEndpoints(
  settings: AgentLaunchSettingsSource
): Partial<Record<TuiAgent, AgentEndpointProjection>> {
  return Object.fromEntries(
    Object.keys(settings.agentEndpoints ?? {})
      .filter(isTuiAgent)
      .flatMap((agent) => {
        const projected = projectAgentEndpoint(agent, settings.agentEndpoints?.[agent])
        return projected ? [[agent, projected]] : []
      })
  )
}
