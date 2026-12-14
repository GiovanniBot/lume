// @vitest-environment jsdom
import type { Concept, JournalEntry } from '@lume/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataStore } from '../../data/DataStore';
import { StoreContext } from '../../data/storeContext';
import { Journal } from './Journal';

const concept = { id: 'js-closures', track: 'js', title: 'Closures' } as Concept;
const entry = (id: string, text: string, extra: Partial<JournalEntry> = {}): JournalEntry => ({
  id,
  userId: 'local',
  conceptId: 'js-closures',
  kind: 'insight',
  text,
  learnerWords: false,
  createdAt: new Date().toISOString(),
  ...extra,
});

let entries: JournalEntry[];
const deleteJournalEntry = vi.fn(async (id: string) => {
  entries = entries.filter((item) => item.id !== id);
});
const store = {
  listJournal: async () => entries,
  listConcepts: async () => [concept],
  deleteJournalEntry,
} as unknown as DataStore;

async function show() {
  render(
    <StoreContext.Provider value={{ store, session: { status: 'signedOut' } }}>
      <MemoryRouter initialEntries={['/diario']}>
        <Journal />
      </MemoryRouter>
    </StoreContext.Provider>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Diário de estudo' });
}

beforeEach(() => {
  deleteJournalEntry.mockClear();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Journal (/diario)', () => {
  it('lists the entries by day with their kind, concept and text (in quotes when they are the learner’s words)', async () => {
    entries = [entry('a', 'Closure guarda as variáveis de fora.'), entry('b', 'é uma mochila', { kind: 'analogy', learnerWords: true, conceptId: null })];
    await show();
    expect(screen.getByRole('heading', { level: 2, name: 'Hoje' })).toBeTruthy();
    expect(screen.getByText('Entendeu')).toBeTruthy();
    expect(screen.getByText('Closures')).toBeTruthy();
    expect(screen.getByText('Closure guarda as variáveis de fora.')).toBeTruthy();
    expect(screen.getByText(', nas suas palavras')).toBeTruthy();
    expect(screen.getByText('“é uma mochila”')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Apagar do diário' })).toHaveLength(2);
  });

  it('says the diary is empty when there is nothing in it', async () => {
    entries = [];
    await show();
    expect(screen.getByText('Seu diário ainda está vazio.')).toBeTruthy();
    expect(screen.getByText('Ao fim de uma conversa com o tutor, você escolhe o que guardar aqui.')).toBeTruthy();
  });

  it('asks before deleting, and the entry leaves the list once deleted', async () => {
    entries = [entry('a', 'Fica no diário.'), entry('b', 'Sai do diário.')];
    await show();
    const card = screen.getByText('Sai do diário.').closest('article')!;
    fireEvent.click(card.querySelector('button[aria-label="Apagar do diário"]')!);
    expect(screen.getByText('Apagar esta anotação do diário? O seu agente deixa de vê-la.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText(/O seu agente deixa de vê-la/)).toBeNull();
    expect(deleteJournalEntry).not.toHaveBeenCalled();

    fireEvent.click(card.querySelector('button[aria-label="Apagar do diário"]')!);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
    });
    expect(deleteJournalEntry).toHaveBeenCalledWith('b');
    expect(screen.queryByText('Sai do diário.')).toBeNull();
    expect(screen.getByText('Fica no diário.')).toBeTruthy();
  });
});
