import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { AGENT_PATH } from '../../components/tabs';
import { useStore } from '../../data/storeContext';
import { saveAgentStep } from '../../lib/agentSetup';
import { remoteMcpUrl } from '../../lib/agentConfig';
import { EASE_LUME } from '../../lib/motion';
import { AddressCard, ConnectGuides } from '../tabs/agent/ConnectByAddress';

/**
 * `/comecar/agente`, the second first-run step (once per device, after choosing the trail): why the agent matters and
 * the essentials to connect it, with the same address card and guides as the agent screen. Both buttons go to Hoje.
 */
export function ConnectAgent() {
  const store = useStore();
  const navigate = useNavigate();

  // Seen: it never shows again here, even if the learner leaves by the address bar.
  useEffect(() => {
    saveAgentStep('later');
  }, []);

  function finish(step: 'done' | 'later') {
    saveAgentStep(step);
    navigate('/hoje', { replace: true });
  }

  return (
    <motion.div
      className="mx-auto flex min-h-dvh w-full max-w-content flex-col gap-6 px-4 pt-8 md:max-w-[640px] lg:max-w-[880px] lg:pt-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_LUME }}
    >
      {/* A fixed box from the first paint: the halo and the mascot never resize it. */}
      <div className="relative flex h-20 flex-none flex-col items-center">
        <span className="absolute -top-3 size-28 rounded-full bg-halo blur-[6px]" aria-hidden />
        <LumeMascot state="oi" size={80} className="relative" />
      </div>
      <div className="flex flex-col gap-2 text-center">
        <h1 className="min-h-[1.3em] text-[1.5rem] leading-[1.3]">Conecte o seu agente</h1>
        <p className="mx-auto max-w-[560px] text-muted-foreground">
          O Lume não tem IA própria: é o seu agente — Claude, ChatGPT ou outro — que cria as bases, os exercícios e as perguntas para você.
        </p>
      </div>

      {store.mode === 'cloud' ? (
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <AddressCard url={remoteMcpUrl(store.project.url)} primary={false} />
          <ConnectGuides store={store} url={remoteMcpUrl(store.project.url)} keys={false} />
        </div>
      ) : (
        <Card>
          <p className="text-muted-foreground">
            No modo local, o Claude usa o servidor do Lume da pasta do projeto e grava as perguntas num arquivo que você importa aqui.
          </p>
          <Link to={AGENT_PATH} className="inline-flex min-h-11 items-center gap-1 self-start font-bold no-underline hover:underline">
            Ver como configurar
            <ArrowRight size={16} aria-hidden />
          </Link>
        </Card>
      )}

      <p className="text-center text-sm text-muted-foreground">Você encontra isso depois em Perfil › Configurações › Seu agente.</p>

      {/* Phones and tablets: within thumb reach at the bottom, like the first step. Desktop: inline. */}
      <footer className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-linear-to-t from-background from-70% to-transparent pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mt-0 lg:flex-row-reverse lg:items-center lg:justify-start lg:gap-3 lg:bg-none lg:pt-0 lg:pb-12">
        <Button className="w-full lg:w-auto lg:min-w-48" onClick={() => finish('done')}>
          Já conectei, continuar
        </Button>
        <Button variant="ghost" className="w-full lg:w-auto" onClick={() => finish('later')}>
          Fazer isso depois
        </Button>
      </footer>
    </motion.div>
  );
}
