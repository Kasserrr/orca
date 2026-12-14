import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const ORCA_DSH_CUSTOM_PROVIDER_ID = 'orca-custom'
const DEFAULT_DSH_CUSTOM_MODEL = 'deepseek-chat'
const BASE_URL_ENV = 'DEEPSEEK_BASE_URL'
const API_KEY_ENV = 'DEEPSEEK_API_KEY'
const MODEL_ENV = 'DEEPSEEK_MODEL'

function readEnv(env: Readonly<Record<string, string | undefined>>, name: string): string {
  const direct = env[name]?.trim()
  if (direct) {
    return direct
  }
  const upper = name.toUpperCase()
  for (const [key, value] of Object.entries(env)) {
    if (key.toUpperCase() === upper && value?.trim()) {
      return value.trim()
    }
  }
  return ''
}

export type DshCustomEndpointSpec = {
  baseURL: string
  modelId: string
  apiKeyEnv?: string
}

/** Reads Orca's injected DSH custom endpoint env; returns null when no valid custom URL is active. */
export function resolveDshCustomEndpointSpec(
  env: Readonly<Record<string, string | undefined>>
): DshCustomEndpointSpec | null {
  const rawUrl = readEnv(env, BASE_URL_ENV)
  if (!rawUrl) {
    return null
  }
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
  } catch {
    return null
  }
  const modelId = readEnv(env, MODEL_ENV) || DEFAULT_DSH_CUSTOM_MODEL
  const hasApiKey = Boolean(readEnv(env, API_KEY_ENV))
  return {
    baseURL: rawUrl,
    modelId,
    ...(hasApiKey ? { apiKeyEnv: API_KEY_ENV } : {})
  }
}

/** Returns the ACP model tuple DSH should select when Orca's custom endpoint patch is active. */
export function dshCustomEndpointConfiguredModel(
  env: Readonly<Record<string, string | undefined>>
): string | undefined {
  const spec = resolveDshCustomEndpointSpec(env)
  return spec ? JSON.stringify([ORCA_DSH_CUSTOM_PROVIDER_ID, spec.modelId]) : undefined
}

/** Builds Cordis patch rows registering the custom OpenAI-compatible provider without writing secrets to disk. */
export function buildDshCustomEndpointPatchRows(
  env: Readonly<Record<string, string | undefined>>
): Record<string, unknown>[] {
  const spec = resolveDshCustomEndpointSpec(env)
  if (!spec) {
    return []
  }
  return [
    {
      id: 'llm-pi-ai',
      name: '@deepseek-ai/dsh-llm-pi-ai',
      config: {
        providers: {
          [ORCA_DSH_CUSTOM_PROVIDER_ID]: {
            displayName: 'Orca Custom',
            api: 'openai-completions',
            baseURL: spec.baseURL,
            ...(spec.apiKeyEnv ? { apiKeyEnv: spec.apiKeyEnv } : {}),
            models: [
              {
                id: spec.modelId,
                name: spec.modelId,
                input: ['text', 'image'],
                reasoningEfforts: {
                  off: null,
                  low: 'low',
                  medium: 'medium',
                  high: 'high',
                  max: 'max'
                }
              }
            ]
          }
        }
      }
    },
    {
      id: 'agent-default-model',
      name: '@deepseek-ai/dsh-agent-default-model',
      config: {
        provider: ORCA_DSH_CUSTOM_PROVIDER_ID,
        model: spec.modelId
      }
    },
    {
      id: 'acp',
      name: '@deepseek-ai/dsh-acp',
      config: {
        provider: ORCA_DSH_CUSTOM_PROVIDER_ID,
        model: spec.modelId
      }
    }
  ]
}

/** Writes a per-session Cordis patch file under Orca's data dir when a custom DSH endpoint is active. */
export async function prepareDshCustomEndpointPatchArgs(input: {
  sessionId: string
  dataDirectory: string
  env: Readonly<Record<string, string>>
}): Promise<{ args: readonly string[] } | undefined> {
  const rows = buildDshCustomEndpointPatchRows(input.env)
  if (rows.length === 0) {
    return undefined
  }
  const dir = join(input.dataDirectory, 'dsh-endpoint-patches')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const hash = createHash('sha256').update(input.sessionId).digest('hex').slice(0, 16)
  const patchPath = join(dir, `${hash}.patch.json`)
  await writeFile(patchPath, JSON.stringify(rows), { mode: 0o600 })
  return { args: ['--patch', patchPath] }
}
