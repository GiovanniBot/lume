import { CalendarDays, CodeXml, Map as MapIcon, NotebookPen, Settings, Signpost, Sparkles, UserRound, type LucideIcon } from 'lucide-react';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Inner screens that belong to this item (it stays highlighted there), e.g. Configurações under Perfil on phones. */
  also?: readonly string[];
}

/** Where the agent setup lives (an inner screen of Configurações). */
export const AGENT_PATH = '/configuracoes/agente';

// Hoje is a calendar, not a flame: the mascot is the one flame on screen.
const HOJE: Tab = { path: '/hoje', label: 'Hoje', icon: CalendarDays };
// The study path lives in the map: its screen is "Sua trilha".
const MAPA: Tab = { path: '/mapa', label: 'Mapa', icon: MapIcon };
const CODIGO: Tab = { path: '/codigo', label: 'Código', icon: CodeXml };
// The ready-made trails and the modules of the learner's own.
const TRILHAS: Tab = { path: '/trilhas', label: 'Trilhas', icon: Signpost };

/** The phone and tablet tab bar: five destinations; Anotações and Configurações (with the agent) live under Perfil. */
export const TABS: readonly Tab[] = [HOJE, MAPA, CODIGO, TRILHAS, { path: '/perfil', label: 'Perfil', icon: UserRound, also: ['/configuracoes', '/anotacoes'] }];

/** The desktop sidebar has room: Anotações is a destination of its own… */
export const SIDEBAR_MAIN: readonly Tab[] = [
  HOJE,
  MAPA,
  CODIGO,
  TRILHAS,
  { path: '/anotacoes', label: 'Anotações', icon: NotebookPen },
  { path: '/perfil', label: 'Perfil', icon: UserRound },
];

/** …and the agent and the settings sit in a second group near the bottom. */
export const SIDEBAR_SECONDARY: readonly Tab[] = [
  { path: AGENT_PATH, label: 'Seu agente', icon: Sparkles },
  { path: '/configuracoes', label: 'Configurações', icon: Settings },
];

const within = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** How specifically an item matches the address: the length of its matching path, 0 when it does not match. */
function match(tab: Pick<Tab, 'path' | 'also'>, pathname: string): number {
  return Math.max(0, ...[tab.path, ...(tab.also ?? [])].filter((path) => within(pathname, path)).map((path) => path.length));
}

/**
 * The current item among `tabs`: the one whose path (or inner screens) matches the address most specifically, so
 * `/configuracoes/agente` is "Seu agente", not "Configurações". -1 when none matches.
 */
export function activeTabIndex(tabs: readonly Pick<Tab, 'path' | 'also'>[], pathname: string): number {
  let best = -1;
  let bestLength = 0;
  tabs.forEach((tab, index) => {
    const length = match(tab, pathname);
    if (length > bestLength) {
      best = index;
      bestLength = length;
    }
  });
  return best;
}
