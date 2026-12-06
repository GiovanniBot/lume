import { LIMITS, TEXT_LIMITS, type AgentToken } from '@lume/core';
import { Plus, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { CopyButton } from '../../../components/CopyButton';
import { LoadError, Loading, Notice } from '../../../components/Status';
import { TextField } from '../../../components/TextField';
import type { CloudDataStore } from '../../../data/DataStore';
import { useLoad } from '../../../data/useLoad';
import { formatDateTime } from '../../../lib/format';
import { useSubmit } from '../../../lib/useSubmit';

export interface NewKey {
  name: string;
  token: string;
}

interface AgentKeysProps {
  store: CloudDataStore;
  /** The key just created. It lives only in memory, only while the Agente tab is open. */
  newKey: NewKey | null;
  onNewKey: (key: NewKey | null) => void;
}

/** Agent keys, for agents without OAuth: create one (shown once), list and revoke. */
export function AgentKeys({ store, newKey, onNewKey }: AgentKeysProps) {
  const tokens = useLoad(useCallback(() => store.listAgentTokens(), [store]));

  return (
    <div className="flex flex-col gap-4">
      <AnimatePresence initial={false} mode="popLayout">
        {newKey ? (
          <NewKeyCard key="new" name={newKey.name} token={newKey.token} onDone={() => onNewKey(null)} />
        ) : (
          <CreateKeyForm
            key="create"
            store={store}
            activeCount={tokens.status === 'ready' ? tokens.data.filter((token) => !token.revokedAt).length : 0}
            onCreated={(name, token) => {
              onNewKey({ name, token });
              tokens.reload();
            }}
          />
        )}
      </AnimatePresence>

      {tokens.status === 'loading' && <Loading />}
      {tokens.status === 'error' && <LoadError onRetry={tokens.reload} />}
      {tokens.status === 'ready' && <KeyList store={store} tokens={tokens.data} onChanged={tokens.reload} />}
    </div>
  );
}

function CreateKeyForm({
  store,
  activeCount,
  onCreated,
}: {
  store: CloudDataStore;
  activeCount: number;
  onCreated: (name: string, token: string) => void;
}) {
  const [name, setName] = useState('Meu agente');
  const { busy, error, run } = useSubmit();
  const full = activeCount >= LIMITS.activeAgentTokens;

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    void run(async () => onCreated(trimmed, await store.createAgentToken(trimmed)));
  }

  return (
    <motion.form
      className="flex flex-col gap-4"
      onSubmit={submit}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <TextField
        label="Nome da chave"
        hint="Para você reconhecer depois, por exemplo o agente ou o computador onde ela está."
        maxLength={TEXT_LIMITS.tokenName}
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      {full && <Notice tone="error">{`Você já tem ${LIMITS.activeAgentTokens} chaves ativas. Revogue uma para criar outra.`}</Notice>}
      <Button type="submit" variant="secondary" className="w-full" loading={busy} disabled={full || !name.trim()} icon={<Plus size={18} />}>
        Criar chave do agente
      </Button>
    </motion.form>
  );
}

function NewKeyCard({ name, token, onDone }: { name: string; token: string; onDone: () => void }) {
  return (
    <motion.section
      className="flex flex-col gap-3 rounded-xl border border-primary/50 bg-glow-strong p-6 shadow-[0_0_32px_-12px_rgb(255_179_71/0.6)]"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      aria-labelledby="new-key-title"
    >
      <h3 id="new-key-title">Sua chave “{name}”</h3>
      <pre className="m-0 rounded-lg border border-dashed border-primary/50 bg-background px-4 py-3 font-mono text-[0.8125rem] break-all whitespace-pre-wrap text-primary select-all" tabIndex={0} aria-label="Chave do agente">
        {token}
      </pre>
      <CopyButton text={token} label="Copiar chave" variant="default" block />
      <p className="flex gap-2 text-sm text-mastery-yellow [&_svg]:mt-0.5 [&_svg]:flex-none">
        <TriangleAlert size={18} aria-hidden />
        <span>
          Guarde agora: esta chave não aparece de novo. Ela também já está na configuração do modo avançado. Se perder,
          revogue e crie outra.
        </span>
      </p>
      <Button variant="ghost" className="w-full" onClick={onDone}>
        Pronto, já guardei
      </Button>
    </motion.section>
  );
}

function KeyList({ store, tokens, onChanged }: { store: CloudDataStore; tokens: AgentToken[]; onChanged: () => void }) {
  const [revoking, setRevoking] = useState<AgentToken | null>(null);
  const { busy, error, run } = useSubmit();
  const active = tokens.filter((token) => !token.revokedAt);
  const revoked = tokens.filter((token) => token.revokedAt);
  const close = useCallback(() => setRevoking(null), []);

  async function revoke() {
    if (!revoking) return;
    const ok = await run(() => store.revokeAgentToken(revoking.id));
    setRevoking(null);
    if (ok) onChanged();
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <h3>Suas chaves</h3>
      {active.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma chave ativa.</p>
      ) : (
        <ul className="flex flex-col">
          {active.map((token) => (
            <li key={token.id} className="flex items-center justify-between gap-3 border-t border-border py-3 first:border-t-0">
              <div>
                <strong>{token.name}</strong>
                <p className="text-sm text-muted-foreground">
                  Criada em {formatDateTime(token.createdAt)} ·{' '}
                  {token.lastUsedAt ? `usada em ${formatDateTime(token.lastUsedAt)}` : 'ainda não usada'}
                </p>
              </div>
              <Button variant="ghost" className="flex-none text-destructive" onClick={() => setRevoking(token)}>
                Revogar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {revoked.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {revoked.length === 1 ? '1 chave revogada' : `${revoked.length} chaves revogadas`}: {revoked.map((token) => token.name).join(', ')}.
        </p>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <ConfirmDialog
        open={revoking !== null}
        title={`Revogar “${revoking?.name ?? ''}”?`}
        description="O agente que usa esta chave para de acessar o Lume na hora. Suas perguntas e seu progresso continuam aqui."
        confirmLabel="Revogar"
        busy={busy}
        onConfirm={() => void revoke()}
        onCancel={close}
      />
    </div>
  );
}
