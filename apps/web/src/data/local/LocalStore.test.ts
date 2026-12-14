import { LIMITS, PERSONAL_CHAPTER, TEXT_LIMITS, type Profile, type QuestionPack } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { DB_VERSION, openLumeDB } from './database';
import { LocalStore } from './LocalStore';

const question = (prompt: string, conceptId = 'js-closures') => ({
  conceptId,
  prompt,
  code: null,
  correctAnswer: 'certa',
  wrongAnswers: ['e1', 'e2', 'e3', 'e4'],
  explanation: 'Porque sim.',
});

const pack = (
  questions: QuestionPack['questions'],
  concepts: QuestionPack['concepts'] = [],
  exercises: QuestionPack['exercises'] = [],
  lessons: QuestionPack['lessons'] = [],
): QuestionPack => ({
  format: 'lume-pack',
  version: 1,
  concepts,
  questions,
  exercises,
  lessons,
});

const lessonBody = 'Uma função recebe valores e devolve um resultado. '.repeat(5).trim();
const lesson = (title: string, conceptId = 'js-functions', body = lessonBody): QuestionPack['lessons'][number] => ({
  conceptId,
  title,
  body,
  reason: 'path',
});

const exercise = (title: string, conceptId = 'js-functions'): QuestionPack['exercises'][number] => ({
  conceptId,
  language: 'javascript',
  title,
  prompt: 'Escreva `soma(a, b)`.',
  starterCode: 'function soma(a, b) {}',
  tests: [
    { name: 'soma positivos', code: 'expect(soma(2, 3)).toBe(5);' },
    { name: 'soma negativos', code: 'expect(soma(-2, -3)).toBe(-5);' },
  ],
  hints: ['Use +.'],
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
    expect(result).toEqual({ added: 2, skipped: 0, exercises: 0, lessons: 0 });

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
    expect(await store.importPack(pack([question(' q1 '), question('Q2')]))).toEqual({ added: 1, skipped: 1, exercises: 0, lessons: 0 });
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
  const review = (questionId: string, correct: boolean) =>
    store.recordReview({ questionId, correct, chosenAnswer: correct ? 'certa' : 'e1', durationMs: 4200 });

  it('moves the concept up a box on a right answer and counts the study day', async () => {
    const id = await firstQuestionId();
    await review(id, true);
    expect(await store.listMastery()).toEqual([
      expect.objectContaining({ conceptId: 'js-closures', box: 1, dueOn: '2026-05-11', correctCount: 1, lastQuestionId: id }),
    ]);
    expect(await store.listStudyDays()).toEqual([{ userId: 'local', day: '2026-05-10', reviews: 1 }]);
  });

  it('sends the concept back to box 1 on a wrong answer and keeps that question as the last one', async () => {
    const id = await firstQuestionId();
    await review(id, true);
    await review(id, false);
    const [mastery] = await store.listMastery();
    expect(mastery).toMatchObject({ box: 1, dueOn: '2026-05-11', correctCount: 1, wrongCount: 1, lastQuestionId: id });
    expect((await store.listStudyDays())[0]?.reviews).toBe(2);
  });

  it('saves "Não sei" flagged and schedules it exactly like a wrong answer', async () => {
    const id = await firstQuestionId();
    await review(id, true);
    await store.recordReview({ questionId: id, correct: false, chosenAnswer: '', dontKnow: true, durationMs: 900 });
    const [mastery] = await store.listMastery();
    expect(mastery).toMatchObject({ box: 1, dueOn: '2026-05-11', correctCount: 1, wrongCount: 1, lastQuestionId: id });
    const { answers } = await store.exportMyData();
    const saved = answers.map(({ correct, chosenAnswer, dontKnow }) => ({ correct, chosenAnswer, dontKnow }));
    expect(saved).toHaveLength(2);
    expect(saved).toContainEqual({ correct: true, chosenAnswer: 'certa', dontKnow: undefined });
    expect(saved).toContainEqual({ correct: false, chosenAnswer: '', dontKnow: true });
  });

  it('does not move the box on an extra question of a concept already answered in the session', async () => {
    const [first, second] = (await store.listQuestions()).map((question) => question.id);
    await review(first!, true);
    await store.recordReview({ questionId: second!, correct: true, chosenAnswer: 'certa', durationMs: 1, extra: true });
    // It becomes the last question, so the next session asks the other one.
    expect(await store.listMastery()).toEqual([expect.objectContaining({ box: 1, correctCount: 1, lastQuestionId: second })]);
    expect((await store.listStudyDays())[0]?.reviews).toBe(2);
  });

  it('uses the learner timezone for "today"', async () => {
    now = new Date('2026-05-11T01:00:00Z'); // still May 10 in São Paulo
    await review(await firstQuestionId(), true);
    expect((await store.listStudyDays())[0]?.day).toBe('2026-05-10');
  });

  it('tells which questions were answered, once each', async () => {
    const [first, second] = (await store.listQuestions()).map((question) => question.id);
    expect(await store.answeredQuestionIds([first!, second!])).toEqual([]);
    await review(first!, false);
    await review(first!, true);
    expect(await store.answeredQuestionIds([first!, second!, 'unknown'])).toEqual([first]);
    expect(await store.answeredQuestionIds([])).toEqual([]);
  });

  it(`keeps only the latest ${LIMITS.answersKept} answers`, async () => {
    const id = await firstQuestionId();
    for (let i = 0; i < LIMITS.answersKept + 2; i++) {
      now = new Date(Date.parse('2026-05-10T15:00:00Z') + i * 1000);
      await review(id, true);
    }
    const data = await store.exportMyData();
    expect(data.answers).toHaveLength(LIMITS.answersKept);
    expect(data.answers.map((a) => a.answeredAt).sort()[0]).toBe('2026-05-10T15:00:02.000Z');
  }, 20_000);
});

describe('study diary', () => {
  const note = (text: string, conceptId: string | null = 'js-closures') => ({ conceptId, kind: 'insight' as const, text, learnerWords: false });

  it('adds notes and lists them newest first, by concept and up to a limit', async () => {
    await store.addJournalEntries([note('primeira'), { ...note('analogia', 'js-functions'), kind: 'analogy', learnerWords: true }]);
    now = new Date('2026-05-10T16:00:00Z');
    await store.addJournalEntries([note('  segunda  '), note('sem conceito', null)]);

    const all = await store.listJournal();
    expect(all.map((entry) => entry.text).slice(0, 2).sort()).toEqual(['segunda', 'sem conceito']);
    expect(all.map((entry) => entry.text).slice(2).sort()).toEqual(['analogia', 'primeira']);
    expect((await store.listJournal({ conceptId: 'js-closures' })).map((entry) => entry.text)).toEqual(['segunda', 'primeira']);
    expect(await store.listJournal({ conceptId: 'js-closures', limit: 1 })).toEqual([
      { id: expect.any(String), userId: 'local', conceptId: 'js-closures', kind: 'insight', text: 'segunda', learnerWords: false, createdAt: '2026-05-10T16:00:00.000Z' },
    ]);
    expect(await store.listJournal({ conceptId: 'js-functions' })).toEqual([expect.objectContaining({ kind: 'analogy', learnerWords: true })]);
    expect((await store.exportMyData()).journal).toHaveLength(4);
  });

  it('deletes only the chosen entry', async () => {
    await store.addJournalEntries([note('fica'), note('sai')]);
    const gone = (await store.listJournal()).find((entry) => entry.text === 'sai');
    await store.deleteJournalEntry(gone!.id);
    expect((await store.listJournal()).map((entry) => entry.text)).toEqual(['fica']);
    await store.deleteJournalEntry('nao-existe');
    expect(await store.listJournal()).toHaveLength(1);
  });

  it('refuses invalid notes and unknown concepts, adding none', async () => {
    await expect(store.addJournalEntries([note('boa'), note('   ')])).rejects.toThrow('Precisa de pelo menos 1 caractere(s).');
    await expect(store.addJournalEntries([note('x'.repeat(TEXT_LIMITS.journalText + 1))])).rejects.toThrow(`Use no máximo ${TEXT_LIMITS.journalText} caracteres.`);
    await expect(store.addJournalEntries([note('boa'), note('outra', 'nao-existe')])).rejects.toThrow('Esse conceito não existe mais.');
    await store.addJournalEntries([]);
    expect(await store.listJournal()).toEqual([]);
  });

  it(`allows at most ${LIMITS.journalEntriesPerDay} notes a day, all or none`, async () => {
    await store.addJournalEntries(Array.from({ length: LIMITS.journalEntriesPerDay - 1 }, (_, index) => note(`n${index}`)));
    await expect(store.addJournalEntries([note('a'), note('b')])).rejects.toThrow(`${LIMITS.journalEntriesPerDay} anotações no diário hoje`);
    expect(await store.listJournal()).toHaveLength(LIMITS.journalEntriesPerDay - 1);
    await store.addJournalEntries([note('a')]);
    now = new Date('2026-05-11T15:00:00Z');
    await store.addJournalEntries([note('amanhã')]);
    expect(await store.listJournal()).toHaveLength(LIMITS.journalEntriesPerDay + 1);
  });

  it(`keeps only the newest ${LIMITS.journalEntriesKept} notes`, async () => {
    const perDay = LIMITS.journalEntriesPerDay;
    const days = Math.ceil((LIMITS.journalEntriesKept + 2) / perDay);
    for (let day = 0; day < days; day++) {
      now = new Date(Date.parse('2026-05-10T15:00:00Z') + day * 86_400_000);
      await store.addJournalEntries(Array.from({ length: perDay }, (_, index) => note(`d${day}-${index}`)));
    }
    const kept = await store.listJournal();
    expect(kept).toHaveLength(LIMITS.journalEntriesKept);
    expect(kept[0]!.createdAt > kept.at(-1)!.createdAt).toBe(true);
    expect(kept.some((entry) => entry.text.startsWith(`d${days - 1}-`))).toBe(true);
    // The oldest day lost exactly what went past the limit.
    expect(kept.filter((entry) => entry.text.startsWith('d0-'))).toHaveLength(LIMITS.journalEntriesKept - perDay * (days - 1));
  }, 20_000);
});

describe('my data', () => {
  it('exports everything and deletes it all, keeping the session', async () => {
    await store.startLocalSession();
    await store.updateProfile({ displayName: 'Ana' });
    await store.importPack(pack([question('Q1')], [], [exercise('Soma')], [lesson('Funções')]));
    await store.saveExerciseCode((await store.listExercises())[0]!.id, 'function soma() {}');
    await store.recordReview({ questionId: (await store.listQuestions())[0]!.id, correct: true, chosenAnswer: 'certa', durationMs: 1 });

    const data = await store.exportMyData();
    expect(data).toMatchObject({ format: 'lume-export', version: 1, profile: { displayName: 'Ana' } });
    expect([data.questions.length, data.mastery.length, data.answers.length, data.studyDays.length]).toEqual([1, 1, 1, 1]);
    expect(data.exercises).toEqual([expect.objectContaining({ title: 'Soma', code: 'function soma() {}' })]);
    expect(data.lessons).toEqual([expect.objectContaining({ title: 'Funções', readAt: null })]);

    await store.deleteMyData();
    const after = await store.exportMyData();
    expect([after.questions, after.mastery, after.answers, after.studyDays, after.exercises, after.lessons]).toEqual([[], [], [], [], [], []]);
    expect(after.profile.displayName).toBe('');
    expect(await store.getUser()).not.toBeNull();
  });
});

describe('coding exercises', () => {
  it('imports exercises from a pack (once), with no progress, and exports only what the agent wrote', async () => {
    const result = await store.importPack(pack([], [], [exercise('Soma'), exercise('Dobro')]));
    expect(result).toEqual({ added: 0, skipped: 0, exercises: 2, lessons: 0 });
    expect((await store.importPack(pack([], [], [exercise('Soma')]))).exercises).toBe(0);

    const exercises = await store.listExercises();
    expect(exercises.map((e) => e.title).sort()).toEqual(['Dobro', 'Soma']);
    expect(exercises[0]).toMatchObject({ userId: 'local', code: null, attempts: 0, passedAt: null, lastPassed: null, retiredAt: null });

    const exported = await store.exportPack();
    expect(exported.exercises).toHaveLength(2);
    expect(Object.keys(exported.exercises[0]!).sort()).toEqual(['conceptId', 'hints', 'language', 'prompt', 'starterCode', 'tests', 'title']);
  });

  it('refuses an exercise of an unknown concept or past the per-concept limit, importing nothing', async () => {
    await expect(store.importPack(pack([], [], [exercise('X', 'nao-existe')]))).rejects.toThrow(/O exercício 1 fala de um conceito que não existe/);
    const many = Array.from({ length: LIMITS.activeExercisesPerConcept + 1 }, (_, i) => exercise(`E${i}`));
    await expect(store.importPack(pack([], [], many))).rejects.toThrow(/passaria de 10 exercícios/);
    expect(await store.listExercises()).toEqual([]);
  });

  it('autosaves code and records runs; the first full pass stays', async () => {
    await store.importPack(pack([], [], [exercise('Soma')]));
    const { id } = (await store.listExercises())[0]!;
    await store.saveExerciseCode(id, 'function soma(a, b) { return a - b; }');
    expect((await store.getExercise(id))?.code).toBe('function soma(a, b) { return a - b; }');

    const failed = await store.recordExerciseRun({ exerciseId: id, code: 'function soma(a, b) { return a - b; }', passed: 0, total: 2 });
    expect(failed).toMatchObject({ attempts: 1, lastPassed: 0, lastTotal: 2, passedAt: null, lastRunAt: now.toISOString() });

    const passed = await store.recordExerciseRun({ exerciseId: id, code: 'function soma(a, b) { return a + b; }', passed: 2, total: 2 });
    expect(passed).toMatchObject({ attempts: 2, lastPassed: 2, passedAt: now.toISOString(), code: 'function soma(a, b) { return a + b; }' });

    const firstPass = passed.passedAt;
    now = new Date('2026-05-11T15:00:00Z');
    const again = await store.recordExerciseRun({ exerciseId: id, code: 'x', passed: 1, total: 2 });
    expect(again).toMatchObject({ attempts: 3, passedAt: firstPass, lastPassed: 1 });
  });

  it('refuses an invalid run, an unknown exercise and code that is too long', async () => {
    await store.importPack(pack([], [], [exercise('Soma')]));
    const { id } = (await store.listExercises())[0]!;
    await expect(store.recordExerciseRun({ exerciseId: id, code: 'x', passed: 3, total: 2 })).rejects.toThrow(/Mais testes passaram/);
    await expect(store.recordExerciseRun({ exerciseId: 'nada', code: 'x', passed: 0, total: 1 })).rejects.toThrow(/não existe mais/);
    await expect(store.saveExerciseCode(id, 'x'.repeat(TEXT_LIMITS.exerciseCode + 1))).rejects.toThrow(/passou de 20000 caracteres/);
    expect(await store.getExercise('nada')).toBeNull();
  });

  it('opens a database from before exercises existed, keeping its data', async () => {
    const name = `lume-v1-${dbCounter}`;
    const v1 = await openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore('meta');
        db.createObjectStore('profile', { keyPath: 'userId' });
        db.createObjectStore('concepts', { keyPath: 'id' });
        db.createObjectStore('questions', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
        db.createObjectStore('mastery', { keyPath: 'conceptId' });
        db.createObjectStore('answers', { keyPath: 'id' }).createIndex('byTime', 'answeredAt');
        db.createObjectStore('journal', { keyPath: 'id' }).createIndex('byTime', 'createdAt');
        db.createObjectStore('studyDays', { keyPath: 'day' });
      },
    });
    await v1.put('meta', { startedAt: '2026-05-01T00:00:00Z' }, 'session');
    await v1.put('questions', { ...question('Antiga'), id: 'q-old', userId: 'local', source: 'import', createdAt: '2026-05-01T00:00:00Z', retiredAt: null });
    v1.close();

    const upgraded = new LocalStore(name, () => now);
    expect(await upgraded.getUser()).not.toBeNull();
    expect((await upgraded.listQuestions()).map((q) => q.id)).toEqual(['q-old']);
    expect(await upgraded.listExercises()).toEqual([]);
    await upgraded.importPack(pack([], [], [exercise('Soma')]));
    expect(await upgraded.listExercises()).toHaveLength(1);
    expect((await openLumeDB(name)).version).toBe(DB_VERSION);
  });
});

describe('lessons', () => {
  it('imports lessons (once), unread, marks them read keeping the first reading, and exports what the agent wrote', async () => {
    const result = await store.importPack(pack([], [], [], [lesson('Funções'), lesson('Closures', 'js-closures')]));
    expect(result).toEqual({ added: 0, skipped: 0, exercises: 0, lessons: 2 });
    expect((await store.importPack(pack([], [], [], [lesson('Funções')]))).lessons).toBe(0);

    const lessons = await store.listLessons();
    expect(lessons.map((item) => item.title).sort()).toEqual(['Closures', 'Funções']);
    expect(lessons[0]).toMatchObject({ userId: 'local', reason: 'path', readAt: null, retiredAt: null, createdAt: now.toISOString() });

    const { id } = lessons[0]!;
    expect(await store.markLessonRead(id)).toMatchObject({ id, readAt: now.toISOString() });
    const firstReading = now.toISOString();
    now = new Date('2026-05-11T15:00:00Z');
    expect((await store.markLessonRead(id)).readAt).toBe(firstReading);
    expect((await store.getLesson(id))?.readAt).toBe(firstReading);
    expect(await store.getLesson('nada')).toBeNull();
    await expect(store.markLessonRead('nada')).rejects.toThrow(/não existe mais/);

    const exported = await store.exportPack();
    expect(exported.lessons).toHaveLength(2);
    expect(Object.keys(exported.lessons[0]!).sort()).toEqual(['body', 'conceptId', 'reason', 'title']);
  });

  it('keeps one active lesson per concept: a new text replaces the old one', async () => {
    await store.importPack(pack([], [], [], [lesson('Funções')]));
    const [old] = await store.listLessons();
    await store.importPack(pack([], [], [], [{ ...lesson('Funções', 'js-functions', `${lessonBody} De outro jeito.`), reason: 'reinforcement' }]));
    const active = await store.listLessons();
    expect(active).toEqual([expect.objectContaining({ conceptId: 'js-functions', reason: 'reinforcement' })]);
    expect(active[0]!.id).not.toBe(old!.id);
    expect(await store.getLesson(old!.id)).toMatchObject({ retiredAt: now.toISOString() });
    expect(await store.listLessons({ includeRetired: true })).toHaveLength(2);
  });

  it('refuses a lesson of an unknown concept or one that is too short, importing nothing', async () => {
    await expect(store.importPack(pack([], [], [], [lesson('X', 'nao-existe')]))).rejects.toThrow(/A lição 1 fala de um conceito que não existe/);
    await expect(store.importPack(pack([], [], [], [lesson('X', 'js-functions', 'curta')]))).rejects.toThrow(/Precisa de pelo menos 200/);
    expect(await store.listLessons()).toEqual([]);
  });

  it('opens a version 2 database (before lessons), keeping its data', async () => {
    const name = `lume-v2-${dbCounter}`;
    const v2 = await openDB(name, 2, {
      upgrade(db) {
        db.createObjectStore('meta');
        db.createObjectStore('profile', { keyPath: 'userId' });
        db.createObjectStore('concepts', { keyPath: 'id' });
        db.createObjectStore('questions', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
        db.createObjectStore('mastery', { keyPath: 'conceptId' });
        db.createObjectStore('answers', { keyPath: 'id' }).createIndex('byTime', 'answeredAt');
        db.createObjectStore('journal', { keyPath: 'id' }).createIndex('byTime', 'createdAt');
        db.createObjectStore('studyDays', { keyPath: 'day' });
        db.createObjectStore('exercises', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
      },
    });
    await v2.put('meta', { startedAt: '2026-05-01T00:00:00Z' }, 'session');
    await v2.put('questions', { ...question('Antiga'), id: 'q-old', userId: 'local', source: 'import', createdAt: '2026-05-01T00:00:00Z', retiredAt: null });
    v2.close();

    const upgraded = new LocalStore(name, () => now);
    expect(await upgraded.getUser()).not.toBeNull();
    expect((await upgraded.listQuestions()).map((q) => q.id)).toEqual(['q-old']);
    expect(await upgraded.listLessons()).toEqual([]);
    await upgraded.importPack(pack([], [], [], [lesson('Funções')]));
    expect(await upgraded.listLessons()).toHaveLength(1);
    expect((await openLumeDB(name)).version).toBe(DB_VERSION);
  });
});

describe('notes', () => {
  const note = (lessonId: string | null, quote = 'recebe valores', comment: string | null = null) => ({
    conceptId: 'js-closures',
    lessonId,
    lessonTitle: 'Outro título',
    quote,
    comment,
    block: 0,
    startOffset: 11,
    endOffset: 25,
  });

  async function oneLesson() {
    await store.importPack(pack([], [], [], [lesson('Funções')]));
    return (await store.listLessons())[0]!;
  }

  it('keeps a passage of a lesson, which gives it its concept and title, and lists notes newest first', async () => {
    const { id } = await oneLesson();
    const first = await store.addNote(note(id, '  recebe valores  ', '  '));
    expect(first).toMatchObject({ userId: 'local', conceptId: 'js-functions', lessonId: id, lessonTitle: 'Funções', quote: 'recebe valores', comment: null, createdAt: now.toISOString() });
    now = new Date('2026-05-10T16:00:00Z');
    const second = await store.addNote(note(id, 'devolve um resultado', 'Sempre devolve?'));
    expect((await store.listNotes()).map((item) => item.id)).toEqual([second.id, first.id]);
    expect(await store.listNotes({ lessonId: id })).toHaveLength(2);
    expect(await store.listNotes({ conceptId: 'js-closures' })).toEqual([]);
    expect(await store.listNotes({ lessonId: 'outra' })).toEqual([]);
  });

  it('changes and clears the comment, and deletes', async () => {
    const { id } = await oneLesson();
    const saved = await store.addNote(note(id));
    now = new Date('2026-05-10T16:00:00Z');
    expect(await store.updateNoteComment(saved.id, ' Entendi. ')).toMatchObject({ comment: 'Entendi.', updatedAt: now.toISOString() });
    expect((await store.updateNoteComment(saved.id, '')).comment).toBeNull();
    await expect(store.updateNoteComment(saved.id, 'x'.repeat(TEXT_LIMITS.noteComment + 1))).rejects.toThrow(/no máximo 1000/);
    await store.deleteNote(saved.id);
    expect(await store.listNotes()).toEqual([]);
    await expect(store.updateNoteComment(saved.id, 'x')).rejects.toThrow(/não existe mais/);
  });

  it('refuses an unknown lesson, an empty passage and more than the day allows; exports and erases notes', async () => {
    const { id } = await oneLesson();
    await expect(store.addNote(note('nada'))).rejects.toThrow(/base não existe mais/);
    await expect(store.addNote(note(id, '   '))).rejects.toThrow(/pelo menos 1/);
    for (let i = 0; i < LIMITS.notesCreatedPerDay; i++) await store.addNote(note(id, `trecho ${i}`));
    await expect(store.addNote(note(id))).rejects.toThrow(`${LIMITS.notesCreatedPerDay} trechos hoje`);
    expect((await store.exportMyData()).notes).toHaveLength(LIMITS.notesCreatedPerDay);
    await store.deleteMyData();
    expect(await store.listNotes()).toEqual([]);
  });

  it('opens a version 3 database (before notes), keeping its lessons', async () => {
    const name = `lume-v3-${dbCounter}`;
    const v3 = await openDB(name, 3, {
      upgrade(db) {
        db.createObjectStore('meta');
        db.createObjectStore('profile', { keyPath: 'userId' });
        db.createObjectStore('concepts', { keyPath: 'id' });
        db.createObjectStore('questions', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
        db.createObjectStore('mastery', { keyPath: 'conceptId' });
        db.createObjectStore('answers', { keyPath: 'id' }).createIndex('byTime', 'answeredAt');
        db.createObjectStore('journal', { keyPath: 'id' }).createIndex('byTime', 'createdAt');
        db.createObjectStore('studyDays', { keyPath: 'day' });
        db.createObjectStore('exercises', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
        db.createObjectStore('lessons', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
      },
    });
    await v3.put('meta', { startedAt: '2026-05-01T00:00:00Z' }, 'session');
    await v3.put('lessons', { ...lesson('Antiga'), id: 'l-old', userId: 'local', createdAt: '2026-05-01T00:00:00Z', retiredAt: null, readAt: null });
    v3.close();

    const upgraded = new LocalStore(name, () => now);
    expect((await upgraded.listLessons()).map((item) => item.id)).toEqual(['l-old']);
    expect(await upgraded.listNotes()).toEqual([]);
    await upgraded.addNote(note('l-old'));
    expect(await upgraded.listNotes()).toHaveLength(1);
    expect((await openLumeDB(name)).version).toBe(DB_VERSION);
  });
});
