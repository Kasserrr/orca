import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Button } from '../../../ui/button'
import { Input } from '../../../ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgentLaunchSettingsMutation } from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import type { AgentEndpointProjection } from '../../../../../../shared/agent-launch/endpoint/agent-endpoint-config'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { useAgentLaunchFieldWrite } from '../../../agent/launch-settings/use-agent-launch-field-write'
import {
  agentEndpointDraftFrom,
  agentEndpointDraftInvalid,
  agentEndpointDraftPatch,
  agentEndpointDraftPreview,
  type AgentEndpointDraftField
} from './agent-endpoint-draft'

export type AgentEndpointSettingsProps = {
  agent: TuiAgent
  label: string
  /** Saved endpoint; `hasApiKey` replaces the key itself. */
  endpoint: AgentEndpointProjection | undefined
  placeholderUrl: string
  /** Raw Environment names the user set that would win over the generated ones. */
  conflicts: readonly string[]
  onMutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
}

export function AgentEndpointSettings({
  agent,
  label,
  endpoint,
  placeholderUrl,
  conflicts,
  onMutate
}: AgentEndpointSettingsProps): React.JSX.Element {
  const t = useTranslate()
  const [draft, setDraft] = useState(() => agentEndpointDraftFrom(endpoint))
  const [apiKey, setApiKey] = useState('')
  const [namesOpen, setNamesOpen] = useState(false)
  const { pending, write } = useAgentLaunchFieldWrite()
  const patch = agentEndpointDraftPatch(draft, endpoint)
  const dirty = Object.keys(patch).length > 0
  const invalid = agentEndpointDraftInvalid(draft)
  const preview = agentEndpointDraftPreview(draft)
  const urlNameMissing = Boolean(preview) && !draft.endpointEnvVar.trim()
  const field = (name: AgentEndpointDraftField) => ({
    value: draft[name],
    'aria-invalid': invalid.has(name) || undefined,
    readOnly: pending,
    spellCheck: false,
    autoComplete: 'off',
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value
      setDraft((current) => ({ ...current, [name]: value }))
    }
  })
  const save = (): void => {
    if (pending || invalid.size || !dirty) {
      return
    }
    write(JSON.stringify(patch), () => onMutate({ type: 'endpoint', agent, ...patch }))
  }
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter') {
      save()
    }
  }
  const hasKey = endpoint?.hasApiKey === true
  const keyNameMissing = !draft.apiKeyEnvVar.trim()
  const urlInput = t('settings.agents.endpointUrl', '{{agent}} endpoint URL', { agent: label })
  return (
    <div className="space-y-2">
      <span className="text-xs text-muted-foreground">
        {t('settings.agents.endpointTitle', 'Custom endpoint & API key')}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          {...field('baseUrl')}
          type="url"
          placeholder={placeholderUrl}
          aria-label={urlInput}
          onKeyDown={onKeyDown}
          variant="code"
          className="h-7 min-w-40 flex-1"
        />
        <Input
          {...field('port')}
          inputMode="numeric"
          placeholder={t('settings.agents.endpointPortPlaceholder', 'Port')}
          aria-label={t('settings.agents.endpointPort', 'Port for {{agent}}', { agent: label })}
          onKeyDown={onKeyDown}
          variant="code"
          className="h-7 w-18"
        />
        <Input
          {...field('model')}
          placeholder={t('settings.agents.endpointModelPlaceholder', 'Model (optional)')}
          aria-label={t('settings.agents.endpointModel', 'Model for {{agent}}', { agent: label })}
          onKeyDown={onKeyDown}
          variant="code"
          className="h-7 min-w-36 flex-1"
        />
        <Button type="button" size="xs" disabled={!dirty || pending} onClick={save}>
          {t('settings.agents.save', 'Save')}
        </Button>
      </div>
      {invalid.has('baseUrl') ? (
        <FieldError
          text={t(
            'settings.agents.endpointUrlInvalid',
            'Enter an http:// or https:// URL, such as https://api.example.com/v1.'
          )}
        />
      ) : invalid.has('port') ? (
        <FieldError
          text={t(
            'settings.agents.endpointPortInvalid',
            'A port is a whole number from 1 to 65535.'
          )}
        />
      ) : preview ? (
        <p className="font-mono text-2xs break-all text-muted-foreground">
          {t('settings.agents.endpointPreview', 'Launches get {{url}}', { url: preview })}
        </p>
      ) : (
        <p className="text-2xs text-muted-foreground">
          {t(
            'settings.agents.endpointHint',
            'Point {{agent}} at a proxy, gateway or compatible service. A port alone targets http://127.0.0.1.',
            { agent: label }
          )}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          readOnly={pending}
          onChange={(event) => setApiKey(event.target.value)}
          aria-label={t('settings.agents.endpointApiKey', 'API key for {{agent}}', {
            agent: label
          })}
          aria-invalid={apiKey && keyNameMissing ? true : undefined}
          placeholder={
            hasKey
              ? t('settings.agents.endpointApiKeySaved', 'Saved key · enter to replace')
              : t('settings.agents.endpointApiKeyNew', 'API key')
          }
          className="h-7 min-w-40 flex-1"
        />
        <Button
          type="button"
          size="xs"
          disabled={!apiKey.trim() || pending}
          onClick={() => {
            if (!apiKey.trim()) {
              return
            }
            write(
              'key',
              () => onMutate({ type: 'endpoint', agent, apiKey }),
              () => setApiKey('')
            )
          }}
        >
          {t('settings.agents.save', 'Save')}
        </Button>
        {hasKey ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={pending}
            onClick={() =>
              write('clear', () => onMutate({ type: 'endpoint', agent, clearApiKey: true }))
            }
          >
            {t('settings.agents.endpointApiKeyRemove', 'Remove key')}
          </Button>
        ) : null}
      </div>
      {apiKey.trim() && keyNameMissing ? (
        <FieldError
          text={t(
            'settings.agents.endpointApiKeyNeedsName',
            'Name the variable this key is sent in before saving it.'
          )}
        />
      ) : null}
      {urlNameMissing ? (
        <FieldError
          text={t(
            'settings.agents.endpointUrlNeedsName',
            'Name the variable this endpoint is sent in before saving it.'
          )}
        />
      ) : null}
      <div>
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          aria-expanded={namesOpen}
          onClick={() => setNamesOpen((open) => !open)}
        >
          <ChevronRight className={cn('size-3 transition-transform', namesOpen && 'rotate-90')} />
          {t('settings.agents.endpointNames', 'Variable names')}
        </Button>
      </div>
      {namesOpen ? (
        <div className="space-y-2 border-l border-border/50 pl-3">
          {(['endpointEnvVar', 'apiKeyEnvVar'] as const).map((name) => (
            <div key={name} className="space-y-1">
              <span className="text-xs text-muted-foreground">
                {name === 'endpointEnvVar'
                  ? t('settings.agents.endpointUrlVar', 'Endpoint variable')
                  : t('settings.agents.endpointKeyVar', 'API key variable')}
              </span>
              <Input
                {...field(name)}
                placeholder={name === 'endpointEnvVar' ? 'OPENAI_BASE_URL' : 'OPENAI_API_KEY'}
                aria-label={
                  name === 'endpointEnvVar'
                    ? t('settings.agents.endpointUrlVar', 'Endpoint variable')
                    : t('settings.agents.endpointKeyVar', 'API key variable')
                }
                onKeyDown={onKeyDown}
                variant="code"
                className="h-7"
              />
              {invalid.has(name) ? (
                <FieldError
                  text={t(
                    'settings.agents.endpointNameInvalid',
                    'Use letters, digits and underscores, starting with a letter or underscore.'
                  )}
                />
              ) : null}
            </div>
          ))}
          <p className="text-2xs text-muted-foreground">
            {t(
              'settings.agents.endpointNamesHint',
              'Clear a name to fall back to this agent’s default. Change it for any gateway that reads another variable.'
            )}
          </p>
        </div>
      ) : null}
      {conflicts.length ? (
        <p className="text-2xs text-muted-foreground">
          {t(
            'settings.agents.endpointConflicts',
            'Environment sets {{names}} too, which wins over this endpoint.',
            { names: conflicts.join(', ') }
          )}
        </p>
      ) : null}
    </div>
  )
}

function FieldError({ text }: { text: string }): React.JSX.Element {
  return <p className="text-2xs text-destructive">{text}</p>
}
