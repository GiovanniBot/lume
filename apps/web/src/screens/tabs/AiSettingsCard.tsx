import { ExternalLink, KeyRound, Trash2, Zap } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice } from '../../components/Status';
import { TextField } from '../../components/TextField';
import { UserFacingError } from '../../data/DataStore';
import { scrollBehavior } from '../../lib/motion';
import { useSubmit } from '../../lib/useSubmit';
import { loadAiSettings, removeAiSettings, saveAiSettings, type AiSettings } from '../../tutor/aiSettings';
import { PROVIDER_IDS, PROVIDERS, TutorError, type ModelOption, type ProviderId } from '../../tutor/providers';

/** Last characters of the key, so the learner can tell which one is saved without showing it. */
const maskKey = (key: string) => `••••${key.slice(-4)}`;

const errorText = (error: unknown) =>
  error instanceof TutorError ? error.message : 'Não conseguimos falar com o provedor. Confira a chave e a internet e tente de novo.';

/**
 * "IA no app" (Configurações): the learner's own provider key for the tutor on the exercise screen. It is kept only in
 * this browser and every message goes straight from here to the provider.
 */
export function AiSettingsCard() {
  const [settings, setSettings] = useState<AiSettings | null | undefined>(undefined);

  const { hash } = useLocation();

  useEffect(() => {
    loadAiSettings().then(setSettings, () => setSettings(null));
  }, []);

  // The exercise screen links here (`/configuracoes#ia`): bring the card into view once it has its content.
  useEffect(() => {
    if (hash === '#ia' && settings !== undefined) document.getElementById('ia')?.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  }, [hash, settings]);

  return (
    <Card id="ia" className="scroll-mt-6">
      <h2>IA no app</h2>
      <p className="text-muted-foreground">
        Com uma chave de IA sua, os exercícios de código ganham um tutor que conversa com você sem sair da tela.
      </p>
      <p className="text-sm text-muted-foreground">
        A chave fica só neste aparelho; as mensagens vão direto do seu navegador para o provedor escolhido; o uso é cobrado pelo provedor
        na sua conta. Ao sair ou apagar seus dados, a chave e as conversas com o tutor são apagadas daqui.
      </p>
      {settings === undefined ? null : settings ? (
        <Connected settings={settings} onChange={setSettings} />
      ) : (
        <Connect onConnected={setSettings} />
      )}
    </Card>
  );
}

function ProviderChoice({ value, onChange }: { value: ProviderId; onChange: (provider: ProviderId) => void }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby="ai-provider-label">
      <span id="ai-provider-label" className="text-sm font-bold">
        Provedor
      </span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PROVIDER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={cn(
              'min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-[border-color,background-color] duration-200 ease-lume',
              value === id ? 'border-primary bg-accent text-foreground shadow-glow-select' : 'border-border bg-card text-muted-foreground hover:border-muted-foreground',
            )}
          >
            {PROVIDERS[id].label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Connect({ onConnected }: { onConnected: (settings: AiSettings) => void }) {
  const [provider, setProvider] = useState<ProviderId>('anthropic');
  const [apiKey, setApiKey] = useState('');
  const { busy, error, run } = useSubmit();
  const info = PROVIDERS[provider];

  function submit(event: FormEvent) {
    event.preventDefault();
    const key = apiKey.trim();
    if (!key) return;
    void run(async () => {
      // Listing the models checks the key and gives the default model in one request.
      let models: ModelOption[];
      try {
        models = await info.listModels(key);
      } catch (caught) {
        throw new UserFacingError(errorText(caught));
      }
      const settings: AiSettings = { provider, apiKey: key, model: info.defaultModel(models) ?? '' };
      await saveAiSettings(settings);
      setApiKey('');
      onConnected(settings);
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <ProviderChoice value={provider} onChange={setProvider} />
      <TextField
        label="Chave da API"
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder={info.keyPlaceholder}
        value={apiKey}
        onChange={(event) => setApiKey(event.target.value)}
        hint={
          <a href={info.keyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold">
            Criar uma chave no site do provedor
            <ExternalLink size={14} aria-hidden />
          </a>
        }
      />
      <Button type="submit" variant="secondary" className="w-full" icon={<KeyRound size={18} />} loading={busy} disabled={!apiKey.trim()}>
        Conectar
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </form>
  );
}

function Connected({ settings, onChange }: { settings: AiSettings; onChange: (settings: AiSettings | null) => void }) {
  const info = PROVIDERS[settings.provider];
  const selectId = useId();
  const [models, setModels] = useState<ModelOption[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [tested, setTested] = useState<string | null>(null);
  const testing = useSubmit();

  useEffect(() => {
    const controller = new AbortController();
    info.listModels(settings.apiKey, controller.signal).then(
      (list) => setModels(list),
      (error: unknown) => {
        if (!controller.signal.aborted) setListError(errorText(error));
      },
    );
    return () => controller.abort();
  }, [info, settings.apiKey]);

  // The saved model may have left the list; it stays an option so the select shows the truth.
  const options = models && settings.model && !models.some((model) => model.id === settings.model) ? [{ id: settings.model, label: settings.model }, ...models] : (models ?? []);

  async function chooseModel(model: string) {
    const next = { ...settings, model };
    await saveAiSettings(next);
    setTested(null);
    onChange(next);
  }

  function test() {
    setTested(null);
    void testing.run(async () => {
      let reply = '';
      try {
        await info.streamChat({
          apiKey: settings.apiKey,
          model: settings.model,
          system: 'Responda em português, numa frase curta.',
          turns: [{ role: 'user', text: 'Diga só: tudo certo.' }],
          maxTokens: 256,
          onText: (delta) => (reply += delta),
        });
      } catch (caught) {
        throw new UserFacingError(errorText(caught));
      }
      setTested(reply.trim() ? `Funcionou. Resposta: “${reply.trim().slice(0, 80)}”` : 'Funcionou: o provedor aceitou a chave e o modelo.');
    });
  }

  async function remove() {
    await removeAiSettings();
    setConfirming(false);
    onChange(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-border bg-background px-4 py-3 text-sm">
        <dt className="text-muted-foreground">Provedor</dt>
        <dd className="font-semibold">{info.label}</dd>
        <dt className="text-muted-foreground">Chave</dt>
        <dd className="font-mono">{maskKey(settings.apiKey)}</dd>
      </dl>
      <div className="flex flex-col gap-2">
        <Label htmlFor={selectId}>Modelo</Label>
        <select
          id={selectId}
          value={settings.model}
          disabled={!models}
          onChange={(event) => void chooseModel(event.target.value)}
          className="min-h-12 w-full rounded-lg border border-input bg-background px-3 text-foreground focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none disabled:opacity-55"
        >
          {!models && <option value={settings.model}>{listError ? settings.model || 'Sem lista de modelos' : 'Carregando modelos…'}</option>}
          {options.map((model) => (
            <option key={model.id} value={model.id}>
              {model.label}
            </option>
          ))}
        </select>
        {listError && <p className="text-sm text-destructive">{listError}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" className="flex-1" icon={<Zap size={18} />} loading={testing.busy} disabled={!settings.model} onClick={test}>
          Testar
        </Button>
        <Button variant="destructive" className="flex-1" icon={<Trash2 size={18} />} onClick={() => setConfirming(true)}>
          Remover chave
        </Button>
      </div>
      {testing.error && <Notice tone="error">{testing.error}</Notice>}
      {tested && <Notice tone="success">{tested}</Notice>}
      <ConfirmDialog
        open={confirming}
        title="Remover a chave deste aparelho?"
        description="O tutor dos exercícios para de funcionar até você conectar uma chave de novo. A chave continua valendo no site do provedor."
        confirmLabel="Remover chave"
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
