import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { AgentEndpointSettings } from './AgentEndpointSettings'

const noop = async (): Promise<void> => {}

export const empty = defineFixture({
  width: 420,
  render: () => (
    <AgentEndpointSettings
      agent="claude"
      label="Claude Code"
      endpoint={undefined}
      placeholderUrl="https://api.example.com/v1"
      conflicts={[]}
      onMutate={noop}
    />
  )
})

export const saved = defineFixture({
  width: 420,
  render: () => (
    <AgentEndpointSettings
      agent="codex"
      label="Codex"
      endpoint={{
        baseUrl: 'http://127.0.0.1/v1',
        port: 8080,
        endpointEnvVar: 'OPENAI_BASE_URL',
        apiKeyEnvVar: 'OPENAI_API_KEY',
        hasApiKey: true
      }}
      placeholderUrl="https://api.example.com/v1"
      conflicts={['OPENAI_BASE_URL']}
      onMutate={noop}
    />
  )
})
