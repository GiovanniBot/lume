import { describe, expect, it, vi } from 'vitest';
import { readReminder, remindIfDue, updateReminder } from './deviceReminder';

// 2026-03-10 20:30 in São Paulo (UTC-3).
const evening = new Date('2026-03-10T23:30:00Z');

describe('device reminder', () => {
  it('starts disabled and keeps partial updates', async () => {
    expect((await readReminder()).enabled).toBe(false);
    await updateReminder({ reminderTime: '20:00', timeZone: 'America/Sao_Paulo' });
    await updateReminder({ enabled: true });
    expect(await readReminder()).toMatchObject({ enabled: true, reminderTime: '20:00', timeZone: 'America/Sao_Paulo' });
  });

  it('notifies once a day when something is due and nothing was studied', async () => {
    await updateReminder({
      enabled: true,
      reminderTime: '20:00',
      timeZone: 'America/Sao_Paulo',
      nextReviewDay: '2026-03-09',
      lastStudiedDay: '2026-03-09',
      lastNotifiedDay: null,
    });
    const show = vi.fn(async () => {});

    expect(await remindIfDue(show, evening)).toBe(true);
    expect(show).toHaveBeenCalledWith('Hora de revisar', expect.objectContaining({ data: { url: '/hoje' } }));
    expect((await readReminder()).lastNotifiedDay).toBe('2026-03-10');

    expect(await remindIfDue(show, evening)).toBe(false);
    expect(show).toHaveBeenCalledTimes(1);
  });

  it('stays quiet after studying today', async () => {
    await updateReminder({ enabled: true, lastStudiedDay: '2026-03-10', lastNotifiedDay: null, nextReviewDay: '2026-03-10' });
    const show = vi.fn(async () => {});
    expect(await remindIfDue(show, evening)).toBe(false);
    expect(show).not.toHaveBeenCalled();
  });
});
