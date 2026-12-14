import type { TuiAgent } from '../catalog/tui-agent'

/** Wire protocol a gateway for this agent is expected to speak; drives the URL placeholder only. */
export type AgentEndpointProtocol = 'anthropic' | 'openai' | 'gemini' | 'other'

export type AgentEndpointPreset = {
  endpointEnvVar: string
  apiKeyEnvVar: string
  modelEnvVar?: string
  protocol: AgentEndpointProtocol
}

type ProtocolCode = 'a' | 'o' | 'g' | 'x'
const PROTO: Record<ProtocolCode, AgentEndpointProtocol> = {
  a: 'anthropic',
  o: 'openai',
  g: 'gemini',
  x: 'other'
}

const p = (prefix: string, code: ProtocolCode, modelEnvVar?: string): AgentEndpointPreset => ({
  endpointEnvVar: `${prefix}_BASE_URL`,
  apiKeyEnvVar: `${prefix}_API_KEY`,
  ...(modelEnvVar ? { modelEnvVar } : {}),
  protocol: PROTO[code]
})

const ANTHROPIC = p('ANTHROPIC', 'a', 'ANTHROPIC_MODEL')
const OPENAI = p('OPENAI', 'o', 'OPENAI_MODEL')
const OPENCODE = p('OPENCODE', 'x')
const QODER = p('QODER', 'x')

/** Each CLI's documented variable for a custom endpoint and key. Users may override both names. */
export const AGENT_ENDPOINT_PRESETS: Partial<Record<TuiAgent, AgentEndpointPreset>> = {
  claude: ANTHROPIC,
  'claude-agent-teams': ANTHROPIC,
  openclaude: ANTHROPIC,
  codex: OPENAI,
  dsh: p('DEEPSEEK', 'o', 'DEEPSEEK_MODEL'),
  gemini: {
    endpointEnvVar: 'GOOGLE_GEMINI_BASE_URL',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    modelEnvVar: 'GEMINI_MODEL',
    protocol: 'gemini'
  },
  opencode: OPENCODE,
  opencode2: OPENCODE,
  aider: { endpointEnvVar: 'OPENAI_API_BASE', apiKeyEnvVar: 'OPENAI_API_KEY', protocol: 'openai' },
  cline: OPENAI,
  continue: OPENAI,
  'qwen-code': OPENAI,
  goose: {
    endpointEnvVar: 'GOOSE_PROVIDER__HOST',
    apiKeyEnvVar: 'GOOSE_PROVIDER__API_KEY',
    protocol: 'other'
  },
  pi: p('PI', 'x'),
  omp: p('OMP', 'x'),
  kimi: p('MOONSHOT', 'o'),
  grok: p('XAI', 'o'),
  'minimax-code': p('MINIMAX', 'a'),
  'mimo-code': p('MIMO', 'o'),
  zcode: p('ZCODE', 'o'),
  kilo: p('KILOCODE', 'o'),
  droid: { endpointEnvVar: 'DROID_BASE_URL', apiKeyEnvVar: 'FACTORY_API_KEY', protocol: 'openai' },
  cursor: p('CURSOR', 'x'),
  copilot: p('COPILOT', 'x'),
  amp: p('AMP', 'x'),
  crush: p('CRUSH', 'x'),
  'mistral-vibe': p('MISTRAL', 'o'),
  codebuddy: p('CODEBUDDY', 'x'),
  hermes: p('HERMES', 'x'),
  aug: p('AUGMENT', 'x'),
  qoder: QODER,
  kiro: p('KIRO', 'x'),
  autohand: p('AUTOHAND', 'x'),
  antigravity: p('ANTIGRAVITY', 'x'),
  devin: p('DEVIN', 'x'),
  ante: p('ANTE', 'x'),
  trae: p('TRAE', 'x'),
  muse: p('MUSE', 'x'),
  reasonix: p('REASONIX', 'x'),
  jcode: p('JCODE', 'x'),
  'command-code': p('COMMAND_CODE', 'x'),
  codebuff: p('CODEBUFF', 'x'),
  freebuff: p('FREEBUFF', 'x'),
  rovo: p('ROVO', 'x'),
  'prime-agent': p('PRIME_AGENT', 'x'),
  'qoder-cn': QODER
}

const PRESET_BY_AGENT: Readonly<Record<string, AgentEndpointPreset | undefined>> =
  AGENT_ENDPOINT_PRESETS

const PLACEHOLDER_HOST = 'https://api.example.com/v1'
const LOCAL_PLACEHOLDER_HOST = 'http://127.0.0.1:8080/v1'

export function agentEndpointPreset(agent: string): AgentEndpointPreset | undefined {
  return PRESET_BY_AGENT[agent]
}

/** Example URL for the endpoint input, chosen by the agent's protocol. */
export function agentEndpointPlaceholder(agent: string): string {
  return agentEndpointPreset(agent)?.protocol === 'other'
    ? LOCAL_PLACEHOLDER_HOST
    : PLACEHOLDER_HOST
}
