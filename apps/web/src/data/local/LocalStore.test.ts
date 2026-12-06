import { LIMITS, PERSONAL_CHAPTER, type Profile, type QuestionPack } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { beforeEach, describe, expect, it } from 'vitest';
import { openLumeDB } from './database';
import { LocalStore } from './LocalStore';

const question = (prompt: string, conceptId = 'js-closures') => ({
  conceptId,
  prompt,
  code: null,
  correctAnswer: 'certa',
  wrongAnswers: ['e1', 'e2', 'e3', 'e4'],
  explanation: 'Porque sim.',
});

const pack = (questions: QuestionPack['questions'], concepts: QuestionPack['concepts'] = []): QuestionPack => ({
  format: 'lume-pack',
  version: 1,
  concepts,
  questions,
});

let dbCounter = 0;
let now: Date;
let store: LocalStore;

beforeEach(() => {
  // A fresh database per test (fake-indexeddb keeps them in memory).
  dbCounter++;
  now = new Date('2026-05-10T15:00:00Z');
  store = new LocalStore(`lume-test-${dbCounter}`, () => now);
});

describe('session', () => {
  it('starts signed out, signs in locally and out again', async () => {
    const seen: (string | null)[] = [];
    store.onUserChange((user) => seen.push(user?.id ?? null));

    expect(await store.getUser()).toBeNull();
    await store.startLocalSession();
    expect(await store.getUser()).toEqual({ id: 'local', email: null });
    await store.signOut();
    expect(await store.getUser()).toBeNull();
    expect(seen).toEqual(['local', null]);
  });

  it('survives a reload (a new store on the same database)', async () => {
    await store.startLocalSession();
    const reopened = new LocalStore(`lume-test-${dbCounter}`);
    expect(await reopened.getUser()).not.toBeNull();
  });
});

describe('profile', () => {
  it('has sensible defaults', async () => {
    const profile = await store.getProfile();
    expect(profile).toMatchObject({ displayName: '', dailyGoal: 10, reminderTime: null, interests: [] });
    expect(profile.timezone).toBeTruthy();
  });

  it('saves updates that persist across reloads', async () => {
    await store.updateProfile({ displayName: 'Ana', dailyGoal: 15, reminderTime: '07:30' });
    const reopened = new LocalStore(`lume-test-${dbCounter}`);
    expect(await reopened.getProfile()).toMatchObject({ displayName: 'Ana', dailyGoal: 15, reminderTime: '07:30' });
  });

  it('rejects invalid values with a readable message', async () => {
    await expect(store.updateProfile({ dailyGoal: 50 })).rejects.toThrow(/20/);
  });

  it('starts without study tracks (never asked)', async () => {
    expect((await store.getProfile()).studyTracks).toBeNull();
  });

  it('reads a profile saved before study tracks existed as never asked', async () => {
    const db = await openLumeDB(`lume-test-${dbCounter}`);
    const legacy: Partial<Profile> = await store.getProfile();
    delete legacy.studyTracks;
    await db.put('profile', legacy as Profile);
    db.close();
    expect((await store.getProfile()).studyTracks).toBeNull();
  });

  it('saves study tracks (in map order) and an empty choice', async () => {
    await store.updateProfile({ studyTracks: ['react', 'css'] });
    expect((await new LocalStore(`lume-test-${dbCounter}`).getProfile()).studyTracks).toEqual(['css', 'react']);
    await store.updateProfile({ studyTracks: [] });
    expect((await store.getProfile()).studyTracks).toEqual([]);
    expect((await store.exportMyData()).profile.studyTracks).toEqual([]);
  });
});

describe('concepts', () => {
  it('lists the global catalog', async () => {
    const concepts = await store.listConcepts();
    expect(concepts.length).toBeGreaterThan(60);
    expect(concepts.every((concept) => concept.ownerId === null)).toBe(true);
  });
});

describe('question packs', () => {
  it('imports questions and personal concepts, then exports them back', async () => {
    const result = await store.importPack(
      pack(
        [question('Q1'), question('Q2', 'closures-na-cozinha')],
        [{ slug: 'closures-na-cozinha', track: 'js', title: 'Closures na cozinha', summary: 'A receita lembra.', prerequisites: ['js-closures'] }],
      ),
    );
    expect(result).toEqual({ added: 2, skipped: 0 });

    const questions = await store.listQuestions();
    expect(questions).toHaveLength(2);
    expect(questions.every((q) => q.source === 'import' && q.userId === 'local')).toBe(true);
    const personal = (await store.listConcepts()).filter((c) => c.ownerId !== null);
    const lastJs = Math.max(...CONCEPT_CATALOG.filter((c) => c.track === 'js').map((c) => c.position));
    expect(personal).toEqual([
      expect.objectContaining({ title: 'Closures na cozinha', track: 'js', chapter: PERSONAL_CHAPTER, depth: null, position: lastJs + 1 }),
    ]);
    expect(personal[0]!.id).toMatch(/^closures-na-cozinha\.[0-9a-f]{6}$/);

    const exported = await store.exportPack();
    expect(exported.concepts).toEqual([
      { slug: 'closures-na-cozinha', track: 'js', title: 'Closures na cozinha', summary: 'A receita lembra.', prerequisites: ['js-closures'] },
    ]);
    expect(exported.questions.map((q) => q.conceptId).sort()).toEqual(['closures-na-cozinha', 'js-closures']);
  });

  it('places a legacy concept with an area in the personal chapter of that track', async () => {
    await store.importPack({
      format: 'lume-pack',
      version: 1,
      concepts: [{ slug: 'meu-flex', area: 'web', title: 'Meu flex', summary: 'Resumo.', prerequisites: [] }],
      questions: [question('Q1', 'meu-flex')],
    });
    const [personal] = (await store.listConcepts()).filter((c) => c.ownerId !== null);
    const lastWeb = Math.max(...CONCEPT_CATALOG.filter((c) => c.track === 'web').map((c) => c.position));
    expect(personal).toMatchObject({ track: 'web', chapter: PERSONAL_CHAPTER, depth: null, position: lastWeb + 1 });
    expect((await store.exportPack()).concepts[0]).toMatchObject({ slug: 'meu-flex', track: 'web' });
  });

  it('reads personal concepts saved before tracks existed', async () => {
    const db = await openLumeDB(`lume-test-${dbCounter}`);
    await db.put('concepts', { id: 'velho.abcdef', ownerId: 'local', area: 'git', title: 'Velho', summary: 's', position: 99, prerequisites: [] } as never);
    db.close();
    const [personal] = (await store.listConcepts()).filter((c) => c.ownerId !== null);
    expect(personal).toMatchObject({ id: 'velho.abcdef', track: 'git', chapter: PERSONAL_CHAPTER, depth: null });
    expect(personal).not.toHaveProperty('area');
  });

  it('skips questions already present, so importing twice is harmless', async () => {
    await store.importPack(pack([question('Q1')]));
    expect(await store.importPack(pack([question(' q1 '), question('Q2')]))).toEqual({ added: 1, skipped: 1 });
  });

  it('rejects files that are not valid packs, explaining where', async () => {
    await expect(store.importPack(null)).rejects.toThrow(/não é um pacote do Lume válido/);
    await expect(store.importPack(pack([{ ...question('Q1'), wrongAnswers: ['a'] }]))).rejects.toThrow(/questions\[1\]\.wrongAnswers/);
    await expect(store.importPack(pack([question('Q1', 'nao-existe')]))).rejects.toThrow(/conceito que não existe/);
  });

  it(`refuses to pass ${LIMITS.activeQuestionsPerConcept} questions per concept, importing nothing`, async () => {
    const questions = Array.from({ length: LIMITS.activeQuestionsPerConcept + 1 }, (_, i) => question(`Q${i}`));
    await expect(store.importPack(pack(questions))).rejects.toThrow(/20 perguntas/);
    expect(await store.listQuestions()).toEqual([]);
  });
});

describe('recordReview', () => {
  beforeEach(async () => {
    await store.updateProfile({ timezone: 'America/Sao_Paulo' });
    await store.importPack(pack([question('Q1'), question('Q2')]));
  });

  const firstQuestionId = async () => (await store.listQuestions())[0]!.id;
  const review = (questionId: string, correct: boolean, isRepeat = false) =>
    store.recordReview({ questionId, correct, chosenAnswer: correct ? 'certa' : 'e1', durationMs: 4200, isRepeat });

  it('moves the concept up a box on a right answer and counts the study day', async () => {
    const id = await firstQuestionId();
    await review(id, true);
    expect(await store.listMastery()).toEqual([
      expect.objectContaining({ conceptId: 'js-closures', box: 1, dueOn: '2026-05-11', correctCount: 1, lastQuestionId: id }),
    ]);
    expect(await store.listStudyDays()).toEqual([{ userId: 'local', day: '2026-05-10', reviews: 1 }]);
  });

  it('does not move the box on the end-of-session repeat, but still counts it as study', async () => {
    const id = await firstQuestionId();
    await review(id, false);
    await review(id, true, true);
    const [mastery] = await store.listMastery();
    expect(mastery).toMatchObject({ box: 1, dueOn: '2026-05-11', correctCount: 0, wrongCount: 1 });
    expect((await store.listStudyDays())[0]?.reviews).toBe(2);
  });

  it('uses the learner timezone for "today"', async () => {
    now = new Date('2026-05-11T01:00:00Z'); // still May 10 in São Paulo
    await review(await firstQuestionId(), true);
    expect((await store.listStudyDays())[0]?.day).toBe('2026-05-10');
  });

  it(`keeps only the latest ${LIMITS.answersKept} answers`, async () => {
    const id = await firstQuestionId();
    for (let i = 0; i < LIMITS.answersKept + 2; i++) {
      now = new Date(Date.parse('2026-05-10T15:00:00Z') + i * 1000);
      await review(id, true, true);
    }
    const data = await store.exportMyData();
    expect(data.answers).toHaveLength(LIMITS.answersKept);
    expect(data.answers.map((a) => a.answeredAt).sort()[0]).toBe('2026-05-10T15:00:02.000Z');
  }, 20_000);
});

describe('my data', () => {
  it('exports everything and deletes it all, keeping the session', async () => {
    await store.startLocalSession();
    await store.updateProfile({ displayName: 'Ana' });
    await store.importPack(pack([question('Q1')]));
    await store.recordReview({ questionId: (await store.listQuestions())[0]!.id, correct: true, chosenAnswer: 'certa', durationMs: 1, isRepeat: false });

    const data = await store.exportMyData();
    expect(data).toMatchObject({ format: 'lume-export', version: 1, profile: { displayName: 'Ana' } });
    expect([data.questions.length, data.mastery.length, data.answers.length, data.studyDays.length]).toEqual([1, 1, 1, 1]);

    await store.deleteMyData();
    const after = await store.exportMyData();
    expect([after.questions, after.mastery, after.answers, after.studyDays]).toEqual([[], [], [], []]);
    expect(after.profile.displayName).toBe('');
    expect(await store.getUser()).not.toBeNull();
  });
});
