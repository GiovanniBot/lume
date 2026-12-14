import type { LucideIcon } from 'lucide-react';
import { AREA_ICONS, type Area } from '../lib/identity';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Its screen's colour (Cor como mapa): the icon takes it while the item is active. */
  area: Area;
  /** Inner screens that belong to this item (it stays highlighted there), e.g. Configurações under Perfil on phones. */
  also?: readonly string[];
}

/** Where the agent setup lives (an inner screen of Configurações). */
export const AGENT_PATH = '/configuracoes/agente';

// Hoje is a calendar, not a flame: the mascot is the one flame on screen.
const HOJE: Tab = { path: '/hoje', label: 'Hoje', icon: AREA_ICONS.today, area: 'today' };
// The study path lives in the map: its screen is "Sua trilha".
const MAPA: Tab = { path: '/mapa', label: 'Mapa', icon: AREA_ICONS.map, area: 'map' };
const CODIGO: Tab = { path: '/codigo', label: 'Código', icon: AREA_ICONS.code, area: 'code' };
// The ready-made trails and the modules of the learner's own.
const TRILHAS: Tab = { path: '/trilhas', label: 'Trilhas', icon: AREA_ICONS.trails, area: 'trails' };

/** The phone and tablet tab bar: five destinations; Anotações, the Diário and Configurações (with the agent) live under Perfil. */
export const TABS: readonly Tab[] = [HOJE, MAPA, CODIGO, TRILHAS, { path: '/perfil', label: 'Perfil', icon: AREA_ICONS.profile, area: 'profile', also: ['/configuracoes', '/anotacoes', '/diario'] }];

/** The desktop sidebar has room: Anotações is a destination of its own… */
export const SIDEBAR_MAIN: readonly Tab[] = [
  HOJE,
  MAPA,
  CODIGO,
  TRILHAS,
  { path: '/anotacoes', label: 'Anotações', icon: AREA_ICONS.notes, area: 'notes' },
  // The study diary is reached from Perfil only, so Perfil stays highlighted there.
  { path: '/perfil', label: 'Perfil', icon: AREA_ICONS.profile, area: 'profile', also: ['/diario'] },
];

/** …and the agent and the settings sit in a second group near the bottom. */
export const SIDEBAR_SECONDARY: readonly Tab[] = [
  { path: AGENT_PATH, label: 'Seu agente', icon: AREA_ICONS.agent, area: 'agent' },
  { path: '/configuracoes', label: 'Configurações', icon: AREA_ICONS.settings, area: 'settings' },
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
