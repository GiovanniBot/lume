import { CalendarDays, CodeXml, Map as MapIcon, Sparkles, UserRound, type LucideIcon } from 'lucide-react';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

// Hoje is a calendar, not a flame: the mascot is the one flame on screen.
export const TABS: readonly Tab[] = [
  { path: '/hoje', label: 'Hoje', icon: CalendarDays },
  // The study path lives in the map: its screen is "Sua trilha".
  { path: '/mapa', label: 'Mapa', icon: MapIcon },
  { path: '/codigo', label: 'Código', icon: CodeXml },
  { path: '/agente', label: 'Agente', icon: Sparkles },
  { path: '/perfil', label: 'Perfil', icon: UserRound },
];
