import { buildPath, type Concept, type Exercise, type Lesson, type Mastery, type MasteryColor, type Track } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { conceptMarks, continueStep, missingHalf, startedTracks, stepsByConcept, trackRequest, trackTrails, type TrailInput } from './trail';

function lesson(id: string, conceptId: string, createdAt: string, overrides: Partial<Lesson> = {}): Lesson {
  return { id, userId: 'u', conceptId, title: `Base ${id}`, body: 'Texto.', reason: 'path', createdAt, retiredAt: null, readAt: null, ...overrides };
}

function exercise(id: string, conceptId: string, createdAt: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id,
    userId: 'u',
    conceptId,
    language: 'javascript',
    title: `Exercício ${id}`,
    prompt: 'Escreva.',
    starterCode: '',
    tests: [{ name: 't', code: 'expect(1).toBe(1);' }],
    hints: [],
    createdAt,
    retiredAt: null,
    code: null,
    attempts: 0,
    passedAt: null,
    lastRunAt: null,
    lastPassed: null,
    lastTotal: null,
    ...overrides,
  };
}

const concept = (id: string, track: Track, position = 1): Concept => ({
  id,
  ownerId: null,
  track,
  chapter: 'c1',
  title: id.toUpperCase(),
  summary: '',
  depth: 'foundation',
  position,
  prerequisites: [],
});

const masteryRow = (conceptId: string): Mastery => ({
  userId: 'u',
  conceptId,
  box: 1,
  dueOn: '2026-12-10',
  correctCount: 1,
  wrongCount: 0,
  lastQuestionId: null,
  lastReviewedAt: null,
});

const READ = '2026-12-03T10:00:00Z';

// One concept per track: web, css, js, react (map order).
const concepts = [concept('w', 'web'), concept('c', 'css'), concept('j', 'js'), concept('r', 'react')];

function input(overrides: Partial<TrailInput> = {}, colors: Record<string, MasteryColor> = {}): TrailInput {
  return {
    studyTracks: ['web', 'css', 'js', 'react'],
    concepts,
    lessons: [],
    exercises: [],
    mastery: [],
    colorOf: (id) => colors[id] ?? 'grey',
    ...overrides,
  };
}

function states(data: TrailInput) {
  const steps = buildPath({ lessons: data.lessons, exercises: data.exercises, concepts: data.concepts });
  return Object.fromEntries([...trackTrails(data, steps)].map(([track, trail]) => [track, trail.state]));
}

describe('continueStep', () => {
  it('is the unread reinforcement first, then the first step not done', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z'), lesson('l2', 'b', '2026-12-02T10:00:00Z', { reason: 'reinforcement' })],
      exercises: [],
    });
    expect(continueStep(steps)?.conceptId).toBe('b');
  });

  it('is undefined with no path or when everything is done', () => {
    expect(continueStep([])).toBeUndefined();
    expect(continueStep(buildPath({ lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ })], exercises: [] }))).toBeUndefined();
  });
});

describe('conceptMarks', () => {
  it('says what a concept has and whether all is done', () => {
    const steps = stepsByConcept(
      buildPath({
        lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ })],
        exercises: [exercise('e1', 'a', '2026-12-01T11:00:00Z', { passedAt: READ }), exercise('e2', 'a', '2026-12-01T12:00:00Z'), exercise('e3', 'b', '2026-12-02T10:00:00Z')],
      }),
    );
    expect(conceptMarks(steps.get('a')!)).toEqual({ lesson: 'read', exercises: 2, solved: 1, done: false });
    expect(conceptMarks(steps.get('b')!)).toEqual({ lesson: 'none', exercises: 1, solved: 0, done: false });
    expect(conceptMarks([])).toEqual({ lesson: 'none', exercises: 0, solved: 0, done: false });
  });

  it('is done once every step is done', () => {
    const steps = buildPath({ lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ })], exercises: [] });
    expect(conceptMarks(steps).done).toBe(true);
  });
});

describe('missingHalf', () => {
  it('names what the agent still has to prepare', () => {
    expect(missingHalf({ lesson: 'none', exercises: 0 })).toBe('all');
    expect(missingHalf({ lesson: 'none', exercises: 2 })).toBe('lesson');
    expect(missingHalf({ lesson: 'new', exercises: 0 })).toBe('exercise');
    expect(missingHalf({ lesson: 'read', exercises: 1 })).toBeNull();
  });
});

describe('trackTrails', () => {
  it('is empty with no chosen tracks', () => {
    expect(trackTrails(input({ studyTracks: null }), []).size).toBe(0);
  });

  it('with no path at all: the first track is the current one, the second comes next, the rest later', () => {
    expect(states(input())).toEqual({ web: 'current', css: 'next', js: 'later', react: 'later' });
  });

  it('numbers the chosen tracks in map order', () => {
    const trails = trackTrails(input({ studyTracks: ['react', 'css'] }), []);
    expect([...trails].map(([track, trail]) => [track, trail.order])).toEqual([
      ['css', 1],
      ['react', 2],
    ]);
  });

  it('the current one is the track of the step to continue from', () => {
    const data = input({ lessons: [lesson('l1', 'j', '2026-12-01T10:00:00Z')] });
    expect(states(data)).toEqual({ web: 'later', css: 'later', js: 'current', react: 'next' });
  });

  it('a later track where the learner already did something is in progress', () => {
    expect(states(input({ mastery: [masteryRow('r')] }))).toEqual({ web: 'current', css: 'next', js: 'later', react: 'started' });
    expect(states(input({ exercises: [exercise('e1', 'c', '2026-12-01T10:00:00Z', { attempts: 2, passedAt: READ })] })).css).toBe('started');
    // A base read in js while the open step is in css: css is current, js in progress.
    const data = input({
      lessons: [lesson('l1', 'j', '2026-12-01T10:00:00Z', { readAt: READ }), lesson('l2', 'c', '2026-12-02T10:00:00Z')],
    });
    expect(states(data)).toEqual({ web: 'later', css: 'current', js: 'started', react: 'next' });
  });

  it('a track is done only when every concept is read, solved and mastered', () => {
    const lessons = [lesson('l1', 'w', '2026-12-01T10:00:00Z', { readAt: READ })];
    const exercises = [exercise('e1', 'w', '2026-12-01T11:00:00Z', { passedAt: READ, attempts: 1 })];
    expect(states(input({ lessons, exercises, mastery: [masteryRow('w')] }, { w: 'green' }))).toEqual({
      web: 'done',
      css: 'current',
      js: 'next',
      react: 'later',
    });
    // Mastered but the exercise is not solved: still current.
    const unsolved = [exercise('e1', 'w', '2026-12-01T11:00:00Z', { attempts: 1 })];
    expect(states(input({ lessons, exercises: unsolved, mastery: [masteryRow('w')] }, { w: 'green' })).web).toBe('current');
  });

  it('all done: no current track', () => {
    const lessons = concepts.map((item, index) => lesson(`l${index}`, item.id, `2026-12-0${index + 1}T10:00:00Z`, { readAt: READ }));
    const green = Object.fromEntries(concepts.map((item) => [item.id, 'green' as const]));
    expect(states(input({ lessons }, green))).toEqual({ web: 'done', css: 'done', js: 'done', react: 'done' });
  });

  it('counts the steps ready and done in each track', () => {
    const data = input({
      lessons: [lesson('l1', 'j', '2026-12-01T10:00:00Z', { readAt: READ })],
      exercises: [exercise('e1', 'j', '2026-12-01T11:00:00Z'), exercise('e2', 'j', '2026-12-01T12:00:00Z')],
    });
    const steps = buildPath({ lessons: data.lessons, exercises: data.exercises });
    const trails = trackTrails(data, steps);
    expect(trails.get('js')).toMatchObject({ ready: 2, pathDone: 1, pathTotal: 3 });
    expect(trails.get('web')).toMatchObject({ ready: 0, pathDone: 0, pathTotal: 0 });
  });
});

describe('trackRequest', () => {
  const js = [concept('a', 'js', 1), concept('b', 'js', 2), concept('c', 'js', 3), concept('d', 'js', 4), concept('w', 'web')];

  it('names the next three concepts of the track not on the path yet', () => {
    const steps = buildPath({ lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z')], exercises: [] });
    expect(trackRequest('js', { concepts: js, questions: [], mastery: [] }, steps)).toBe(
      'Prepare os próximos passos do meu caminho no Lume: a base e um exercício de B, C e D.',
    );
  });

  it('is undefined when nothing is left in the track', () => {
    expect(trackRequest('css', { concepts: js, questions: [], mastery: [] }, [])).toBeUndefined();
  });
});

describe('startedTracks', () => {
  it('is the modules with an answer, a read base or an exercise tried', () => {
    const started = startedTracks({
      concepts,
      mastery: [masteryRow('w')],
      lessons: [lesson('l1', 'c', '2026-12-01T10:00:00Z', { readAt: READ }), lesson('l2', 'r', '2026-12-01T10:00:00Z')],
      exercises: [exercise('e1', 'j', '2026-12-01T10:00:00Z', { attempts: 1 })],
    });
    expect([...started].sort()).toEqual(['css', 'js', 'web']);
  });
});
