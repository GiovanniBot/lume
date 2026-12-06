import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readReminder, updateReminder } from '../reminder/deviceReminder';
import { clearNewsDeviceData, markAllSeen, markSeen, NEWS_DB_NAME, onSeenChange, readSeen, setNewsDatabaseName } from './seenStore';

let run = 0;
beforeEach(async () => {
  await setNewsDatabaseName(`lume-news-test-${++run}`);
});

describe('seen store', () => {
  it('starts with nothing seen', async () => {
    expect(await readSeen('u1')).toEqual({ seenAt: null, seenIds: [] });
  });

  it('keeps one record per user', async () => {
    await markAllSeen('u1', '2026-12-06T10:00:00.000Z');
    expect((await readSeen('u1')).seenAt).toBe('2026-12-06T10:00:00.000Z');
    expect((await readSeen('u2')).seenAt).toBeNull();
  });

  it('markAllSeen moves the mark forward, never back, and forgets the ids seen one by one', async () => {
    await markSeen('u1', ['q1'], '2026-12-03T10:00:00.000Z');
    await markAllSeen('u1', '2026-12-06T10:00:00.000Z');
    expect(await readSeen('u1')).toEqual({ seenAt: '2026-12-06T10:00:00.000Z', seenIds: [] });
    await markAllSeen('u1', '2026-12-05T10:00:00.000Z');
    expect((await readSeen('u1')).seenAt).toBe('2026-12-06T10:00:00.000Z');
  });

  it('marks items one by one, fixing the first-visit window as the mark', async () => {
    await markSeen('u1', ['e1'], '2026-12-03T10:00:00.000Z');
    await markSeen('u1', ['e1', 'q2'], '2026-12-04T10:00:00.000Z');
    expect(await readSeen('u1')).toEqual({ seenAt: '2026-12-03T10:00:00.000Z', seenIds: ['e1', 'q2'] });
  });

  it('tells listeners in this tab', async () => {
    const listener = vi.fn();
    const stop = onSeenChange(listener);
    await markAllSeen('u1', '2026-12-06T10:00:00.000Z');
    stop();
    await markAllSeen('u1', '2026-12-07T10:00:00.000Z');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith('u1', { seenAt: '2026-12-06T10:00:00.000Z', seenIds: [] });
  });

  it('sign out and delete my data forget it, and leave the reminder alone', async () => {
    await setNewsDatabaseName(NEWS_DB_NAME);
    await updateReminder({ enabled: true, reminderTime: '19:00' });
    await markAllSeen('u1', '2026-12-06T10:00:00.000Z');
    await clearNewsDeviceData();
    expect(await readSeen('u1')).toEqual({ seenAt: null, seenIds: [] });
    expect(await readReminder()).toMatchObject({ enabled: true, reminderTime: '19:00' });
  });
});
