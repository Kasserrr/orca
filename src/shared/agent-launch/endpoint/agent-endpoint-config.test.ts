import { describe, expect, it } from 'vitest'
import {
  agentEndpointEnvVars,
  applyAgentEndpointPatch,
  composeAgentEndpointUrl,
  normalizeAgentEndpointRecord,
  parseAgentEndpointPort,
  parseAgentEndpointUrl,
  projectAgentEndpoint,
  resolveAgentEndpointEnvNames
} from './agent-endpoint-config'

describe('endpoint URL input', () => {
  it('normalizes scheme, drops a default port and keeps a real one on the port field', () => {
    expect(parseAgentEndpointUrl('https://api.example.com/v1/')).toEqual({
      url: 'https://api.example.com/v1'
    })
    expect(parseAgentEndpointUrl('localhost:8080/v1')).toEqual({
      url: 'http://localhost/v1',
      port: 8080
    })
    expect(parseAgentEndpointUrl('https://gateway.example.com:443/v1')).toEqual({
      url: 'https://gateway.example.com/v1'
    })
    expect(parseAgentEndpointUrl('api.example.com/v1')).toEqual({
      url: 'https://api.example.com/v1'
    })
    expect(parseAgentEndpointUrl('  ')).toEqual({})
  })

  it('rejects non-http schemes, junk and NUL', () => {
    expect(parseAgentEndpointUrl('ftp://example.com')).toBeNull()
    expect(parseAgentEndpointUrl('http://')).toBeNull()
    expect(parseAgentEndpointUrl('not a url')).toBeNull()
    expect(parseAgentEndpointUrl('https://a.example.com/\u0000')).toBeNull()
  })
})

describe('endpoint port input', () => {
  it('accepts the whole range and rejects anything else', () => {
    expect(parseAgentEndpointPort('1')).toBe(1)
    expect(parseAgentEndpointPort(65535)).toBe(65535)
    expect(parseAgentEndpointPort('')).toBeUndefined()
    expect(parseAgentEndpointPort('0')).toBeNull()
    expect(parseAgentEndpointPort('65536')).toBeNull()
    expect(parseAgentEndpointPort('80a')).toBeNull()
    expect(parseAgentEndpointPort('-1')).toBeNull()
  })
})

describe('endpoint URL composition', () => {
  it('applies the port over the URL, and targets loopback for a port alone', () => {
    expect(composeAgentEndpointUrl('https://api.example.com/v1', 8080)).toBe(
      'https://api.example.com:8080/v1'
    )
    expect(composeAgentEndpointUrl('http://127.0.0.1:9000/v1', 8080)).toBe(
      'http://127.0.0.1:8080/v1'
    )
    expect(composeAgentEndpointUrl(undefined, 8080)).toBe('http://127.0.0.1:8080')
    expect(composeAgentEndpointUrl(undefined, undefined)).toBeUndefined()
  })
})

describe('endpoint variable projection', () => {
  it('uses the preset names, and lets the user replace them', () => {
    expect(resolveAgentEndpointEnvNames('claude', undefined)).toEqual({
      endpointEnvVar: 'ANTHROPIC_BASE_URL',
      apiKeyEnvVar: 'ANTHROPIC_API_KEY'
    })
    expect(resolveAgentEndpointEnvNames('claude', { endpointEnvVar: 'GATEWAY_URL' })).toEqual({
      endpointEnvVar: 'GATEWAY_URL',
      apiKeyEnvVar: 'ANTHROPIC_API_KEY'
    })
    expect(
      agentEndpointEnvVars('unlisted-agent', { baseUrl: 'https://api.example.com/v1' })
    ).toEqual({})
    expect(
      agentEndpointEnvVars('unlisted-agent', {
        baseUrl: 'https://api.example.com/v1',
        endpointEnvVar: 'GATEWAY_URL'
      })
    ).toEqual({ GATEWAY_URL: 'https://api.example.com/v1' })
  })

  it('emits only what is configured and never the URL without a name', () => {
    expect(agentEndpointEnvVars('codex', undefined)).toEqual({})
    expect(agentEndpointEnvVars('codex', { apiKey: 'sk-test-placeholder' })).toEqual({
      OPENAI_API_KEY: 'sk-test-placeholder'
    })
    expect(
      agentEndpointEnvVars('codex', {
        baseUrl: 'https://api.example.com/v1',
        port: 8080,
        apiKey: 'sk-test-placeholder'
      })
    ).toEqual({
      OPENAI_BASE_URL: 'https://api.example.com:8080/v1',
      OPENAI_API_KEY: 'sk-test-placeholder'
    })
  })
})

describe('endpoint patch', () => {
  it('merges fields, clears with null and keeps the saved key unless replaced', () => {
    const stored = {
      baseUrl: 'https://api.example.com/v1',
      port: 8080,
      apiKey: 'sk-test-placeholder'
    }
    expect(applyAgentEndpointPatch(stored, { port: 9090 })).toEqual({ ...stored, port: 9090 })
    expect(applyAgentEndpointPatch(stored, { port: null })).toEqual({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-test-placeholder'
    })
    expect(applyAgentEndpointPatch(stored, { clearApiKey: true })).toEqual({
      baseUrl: 'https://api.example.com/v1',
      port: 8080
    })
    expect(applyAgentEndpointPatch(stored, { endpointEnvVar: 'GATEWAY_URL' })).toEqual({
      ...stored,
      endpointEnvVar: 'GATEWAY_URL'
    })
    expect(applyAgentEndpointPatch(stored, { endpointEnvVar: null })).toEqual(stored)
    // Clearing the URL keeps a port that still makes sense on its own.
    expect(applyAgentEndpointPatch(stored, { baseUrl: '' })).toEqual({
      port: 8080,
      apiKey: 'sk-test-placeholder'
    })
  })

  it('moves a typed port out of the URL and trims the key', () => {
    expect(
      applyAgentEndpointPatch(undefined, {
        baseUrl: 'https://api.example.com:8443/v1',
        apiKey: '  sk-test-placeholder  '
      })
    ).toEqual({ baseUrl: 'https://api.example.com/v1', port: 8443, apiKey: 'sk-test-placeholder' })
  })

  it('rejects an invalid URL, port, variable name and NUL key', () => {
    expect(() => applyAgentEndpointPatch(undefined, { baseUrl: 'http://' })).toThrow(
      'invalid_endpoint_base_url'
    )
    expect(() => applyAgentEndpointPatch(undefined, { port: 70000 })).toThrow(
      'invalid_endpoint_port'
    )
    expect(() => applyAgentEndpointPatch(undefined, { endpointEnvVar: '1BAD' })).toThrow(
      'invalid_endpoint_env_name'
    )
    expect(() => applyAgentEndpointPatch(undefined, { apiKeyEnvVar: 'A B' })).toThrow(
      'invalid_endpoint_env_name'
    )
    expect(() => applyAgentEndpointPatch(undefined, { apiKey: 'a\u0000b' })).toThrow(
      'invalid_endpoint_api_key'
    )
  })
})

describe('endpoint projection', () => {
  it('carries the resolved names and only says whether a key is saved', () => {
    const projected = projectAgentEndpoint('claude', {
      baseUrl: 'https://api.example.com/v1',
      port: 8080,
      apiKey: 'sk-test-placeholder'
    })
    expect(projected).toEqual({
      baseUrl: 'https://api.example.com/v1',
      port: 8080,
      endpointEnvVar: 'ANTHROPIC_BASE_URL',
      apiKeyEnvVar: 'ANTHROPIC_API_KEY',
      hasApiKey: true
    })
    expect(JSON.stringify(projected)).not.toContain('sk-test-placeholder')
    expect(projectAgentEndpoint('claude', undefined)).toBeUndefined()
  })
})

describe('endpoint record normalization', () => {
  it('keeps readable agents and drops junk entries', () => {
    expect(
      normalizeAgentEndpointRecord({
        claude: { baseUrl: 'api.example.com/v1', port: '8080', apiKey: 'sk-test-placeholder' },
        codex: { baseUrl: 'http://', endpointEnvVar: 'BAD NAME' },
        gemini: { endpointEnvVar: 'GEMINI_URL' },
        unknown: { baseUrl: 'api.example.com' },
        dsh: 'nope'
      })
    ).toEqual({
      claude: { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test-placeholder' },
      gemini: { endpointEnvVar: 'GEMINI_URL' }
    })
  })
})
