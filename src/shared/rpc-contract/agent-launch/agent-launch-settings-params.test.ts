import { describe, expect, it } from 'vitest'
import { AgentLaunchSettingsMutation } from './agent-launch-settings-params'

const parse = (value: unknown) => AgentLaunchSettingsMutation.safeParse(value)

describe('endpoint mutation schema', () => {
  it('accepts a patch and a clear', () => {
    expect(
      parse({
        type: 'endpoint',
        agent: 'claude',
        baseUrl: 'https://api.example.com/v1',
        port: 8080,
        endpointEnvVar: 'GATEWAY_URL',
        apiKey: 'sk-test-placeholder'
      }).success
    ).toBe(true)
    expect(parse({ type: 'endpoint', agent: 'claude', baseUrl: null, port: null }).success).toBe(
      true
    )
    expect(parse({ type: 'endpoint', agent: 'claude', clearApiKey: true }).success).toBe(true)
  })

  it('rejects an out-of-range port, a bad variable name and an empty patch', () => {
    expect(parse({ type: 'endpoint', agent: 'claude', port: 70000 }).success).toBe(false)
    expect(parse({ type: 'endpoint', agent: 'claude', port: 80.5 }).success).toBe(false)
    expect(parse({ type: 'endpoint', agent: 'claude', apiKeyEnvVar: '1BAD' }).success).toBe(false)
    expect(parse({ type: 'endpoint', agent: 'claude' }).success).toBe(false)
    expect(parse({ type: 'endpoint', agent: 'nope', port: 8080 }).success).toBe(false)
  })

  it('rejects unknown fields so an older host cannot silently drop them', () => {
    expect(parse({ type: 'endpoint', agent: 'claude', baseUrl: 'x', extra: 1 }).success).toBe(false)
  })
})
