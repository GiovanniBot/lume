import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIMITS, questionInputSchema, questionPackSchema } from '@lume/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileBackend, sidecarPath } from '../src/fileBackend';
import { validQuestion } from './fakeBackend';

let dir: string;
let packPath: string;
let counter = 0;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'lume-mcp-'));
  packPath = join(dir, 'nested', 'perguntas.lume-pack.json');
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const backend = () => new FileBackend(packPath, { newId: () => `q${++counter}`, now: () => new Date('2026-12-05T12:00:00Z') });
const question = (overrides: Partial<typeof validQuestion> = {}) => questionInputSchema.parse({ ...validQuestion, ...overrides });
const readPack = async () => JSON.parse(await readFile(packPath, 'utf8'));

describe('FileBackend', () => {
  it('starts empty and lists the whole catalog', async () => {
    const concepts = await backend().listConcepts();
    expect(concepts.length).toBeGreaterThan(70);
    expect(concepts.every((concept) => concept.box === null && concept.activeQuestions === 0)).toBe(true);
  });

  it('writes a pack the app can import, keeping ids for the agent', async () => {
    const store = backend();
    const ids = await store.createQuestions([question(), question({ prompt: 'Outra pergunta?' })]);
    expect(ids).toHaveLength(2);

    const file = await readPack();
    // The app's import schema accepts it (it ignores id/createdAt).
    expect(questionPackSchema.safeParse(file).success).toBe(true);
    expect(file.questions[0]).toMatchObject({ id: ids[0], conceptId: 'js-closures', createdAt: '2026-12-05T12:00:00.000Z' });

    const listed = await store.listQuestions('js-closures');
    expect(listed.map((q) => q.id)).toEqual(ids);
    expect((await store.listConcepts()).find((c) => c.id === 'js-closures')?.activeQuestions).toBe(2);
  });

  it('is all or nothing and rejects unknown concepts and duplicates', async () => {
    const store = backend();
    await expect(store.createQuestions([question(), question({ conceptId: 'nao-existe' })])).rejects.toThrow(
      /Pergunta 2 recusada: conceito desconhecido: nao-existe.*Nada desta chamada foi salvo/,
    );
    await store.createQuestions([question()]);
    await expect(store.createQuestions([question({ code: 'outro' })])).rejects.toThrow(/já existe uma pergunta igual/);
    expect((await readPack()).questions).toHaveLength(1);
  });

  it('enforces the per-concept limit from core', async () => {
    const store = backend();
    const many = Array.from({ length: LIMITS.activeQuestionsPerConcept }, (_, i) => question({ prompt: `Pergunta ${i}?` }));
    await store.createQuestions(many);
    await expect(store.createQuestions([question({ prompt: 'Uma a mais?' })])).rejects.toThrow(
      `no máximo ${LIMITS.activeQuestionsPerConcept} perguntas ativas por conceito (js-closures)`,
    );
  });

  it('retires a question by removing it from the pack', async () => {
    const store = backend();
    const [id] = await store.createQuestions([question()]);
    await store.retireQuestion(id!);
    expect((await readPack()).questions).toEqual([]);
    await expect(store.retireQuestion(id!)).rejects.toThrow(/não encontrada/);
  });

  it('adds personal concepts with their slug as id, checking prerequisites and the catalog', async () => {
    const store = backend();
    const concept = { slug: 'event-delegation', area: 'web' as const, title: 'Delegação de eventos', summary: 'Um ouvinte no pai.', prerequisites: ['js-closures'] };
    expect(await store.addConcept(concept)).toBe('event-delegation');
    await expect(store.addConcept(concept)).rejects.toThrow(/já existe/);
    await expect(store.addConcept({ ...concept, slug: 'js-closures' })).rejects.toThrow(/já existe no catálogo/);
    await expect(store.addConcept({ ...concept, slug: 'outro', prerequisites: ['nada'] })).rejects.toThrow(/Pré-requisito desconhecido: nada/);

    await store.createQuestions([question({ conceptId: 'event-delegation' })]);
    const listed = (await store.listConcepts()).find((c) => c.id === 'event-delegation');
    expect(listed).toMatchObject({ personal: true, area: 'web', activeQuestions: 1 });
    expect(questionPackSchema.safeParse(await readPack()).success).toBe(true);
  });

  it('keeps journal and profile in a sidecar file and shows them in the context', async () => {
    const store = backend();
    await store.updateProfile({ learningProfile: 'Aprende com futebol.' });
    await store.updateProfile({ interests: ['futebol'] });
    await store.addJournal({ conceptId: null, kind: 'insight', text: 'Entendeu closures.', learnerWords: true });

    expect(sidecarPath(packPath)).toMatch(/perguntas\.lume-agente\.json$/);
    const context = await store.getContext();
    expect(context.profile).toMatchObject({ learningProfile: 'Aprende com futebol.', interests: ['futebol'] });
    expect(context.journal).toEqual([expect.objectContaining({ kind: 'insight', text: 'Entendeu closures.', learnerWords: true })]);
    expect(context.recentMistakes).toEqual([]);
  });

  it('limits journal entries per day', async () => {
    const store = backend();
    for (let i = 0; i < LIMITS.journalEntriesPerDay; i++) {
      await store.addJournal({ conceptId: null, kind: 'session', text: `Sessão ${i}`, learnerWords: false });
    }
    await expect(store.addJournal({ conceptId: null, kind: 'session', text: 'Mais uma', learnerWords: false })).rejects.toThrow(
      /no máximo 40 anotações/,
    );
  });

  it('explains a broken pack file instead of overwriting it', async () => {
    const store = backend();
    await store.createQuestions([question()]);
    await writeFile(packPath, '{ nope', 'utf8');
    await expect(store.listQuestions('js-closures')).rejects.toThrow(/não é um JSON válido/);
    await writeFile(packPath, JSON.stringify({ format: 'outro' }), 'utf8');
    await expect(store.createQuestions([question()])).rejects.toThrow(/não é um pacote do Lume válido/);
  });
});
