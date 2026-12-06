import { TUTOR_HISTORY_KEPT } from '@lume/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { readReminder, updateReminder } from '../reminder/deviceReminder';
import {
  clearChat,
  DEVICE_DB_NAME,
  clearTutorDeviceData,
  loadAiSettings,
  loadChat,
  removeAiSettings,
  saveAiSettings,
  saveChat,
  setDeviceDatabaseName,
  type StoredTurn,
} from './aiSettings';

let run = 0;
beforeEach(async () => {
  await setDeviceDatabaseName(`lume-ai-test-${++run}`);
});

const turn = (text: string, role: StoredTurn['role'] = 'user'): StoredTurn => ({ role, text, at: '2026-12-06T10:00:00Z' });

describe('aiSettings', () => {
  it('starts empty, saves a trimmed key and removes it', async () => {
    expect(await loadAiSettings()).toBeNull();
    await saveAiSettings({ provider: 'anthropic', apiKey: '  sk-ant-test  ', model: 'claude-haiku-5-5' });
    expect(await loadAiSettings()).toEqual({ provider: 'anthropic', apiKey: 'sk-ant-test', model: 'claude-haiku-5-5' });
    await removeAiSettings();
    expect(await loadAiSettings()).toBeNull();
  });

  it('refuses an empty key or an unknown provider', async () => {
    await expect(saveAiSettings({ provider: 'openai', apiKey: '   ', model: '' })).rejects.toThrow();
    await expect(saveAiSettings({ provider: 'other' as 'openai', apiKey: 'k', model: '' })).rejects.toThrow();
    expect(await loadAiSettings()).toBeNull();
  });

  it('keeps one conversation per exercise, trimmed to the newest messages', async () => {
    const many = Array.from({ length: TUTOR_HISTORY_KEPT + 10 }, (_, index) => turn(`m${index}`, index % 2 ? 'assistant' : 'user'));
    await saveChat('e1', many);
    await saveChat('e2', [turn('outro')]);
    const { turns: kept } = await loadChat('e1');
    expect(kept).toHaveLength(TUTOR_HISTORY_KEPT);
    expect(kept.at(-1)!.text).toBe(`m${TUTOR_HISTORY_KEPT + 9}`);
    await clearChat('e1');
    expect(await loadChat('e1')).toEqual({ turns: [], summarizedTurns: 0 });
    expect(await loadChat('e2')).toEqual({ turns: [turn('outro')], summarizedTurns: 0 });
  });

  it('remembers how far the conversation was summarized, until it is cleared', async () => {
    await saveChat('e1', [turn('a'), turn('b', 'assistant'), turn('c')], 2);
    expect(await loadChat('e1')).toMatchObject({ summarizedTurns: 2 });
    await clearChat('e1');
    expect((await loadChat('e1')).summarizedTurns).toBe(0);

    // Messages dropped from the start take their share of the count with them.
    const many = Array.from({ length: TUTOR_HISTORY_KEPT + 10 }, (_, index) => turn(`m${index}`, index % 2 ? 'assistant' : 'user'));
    await saveChat('e2', many, 30);
    expect((await loadChat('e2')).summarizedTurns).toBe(20);
    await saveChat('e2', many, 5);
    expect((await loadChat('e2')).summarizedTurns).toBe(0);
  });

  it('sign out and delete my data wipe the key and every conversation', async () => {
    await saveAiSettings({ provider: 'gemini', apiKey: 'AIza-test', model: 'gemini-2.5-flash-lite' });
    await saveChat('e1', [turn('oi')]);
    await clearTutorDeviceData();
    expect(await loadAiSettings()).toBeNull();
    expect((await loadChat('e1')).turns).toEqual([]);
  });

  it('keeps its own database, so signing out leaves the device reminder alone', async () => {
    await setDeviceDatabaseName(DEVICE_DB_NAME);
    await updateReminder({ enabled: true, reminderTime: '19:00' });
    await saveAiSettings({ provider: 'anthropic', apiKey: 'sk-ant-test', model: 'claude-haiku-5-5' });
    await saveChat('e1', [turn('oi')]);
    await clearTutorDeviceData();
    expect(await loadAiSettings()).toBeNull();
    expect(await readReminder()).toMatchObject({ enabled: true, reminderTime: '19:00' });
  });
});
