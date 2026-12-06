import { Screen } from '../../components/Screen';
import { useStore } from '../../data/storeContext';
import { CloudAgent } from './agent/CloudAgent';
import { LocalAgent } from './agent/LocalAgent';

/** `/configuracoes/agente`: how to connect the learner's agent (an inner screen of Configurações). */
export function Agent() {
  const store = useStore();
  return (
    <Screen
      title="Seu agente de IA"
      area="agent"
      back={{ to: '/configuracoes', label: 'Configurações' }}
      subtitle="Seu ChatGPT ou Claude vira seu tutor e deixa aqui as perguntas da revisão. O Lume nunca vê suas conversas."
    >
      {/* Wide screens: two columns (the address on the left, how to connect on the right); wide sections span both. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        {store.mode === 'local' ? <LocalAgent store={store} /> : <CloudAgent store={store} />}
      </div>
    </Screen>
  );
}
