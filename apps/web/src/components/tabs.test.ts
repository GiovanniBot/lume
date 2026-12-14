import { describe, expect, it } from 'vitest';
import { activeTabIndex, AGENT_PATH, SIDEBAR_MAIN, SIDEBAR_SECONDARY, TABS } from './tabs';

const tabBar = (pathname: string) => TABS[activeTabIndex(TABS, pathname)]?.label;
const sidebar = (pathname: string) => {
  const items = [...SIDEBAR_MAIN, ...SIDEBAR_SECONDARY];
  return items[activeTabIndex(items, pathname)]?.label;
};

describe('the phone tab bar', () => {
  it('has five destinations', () => {
    expect(TABS.map((tab) => tab.label)).toEqual(['Hoje', 'Mapa', 'Código', 'Trilhas', 'Perfil']);
  });

  it('highlights a tab on its path and below it', () => {
    expect(tabBar('/mapa')).toBe('Mapa');
    expect(tabBar('/mapa/js')).toBe('Mapa');
    expect(tabBar('/mapas')).toBeUndefined();
  });

  it('keeps Perfil highlighted on its inner screens', () => {
    expect(tabBar('/configuracoes')).toBe('Perfil');
    expect(tabBar(AGENT_PATH)).toBe('Perfil');
    expect(tabBar('/anotacoes')).toBe('Perfil');
    expect(tabBar('/diario')).toBe('Perfil');
  });
});

describe('the desktop sidebar', () => {
  it('lists Anotações and, apart, the agent and the settings', () => {
    expect(SIDEBAR_MAIN.map((tab) => tab.label)).toEqual(['Hoje', 'Mapa', 'Código', 'Trilhas', 'Anotações', 'Perfil']);
    expect(SIDEBAR_SECONDARY.map((tab) => tab.label)).toEqual(['Seu agente', 'Configurações']);
  });

  it('highlights the most specific item', () => {
    expect(sidebar(AGENT_PATH)).toBe('Seu agente');
    expect(sidebar('/configuracoes')).toBe('Configurações');
    expect(sidebar('/anotacoes')).toBe('Anotações');
    expect(sidebar('/perfil')).toBe('Perfil');
    expect(sidebar('/diario')).toBe('Perfil');
    expect(sidebar('/trilhas')).toBe('Trilhas');
  });
});
