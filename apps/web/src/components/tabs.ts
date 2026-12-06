import { CodeXml, Flame, Map as MapIcon, Sparkles, UserRound, type LucideIcon } from 'lucide-react';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const TABS: readonly Tab[] = [
  { path: '/hoje', label: 'Hoje', icon: Flame },
  { path: '/mapa', label: 'Mapa', icon: MapIcon },
  { path: '/codigo', label: 'Código', icon: CodeXml },
  { path: '/agente', label: 'Agente', icon: Sparkles },
  { path: '/perfil', label: 'Perfil', icon: UserRound },
];
