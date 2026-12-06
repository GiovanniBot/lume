import { describe, expect, it } from 'vitest';
import { isTabActive, TABS } from './tabs';

const tab = (path: string) => TABS.find((item) => item.path === path)!;

describe('isTabActive', () => {
  it('is active on its own path and below it', () => {
    expect(isTabActive(tab('/mapa'), '/mapa')).toBe(true);
    expect(isTabActive(tab('/mapa'), '/mapa/js')).toBe(true);
    expect(isTabActive(tab('/mapa'), '/mapas')).toBe(false);
    expect(isTabActive(tab('/hoje'), '/mapa')).toBe(false);
  });

  it('keeps Perfil highlighted on Configurações', () => {
    expect(isTabActive(tab('/perfil'), '/configuracoes')).toBe(true);
    expect(isTabActive(tab('/perfil'), '/perfil')).toBe(true);
    expect(isTabActive(tab('/hoje'), '/configuracoes')).toBe(false);
  });
});
