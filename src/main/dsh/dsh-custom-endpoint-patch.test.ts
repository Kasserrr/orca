import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ORCA_DSH_CUSTOM_PROVIDER_ID,
  buildDshCustomEndpointPatchRows,
  dshCustomEndpointConfiguredModel,
  prepareDshCustomEndpointPatchArgs
} from './dsh-custom-endpoint-patch'

describe('dsh custom endpoint patch', () => {
  it('returns empty rows when no DEEPSEEK_BASE_URL is configured', () => {
    expect(buildDshCustomEndpointPatchRows({})).toEqual([])
    expect(dshCustomEndpointConfiguredModel({})).toBeUndefined()
  })

  it('builds openai-completions provider patch referencing apiKeyEnv without writing the secret', () => {
    const env = {
      DEEPSEEK_BASE_URL: 'https://gateway.example.com:8443/v1',
      DEEPSEEK_API_KEY: 'sk-secret-placeholder',
      DEEPSEEK_MODEL: 'deepseek-v4.1-flash'
    }
    const rows = buildDshCustomEndpointPatchRows(env)
    const serialized = JSON.stringify(rows)
    expect(serialized).not.toContain('sk-secret-placeholder')
    expect(rows).toEqual([
      expect.objectContaining({
        id: 'llm-pi-ai',
        config: {
          providers: {
            [ORCA_DSH_CUSTOM_PROVIDER_ID]: expect.objectContaining({
              api: 'openai-completions',
              baseURL: 'https://gateway.example.com:8443/v1',
              apiKeyEnv: 'DEEPSEEK_API_KEY',
              models: [
                expect.objectContaining({
                  id: 'deepseek-v4.1-flash',
                  name: 'deepseek-v4.1-flash'
                })
              ]
            })
          }
        }
      }),
      expect.objectContaining({
        id: 'agent-default-model',
        config: { provider: ORCA_DSH_CUSTOM_PROVIDER_ID, model: 'deepseek-v4.1-flash' }
      }),
      expect.objectContaining({
        id: 'acp',
        config: { provider: ORCA_DSH_CUSTOM_PROVIDER_ID, model: 'deepseek-v4.1-flash' }
      })
    ])
    expect(dshCustomEndpointConfiguredModel(env)).toBe(
      JSON.stringify([ORCA_DSH_CUSTOM_PROVIDER_ID, 'deepseek-v4.1-flash'])
    )
  })

  it('writes a patch file under dataDirectory for prepareSessionStore', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'orca-dsh-endpoint-'))
    try {
      const result = await prepareDshCustomEndpointPatchArgs({
        sessionId: 'session-1',
        dataDirectory: dir,
        env: {
          DEEPSEEK_BASE_URL: 'http://127.0.0.1:8080/v1',
          DEEPSEEK_MODEL: 'custom-model'
        }
      })
      expect(result?.args[0]).toBe('--patch')
      const content = await readFile(result!.args[1], 'utf8')
      expect(JSON.parse(content)).toHaveLength(3)
      expect(content).toContain('http://127.0.0.1:8080/v1')
      expect(content).toContain('custom-model')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
