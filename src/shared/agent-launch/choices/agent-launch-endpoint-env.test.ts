import { describe, expect, it } from 'vitest'
import { resolveTuiAgentLaunchEnv } from './tui-agent-launch-defaults'
import {
  agentLaunchSettingsMutationUpdates,
  projectAgentLaunchSettings
} from './agent-launch-settings'
import { structuredAgentSettingsEnv } from '../../../main/runtime/agent-session/environment/structured-agent-launch-env'

const endpoint = {
  baseUrl: 'http://127.0.0.1/v1',
  port: 8080,
  apiKey: 'sk-test-placeholder'
}

describe('custom endpoint launch env', () => {
  it('injects the endpoint and key under the agent preset names for terminals', () => {
    expect(resolveTuiAgentLaunchEnv('claude', { agentEndpoints: { claude: endpoint } })).toEqual({
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:8080/v1',
      ANTHROPIC_API_KEY: 'sk-test-placeholder'
    })
  })

  it('injects them for the chat launch path, without the configured proxy masking either', () => {
    expect(
      structuredAgentSettingsEnv('codex', {
        agentEndpoints: { codex: endpoint },
        httpProxyUrl: 'http://127.0.0.1:7890'
      })
    ).toMatchObject({
      OPENAI_BASE_URL: 'http://127.0.0.1:8080/v1',
      OPENAI_API_KEY: 'sk-test-placeholder'
    })
  })

  it('lets an explicit Environment entry win, without a duplicate key', () => {
    expect(
      resolveTuiAgentLaunchEnv('claude', {
        agentEndpoints: { claude: endpoint },
        agentDefaultEnv: { claude: { ANTHROPIC_BASE_URL: 'https://gateway.example.com/v1' } }
      })
    ).toEqual({
      ANTHROPIC_BASE_URL: 'https://gateway.example.com/v1',
      ANTHROPIC_API_KEY: 'sk-test-placeholder'
    })
  })

  it('treats the variable name as case-insensitive on Windows only', () => {
    const settings = {
      agentEndpoints: { claude: endpoint },
      agentDefaultEnv: { claude: { anthropic_base_url: 'https://gateway.example.com/v1' } }
    }
    expect(resolveTuiAgentLaunchEnv('claude', settings, 'win32')).toEqual({
      anthropic_base_url: 'https://gateway.example.com/v1',
      ANTHROPIC_API_KEY: 'sk-test-placeholder'
    })
    expect(resolveTuiAgentLaunchEnv('claude', settings, 'darwin')).toEqual({
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:8080/v1',
      anthropic_base_url: 'https://gateway.example.com/v1',
      ANTHROPIC_API_KEY: 'sk-test-placeholder'
    })
  })

  it('uses a custom variable name for agents the preset table does not know', () => {
    expect(
      resolveTuiAgentLaunchEnv('claude', {
        agentEndpoints: { claude: { ...endpoint, endpointEnvVar: 'GATEWAY_URL' } }
      })
    ).toEqual({ GATEWAY_URL: 'http://127.0.0.1:8080/v1', ANTHROPIC_API_KEY: 'sk-test-placeholder' })
  })
})

describe('endpoint settings projection', () => {
  it('publishes the endpoint with a key flag instead of the key', () => {
    const projected = projectAgentLaunchSettings({ agentEndpoints: { claude: endpoint } })
    expect(projected.agentEndpoints).toEqual({
      claude: {
        baseUrl: 'http://127.0.0.1/v1',
        port: 8080,
        endpointEnvVar: 'ANTHROPIC_BASE_URL',
        apiKeyEnvVar: 'ANTHROPIC_API_KEY',
        hasApiKey: true
      }
    })
    expect(JSON.stringify(projected.agentEndpoints)).not.toContain('sk-test-placeholder')
    // Generated variables are part of the published environment names, values are not.
    expect(projected.environmentNames.claude).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL'])
  })

  it('reports raw Environment names so a conflicting entry can be flagged', () => {
    expect(
      projectAgentLaunchSettings({
        agentEndpoints: { claude: endpoint },
        agentDefaultEnv: { claude: { ANTHROPIC_BASE_URL: 'https://gateway.example.com/v1' } }
      }).rawEnvironmentNames
    ).toEqual({ claude: ['ANTHROPIC_BASE_URL'] })
  })
})

describe('endpoint mutation', () => {
  it('stores the endpoint and drops the agent once the last field is cleared', () => {
    const saved = agentLaunchSettingsMutationUpdates(
      {},
      { type: 'endpoint', agent: 'dsh', ...endpoint },
      'darwin'
    )
    expect(saved.agentEndpoints).toEqual({ dsh: endpoint })
    expect(
      agentLaunchSettingsMutationUpdates(
        saved,
        { type: 'endpoint', agent: 'dsh', baseUrl: null, port: null, clearApiKey: true },
        'darwin'
      ).agentEndpoints
    ).toEqual({})
  })

  it('leaves the saved key alone when other fields are edited', () => {
    const saved = agentLaunchSettingsMutationUpdates(
      {},
      { type: 'endpoint', agent: 'dsh', ...endpoint },
      'darwin'
    )
    expect(
      agentLaunchSettingsMutationUpdates(
        saved,
        { type: 'endpoint', agent: 'dsh', port: 9090 },
        'darwin'
      ).agentEndpoints
    ).toEqual({
      dsh: { baseUrl: 'http://127.0.0.1/v1', port: 9090, apiKey: 'sk-test-placeholder' }
    })
  })
})
