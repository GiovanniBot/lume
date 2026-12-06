import type { Exercise } from '@lume/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { markSeenIfNew } from './markSeen';
import { readSeen, setNewsDatabaseName } from './seenStore';

let run = 0;
beforeEach(async () => {
  await setNewsDatabaseName(`lume-news-mark-${++run}`);
});

const now = new Date('2026-12-06T12:00:00Z');
const exercise = (id: string, createdAt: string): Exercise => ({
  id,
  userId: 'u1',
  conceptId: 'js-closures',
  language: 'javascript',
  title: id,
  prompt: '',
  starterCode: '',
  tests: [],
  hints: [],
  createdAt,
  retiredAt: null,
  code: null,
  attempts: 0,
  passedAt: null,
  lastRunAt: null,
  lastPassed: null,
  lastTotal: null,
});

describe('markSeenIfNew', () => {
  it('opening a new exercise marks only that one, and fixes the first-visit window', async () => {
    await markSeenIfNew('u1', { exercises: [exercise('e-new', '2026-12-06T11:00:00Z')] }, now);
    expect(await readSeen('u1')).toEqual({ seenAt: '2026-12-03T12:00:00.000Z', seenIds: ['e-new'] });
  });

  it('leaves the record alone for something that was not new', async () => {
    await markSeenIfNew('u1', { exercises: [exercise('e-old', '2026-11-01T00:00:00Z')] }, now);
    expect(await readSeen('u1')).toEqual({ seenAt: null, seenIds: [] });
  });
});
