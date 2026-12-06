import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CopyButton } from '../../../components/CopyButton';
import { Snippet } from '../../../components/Snippet';
import type { CloudDataStore } from '../../../data/DataStore';
import { claudeCodeRemoteCommand } from '../../../lib/agentConfig';
import { AgentKeys, type NewKey } from './AgentKeys';

/** The address to paste in the agent, big and easy to copy: the one thing most learners need here. */
export function AddressCard({ url }: { url: string }) {
  return (
    <Card tone="glow">
      <h2>Endereço do Lume para o seu agente</h2>
      <p className="text-muted-foreground">
        Cole no ChatGPT, no Claude ou em outro agente. Ao conectar, ele pede para você entrar no Lume e permitir o
        acesso.
      </p>
      <pre
        className="m-0 rounded-lg border border-dashed border-primary/50 bg-background px-4 py-4 font-mono text-base leading-normal break-all whitespace-pre-wrap text-primary select-all"
        tabIndex={0}
        aria-label="Endereço do Lume"
      >
        {url}
      </pre>
      <CopyButton text={url} label="Copiar endereço" variant="default" block />
    </Card>
  );
}

/** Numbered steps, each a short sentence. */
function Steps({ children }: { children: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {children.map((step, index) => (
        <li key={index} className="flex gap-3">
          <span className="grid size-7 flex-none place-items-center rounded-full bg-raised text-sm font-bold text-primary" aria-hidden>
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">{step}</div>
        </li>
      ))}
    </ol>
  );
}

interface ConnectGuidesProps {
  store: CloudDataStore;
  url: string;
  newKey: NewKey | null;
  onNewKey: (key: NewKey | null) => void;
}

/** How to add the address in each agent, one tab per agent; "Outros" also holds the agent keys. */
export function ConnectGuides({ store, url, newKey, onNewKey }: ConnectGuidesProps) {
  return (
    <Card>
      <h2>Como conectar</h2>
      <Tabs defaultValue="chatgpt">
        {/* Two by two where four labels don't fit side by side (phones, the desktop column). */}
        <TabsList aria-label="Seu agente" className="grid-flow-row grid-cols-2 md:grid-flow-col md:grid-cols-none lg:grid-flow-row lg:grid-cols-2">
          <TabsTrigger value="chatgpt">ChatGPT</TabsTrigger>
          <TabsTrigger value="claude">Claude</TabsTrigger>
          <TabsTrigger value="claude-code">Claude Code</TabsTrigger>
          <TabsTrigger value="outros">Outros</TabsTrigger>
        </TabsList>

        <TabsContent value="chatgpt">
          <Steps>
            {[
              <p key="1">Abra o ChatGPT e entre nas configurações.</p>,
              <p key="2">
                Procure por conectores ou apps e adicione um <strong>servidor MCP personalizado</strong>. Às vezes a
                opção fica num “modo desenvolvedor”.
              </p>,
              <p key="3">Cole o endereço do Lume e confirme.</p>,
              <p key="4">
                Entre com a sua conta do Lume e toque em <strong>Permitir</strong>.
              </p>,
            ]}
          </Steps>
          <p className="text-sm text-muted-foreground">
            Conectores personalizados dependem do plano do ChatGPT: nem todo plano mostra essa opção, e o caminho no menu
            muda de vez em quando.
          </p>
        </TabsContent>

        <TabsContent value="claude">
          <Steps>
            {[
              <p key="1">
                No Claude (site ou app), abra <strong>Configurações → Conectores</strong>. Em alguns planos fica em
                Personalizar → Conectores.
              </p>,
              <p key="2">
                Toque em <strong>Adicionar conector personalizado</strong>, dê o nome Lume e cole o endereço.
              </p>,
              <p key="3">
                Toque em <strong>Conectar</strong>, entre com a sua conta do Lume e permita o acesso.
              </p>,
            ]}
          </Steps>
          <p className="text-sm text-muted-foreground">
            Funciona nos planos Free (um conector personalizado), Pro, Max, Team e Enterprise.
          </p>
        </TabsContent>

        <TabsContent value="claude-code">
          <Steps>
            {[
              <div key="1" className="flex flex-col gap-2">
                <p>No terminal, rode:</p>
                <Snippet label="Comando para o Claude Code" text={claudeCodeRemoteCommand(url)} wrap />
              </div>,
              <p key="2">
                Digite <code>/mcp</code> no Claude Code e entre com a sua conta do Lume.
              </p>,
            ]}
          </Steps>
        </TabsContent>

        <TabsContent value="outros">
          <p>
            Qualquer agente que aceite servidores MCP remotos com OAuth usa o mesmo endereço: ao conectar, ele pede para
            você entrar no Lume.
          </p>
          <p className="text-muted-foreground">
            Se o agente não tiver OAuth, crie uma <strong>chave do agente</strong> e configure o envio dela no cabeçalho{' '}
            <code className="wrap-anywhere">Authorization: Bearer lume_…</code>. É uma senha só para o agente; você pode
            revogar quando quiser.
          </p>
          <AgentKeys store={store} newKey={newKey} onNewKey={onNewKey} />
        </TabsContent>
      </Tabs>
      <p className="border-t border-border pt-3 text-sm text-muted-foreground">
        Depois de conectar, peça, por exemplo: “me ensina closures do jeito que eu aprendo”.
      </p>
    </Card>
  );
}
