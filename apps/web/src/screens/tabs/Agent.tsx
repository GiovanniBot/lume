import { Card } from '@/components/ui/card';
import { Screen } from '../../components/Screen';
import { useStore } from '../../data/storeContext';
import { CloudAgent } from './agent/CloudAgent';
import { LocalAgent } from './agent/LocalAgent';

export function Agent() {
  const store = useStore();
  return (
    <Screen title="Agente" subtitle="Quem ensina é o seu agente de IA. O Lume guarda o que ele cria para você.">
      <Card tone="raised">
        <p>
          O seu próprio agente (ChatGPT, Claude ou outro) vira o seu tutor: conversa com você, entende como você aprende
          e deixa aqui as perguntas da revisão diária. O Lume não tem IA própria e <strong>nunca vê suas conversas</strong>;
          recebe só o que o agente salva: perguntas, anotações curtas e seu jeito de aprender.
        </p>
      </Card>
      {/* Wide screens: two columns (the address on the left, how to connect on the right); wide sections span both. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        {store.mode === 'local' ? <LocalAgent store={store} /> : <CloudAgent store={store} />}
      </div>
    </Screen>
  );
}
