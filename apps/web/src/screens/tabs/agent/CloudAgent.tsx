import { useState } from 'react';
import { Disclosure } from '../../../components/Disclosure';
import type { CloudDataStore } from '../../../data/DataStore';
import { remoteMcpUrl } from '../../../lib/agentConfig';
import type { NewKey } from './AgentKeys';
import { AddressCard, ConnectGuides } from './ConnectByAddress';
import { ConnectCard } from './ConnectCard';

/** Cloud mode: one address for every agent, steps per agent, and the local server for who prefers it. */
export function CloudAgent({ store }: { store: CloudDataStore }) {
  const url = remoteMcpUrl(store.project.url);
  // Shared by "Outros" (where it is created) and the advanced configuration (where it is filled in).
  const [newKey, setNewKey] = useState<NewKey | null>(null);

  return (
    <>
      <AddressCard url={url} />
      <ConnectGuides store={store} url={url} newKey={newKey} onNewKey={setNewKey} />
      <Disclosure
        className="lg:col-span-2"
        title="Modo avançado"
        description="O servidor do Lume rodando no seu computador, com uma chave do agente (crie em Outros)."
      >
        <ConnectCard cloud={{ token: newKey?.token ?? null, url: store.project.url, anonKey: store.project.anonKey }} />
      </Disclosure>
    </>
  );
}
