import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIMITS, PERSONAL_CHAPTER, TRACKS, exerciseInputSchema, lessonInputSchema, questionInputSchema, questionPackSchema, type LessonInput } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileBackend, sidecarPath } from '../src/fileBackend';
import { validExercise, validLesson, validQuestion } from './fakeBackend';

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
const exercise = (overrides: Partial<typeof validExercise> = {}) => exerciseInputSchema.parse({ ...validExercise, ...overrides });
const lesson = (overrides: Partial<LessonInput> = {}) => lessonInputSchema.parse({ ...validLesson, ...overrides });
const readPack = async () => JSON.parse(await readFile(packPath, 'utf8'));

describe('FileBackend', () => {
  it('starts empty and lists the whole catalog', async () => {
    const concepts = await backend().listConcepts();
    expect(concepts.map((concept) => concept.id)).toEqual(CONCEPT_CATALOG.map((concept) => concept.id));
    expect(concepts.every((concept) => concept.box === null && concept.activeQuestions === 0)).toBe(true);
    expect(concepts.find((concept) => concept.id === 'js-closures')).toMatchObject({ track: 'js', depth: expect.any(String) });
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
    const concept = { slug: 'event-delegation', track: 'browser' as const, title: 'Delegação de eventos', summary: 'Um ouvinte no pai.', prerequisites: ['js-closures'] };
    expect(await store.addConcept(concept)).toBe('event-delegation');
    await expect(store.addConcept(concept)).rejects.toThrow(/já existe/);
    await expect(store.addConcept({ ...concept, slug: 'js-closures' })).rejects.toThrow(/já existe no catálogo/);
    await expect(store.addConcept({ ...concept, slug: 'outro', prerequisites: ['nada'] })).rejects.toThrow(/Pré-requisito desconhecido: nada/);

    await store.createQuestions([question({ conceptId: 'event-delegation' })]);
    const listed = (await store.listConcepts()).find((c) => c.id === 'event-delegation');
    expect(listed).toMatchObject({ personal: true, track: 'browser', chapter: PERSONAL_CHAPTER, depth: null, activeQuestions: 1 });
    const file = await readPack();
    expect(file.concepts[0]).toMatchObject({ slug: 'event-delegation', track: 'browser' });
    expect(file.concepts[0]).not.toHaveProperty('area');
    expect(questionPackSchema.safeParse(file).success).toBe(true);
  });

  it('puts personal concepts after the catalog of their track, tracks in map order', async () => {
    const store = backend();
    await store.addConcept({ slug: 'minha-ideia', track: 'js', title: 'Minha ideia', summary: 'Algo meu.', prerequisites: [] });
    const concepts = await store.listConcepts();
    const index = concepts.findIndex((concept) => concept.id === 'minha-ideia');
    expect(concepts[index - 1]?.track).toBe('js');
    expect(concepts[index - 1]?.personal).toBe(false);
    expect(concepts[index + 1]?.track).toBe(TRACKS[TRACKS.indexOf('js') + 1]);
  });

  it('reads packs written before tracks existed (area instead of track)', async () => {
    await backend().createQuestions([question()]);
    const file = await readPack();
    file.concepts = [{ slug: 'antigo', area: 'git', title: 'Antigo', summary: 'De antes das trilhas.', prerequisites: [] }];
    await writeFile(packPath, JSON.stringify(file), 'utf8');
    const listed = (await backend().listConcepts()).find((concept) => concept.id === 'antigo');
    expect(listed).toMatchObject({ track: 'git', chapter: PERSONAL_CHAPTER, personal: true });
  });

  it('keeps journal and profile in a sidecar file and shows them in the context', async () => {
    const store = backend();
    await store.updateProfile({ learningProfile: 'Aprende com futebol.' });
    await store.updateProfile({ interests: ['futebol'] });
    expect((await store.getContext()).profile.studyTracks).toBeNull();
    await store.updateProfile({ studyTracks: ['js', 'react'] });
    await store.addJournal({ conceptId: null, kind: 'insight', text: 'Entendeu closures.', learnerWords: true });

    expect(sidecarPath(packPath)).toMatch(/perguntas\.lume-agente\.json$/);
    const context = await store.getContext();
    expect(context.profile).toMatchObject({ learningProfile: 'Aprende com futebol.', interests: ['futebol'], studyTracks: ['js', 'react'] });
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

  it('writes exercises into the pack the app imports, and lists and retires them', async () => {
    const store = backend();
    const ids = await store.createExercises([exercise(), exercise({ title: 'Outro contador' })]);
    expect(ids).toHaveLength(2);

    const file = await readPack();
    expect(questionPackSchema.safeParse(file).success).toBe(true);
    expect(file.exercises[0]).toMatchObject({ id: ids[0], conceptId: 'js-closures', createdAt: '2026-12-05T12:00:00.000Z' });

    const listed = await store.listExercises('js-closures');
    expect(listed.map((item) => item.id)).toEqual(ids);
    expect(listed[0]).toMatchObject({ attempts: 0, passedAt: null, code: null });
    expect(await store.listExercises('js-loops')).toEqual([]);
    expect((await store.getContext()).exercises).toEqual([expect.objectContaining({ conceptId: 'js-closures', total: 2 })]);

    await store.retireExercise(ids[0]!);
    expect((await store.listExercises()).map((item) => item.id)).toEqual([ids[1]]);
    await expect(store.retireExercise('nada')).rejects.toThrow(/Exercício não encontrado/);
  });

  it('checks exercises like the database: known concept, no repeats, per-concept limit, all or nothing', async () => {
    const store = backend();
    await expect(store.createExercises([exercise(), exercise({ conceptId: 'nao-existe' })])).rejects.toThrow(
      /Exercício 2 recusado: conceito desconhecido: nao-existe.*Nada desta chamada foi salvo/,
    );
    await expect(store.createExercises([exercise(), exercise()])).rejects.toThrow(/já existe um exercício com esse título/);
    expect(await store.listExercises()).toEqual([]);
    const many = Array.from({ length: LIMITS.activeExercisesPerConcept + 1 }, (_, i) => exercise({ title: `Exercício ${i}` }));
    await expect(store.createExercises(many)).rejects.toThrow(/no máximo 10 exercícios ativos por conceito/);
  });

  it('writes lessons into the pack the app imports, one per concept, and lists and retires them', async () => {
    const store = backend();
    const first = await store.createLesson(lesson());
    await store.createExercises([exercise({ conceptId: 'js-functions' })]);
    const other = await store.createLesson(lesson({ conceptId: 'js-functions' }));
    const rewritten = await store.createLesson(lesson({ title: 'Closures de outro jeito', reason: 'reinforcement' }));

    const file = await readPack();
    expect(questionPackSchema.safeParse(file).success).toBe(true);
    expect(file.lessons.map((item: { id: string }) => item.id)).toEqual([other, rewritten]);
    expect(file.lessons[1]).toMatchObject({ conceptId: 'js-closures', reason: 'reinforcement', createdAt: '2026-12-05T12:00:00.000Z' });

    const one = await store.listLessons('js-closures');
    expect(one).toEqual([expect.objectContaining({ id: rewritten, body: validLesson.body, reason: 'reinforcement', readAt: null })]);
    expect((await store.listLessons()).every((item) => item.body === null)).toBe(true);

    const context = await store.getContext();
    // The fixed clock makes every item as old: ties go by concept id.
    expect(context.path!.map((step) => [step.conceptId, step.hasLesson, step.exercises])).toEqual([
      ['js-closures', true, 0],
      ['js-functions', true, 1],
    ]);
    expect(context.reinforcement).toEqual([]);

    await store.retireLesson(rewritten);
    expect((await store.listLessons()).map((item) => item.id)).toEqual([other]);
    await expect(store.retireLesson(first)).rejects.toThrow(/Lição não encontrada/);
    await expect(store.createLesson(lesson({ conceptId: 'nao-existe' }))).rejects.toThrow(/conceito desconhecido: nao-existe/);
  });
});
