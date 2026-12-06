import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Snippet } from '../../../components/Snippet';
import { TextField } from '../../../components/TextField';
import { DEFAULT_LUME_FOLDER, TOKEN_PLACEHOLDER, agentConfig } from '../../../lib/agentConfig';

const FOLDER_KEY = 'lume.agentFolder';

function readFolder(): string {
  try {
    return localStorage.getItem(FOLDER_KEY) ?? '';
  } catch {
    return '';
  }
}

interface ConnectCardProps {
  /** Cloud mode: the project, and the new key while it is on screen (`null` = placeholder). */
  cloud?: { token: string | null; url: string; anonKey: string };
}

/** The configuration to paste in Claude, with the folder and (in cloud mode) the key filled in. */
export function ConnectCard({ cloud }: ConnectCardProps) {
  const [folder, setFolder] = useState(readFolder);
  const [format, setFormat] = useState<'command' | 'json'>('command');

  function changeFolder(value: string) {
    setFolder(value);
    try {
      localStorage.setItem(FOLDER_KEY, value);
    } catch {
      // Private mode: the folder is just not remembered.
    }
  }

  const config = agentConfig({
    folder,
    cloud: cloud && { token: cloud.token ?? TOKEN_PLACEHOLDER, supabaseUrl: cloud.url, anonKey: cloud.anonKey },
  });

  return (
    <Card>
      <h2>Configurar o Claude</h2>
      <p className="text-muted-foreground">
        O servidor do Lume para o Claude fica na pasta do projeto. Rode <code>npm run build</code> nela uma vez e diga
        aqui onde ela está.
      </p>
      <TextField
        label="Pasta do Lume no seu computador"
        placeholder={DEFAULT_LUME_FOLDER}
        spellCheck={false}
        autoCapitalize="off"
        value={folder}
        onChange={(event) => changeFolder(event.target.value)}
      />

      <Tabs value={format} onValueChange={(value) => setFormat(value as 'command' | 'json')}>
        <TabsList aria-label="Formato da configuração">
          <TabsTrigger value="command">Claude Code</TabsTrigger>
          <TabsTrigger value="json">JSON</TabsTrigger>
        </TabsList>
        <TabsContent value="command">
          <p className="text-sm text-muted-foreground">Cole no terminal:</p>
          <Snippet label="Comando para o Claude Code" text={config.command} wrap />
        </TabsContent>
        <TabsContent value="json">
          <p className="text-sm text-muted-foreground">
            Para o <code>.mcp.json</code> de um projeto ou o arquivo de configuração do Claude Desktop:
          </p>
          <Snippet label="Configuração em JSON" text={config.json} />
        </TabsContent>
      </Tabs>
      {cloud && !cloud.token && (
        <p className="text-sm text-muted-foreground">
          Troque <code>{TOKEN_PLACEHOLDER}</code> pela sua chave. Ao criar uma chave nova, ela já aparece aqui preenchida.
        </p>
      )}
    </Card>
  );
}
