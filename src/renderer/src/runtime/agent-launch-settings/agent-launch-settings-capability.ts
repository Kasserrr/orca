import {
  AGENT_LAUNCH_AUTO_PERMISSIONS_CAPABILITY,
  AGENT_LAUNCH_CHOICES_CAPABILITY,
  AGENT_LAUNCH_ENDPOINT_CAPABILITY,
  AGENT_LAUNCH_NATIVE_CHAT_PERMISSIONS_CAPABILITY
} from '../../../../shared/agent-launch/contracts/agent-launch-runtime-capability'
import { AGENT_SESSION_PERMISSION_OWN_RUNTIME_CAPABILITY } from '../../../../shared/agent-session/options/permissions/agent-session-permission-modes-capability'
import { runtimeEnvironmentSupportsCapability } from '@/runtime/rpc/compatibility/runtime-capability-proof'
import type { AgentLaunchSettingsOwner } from './agent-launch-settings-transport'

const hostHas = (owner: AgentLaunchSettingsOwner, capability: string): Promise<boolean> =>
  runtimeEnvironmentSupportsCapability(owner.environmentId, capability)

export const hostSupportsAutoPermissions = (owner: AgentLaunchSettingsOwner): Promise<boolean> =>
  hostHas(owner, AGENT_LAUNCH_AUTO_PERMISSIONS_CAPABILITY)

export const hostSupportsNativeChatPermissions = (
  owner: AgentLaunchSettingsOwner
): Promise<boolean> => hostHas(owner, AGENT_LAUNCH_NATIVE_CHAT_PERMISSIONS_CAPABILITY)

export const hostSupportsOwnChatPermissions = (owner: AgentLaunchSettingsOwner): Promise<boolean> =>
  hostHas(owner, AGENT_SESSION_PERMISSION_OWN_RUNTIME_CAPABILITY)

export const hostSupportsAgentEndpoints = (owner: AgentLaunchSettingsOwner): Promise<boolean> =>
  hostHas(owner, AGENT_LAUNCH_ENDPOINT_CAPABILITY)

export const hostSupportsLaunchChoices = (owner: AgentLaunchSettingsOwner): Promise<boolean> =>
  hostHas(owner, AGENT_LAUNCH_CHOICES_CAPABILITY)
