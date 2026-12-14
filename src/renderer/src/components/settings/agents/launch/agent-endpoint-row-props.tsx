import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type {
  AgentLaunchSettings,
  AgentLaunchSettingsMutation
} from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import { agentEndpointPlaceholder } from '../../../../../../shared/agent-launch/endpoint/agent-endpoint-presets'
import type { AgentCatalogRowProps } from './AgentCatalogRow'
import { AgentEndpointSettings } from './AgentEndpointSettings'
import { agentEndpointEnvConflicts } from './agent-endpoint-draft'

/** The row's custom endpoint editor, remounted whenever the saved endpoint changes. */
export function agentEndpointRowProps(
  settings: AgentLaunchSettings,
  agent: TuiAgent,
  label: string,
  onMutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
): Pick<AgentCatalogRowProps, 'endpointEditor'> {
  const endpoint = settings.agentEndpoints?.[agent]
  return {
    endpointEditor: (
      <AgentEndpointSettings
        key={`${agent}:${JSON.stringify(endpoint ?? null)}`}
        agent={agent}
        label={label}
        endpoint={endpoint}
        placeholderUrl={agentEndpointPlaceholder(agent)}
        conflicts={agentEndpointEnvConflicts(endpoint, settings.rawEnvironmentNames[agent])}
        onMutate={onMutate}
      />
    )
  }
}
