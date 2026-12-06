import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { LocalDataStore } from '../../../data/DataStore';
import { LocalAgent } from './LocalAgent';

// Rendering never touches the store; the buttons only use it when clicked.
const store = {} as LocalDataStore;

describe('LocalAgent (self-hosted from the repository)', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/configuracoes/agente']}>
      <LocalAgent store={store} />
    </MemoryRouter>,
  );

  it('says this is the self-hosted mode and shows the steps, the local server config and the pack', () => {
    expect(html).toContain('Modo local: você roda o Lume pelo repositório');
    expect(html).toContain('Como funciona');
    expect(html).toContain('Configurar o Claude');
    expect(html).toContain('packages/mcp/dist/index.js');
    expect(html).toContain('Importar pacote');
    expect(html).toContain('Carregar perguntas de exemplo');
    expect(html).toContain('o agente não vê o seu progresso');
    expect(html).toContain('Full experience on your own computer');
  });

  it('does not send the developer to make an account', () => {
    expect(html).not.toMatch(/precisa de uma conta|criar conta|modo avançado/i);
  });
});
