import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { LocalDataStore } from '../../../data/DataStore';
import { LocalAgent } from './LocalAgent';

// Rendering never touches the store; the sample button only uses it when clicked.
const store = {} as LocalDataStore;

describe('LocalAgent', () => {
  const html = renderToStaticMarkup(<LocalAgent store={store} />);

  it('says the agent works with an account and offers the sample questions', () => {
    expect(html).toContain('Seu agente ensina quando você tem uma conta');
    expect(html).toContain('Carregar perguntas de exemplo');
  });

  it('has no pack import or export, nor the advanced mode', () => {
    expect(html).not.toMatch(/importar|exportar|pacote|avançado/i);
    expect(html).not.toContain('type="file"');
  });
});
