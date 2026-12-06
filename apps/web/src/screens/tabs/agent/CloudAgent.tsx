import type { CloudDataStore } from '../../../data/DataStore';
import { remoteMcpUrl } from '../../../lib/agentConfig';
import { AddressCard, ConnectGuides } from './ConnectByAddress';

/** Cloud mode: one address for every agent and the steps per agent. */
export function CloudAgent({ store }: { store: CloudDataStore }) {
  const url = remoteMcpUrl(store.project.url);
  return (
    <>
      <AddressCard url={url} />
      <ConnectGuides store={store} url={url} />
    </>
  );
}
