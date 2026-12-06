import { CalendarDays, CodeXml, Map as MapIcon, Signpost, Sparkles, UserRound, type LucideIcon } from 'lucide-react';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Inner screens that belong to this tab (it stays highlighted there), e.g. Configurações under Perfil. */
  also?: readonly string[];
}

// Hoje is a calendar, not a flame: the mascot is the one flame on screen.
export const TABS: readonly Tab[] = [
  { path: '/hoje', label: 'Hoje', icon: CalendarDays },
  // The study path lives in the map: its screen is "Sua trilha".
  { path: '/mapa', label: 'Mapa', icon: MapIcon },
  { path: '/codigo', label: 'Código', icon: CodeXml },
  // The ready-made trails and the modules of the learner's own.
  { path: '/trilhas', label: 'Trilhas', icon: Signpost },
  { path: '/agente', label: 'Agente', icon: Sparkles },
  { path: '/perfil', label: 'Perfil', icon: UserRound, also: ['/configuracoes'] },
];

const within = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** Whether the tab is the current one: its own path and anything under it, or one of its inner screens. */
export function isTabActive(tab: Pick<Tab, 'path' | 'also'>, pathname: string): boolean {
  return within(pathname, tab.path) || (tab.also ?? []).some((path) => within(pathname, path));
}
