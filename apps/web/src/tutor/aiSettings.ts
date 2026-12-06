import { TUTOR_HISTORY_KEPT, type TutorTurn } from '@lume/core';
import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { PROVIDER_IDS, type ProviderId } from './providers/types';

/**
 * "IA no app": the learner's own provider key and the tutor conversations, kept only in this browser.
 * A database of its own, apart from the study data: nothing here goes to Supabase or to "Exportar meus dados",
 * and "Sair" and "Apagar meus dados" delete all of it (`clearTutorDeviceData`).
 */
export interface AiSettings {
  provider: ProviderId;
  apiKey: string;
  model: string;
}

/** A tutor message on the device. `stopped`: the learner stopped the reply halfway. */
export interface StoredTurn extends TutorTurn {
  at: string;
  stopped?: boolean;
}

interface DeviceDB extends DBSchema {
  settings: { key: 'ai'; value: AiSettings };
  /**
   * One conversation per exercise or review question. The key field keeps its first name (`exerciseId`, the
   * keyPath since version 1), but holds a chat id: an exercise's id, or `question:<id>` for a review question.
   */
  chats: { key: string; value: { exerciseId: string; turns: StoredTurn[]; updatedAt: string; summarizedTurns?: number } };
}

/**
 * A conversation on the device. `summarizedTurns`: how many of its first turns "Guardar o que aprendi" already
 * read (0 when never), so the button comes back only when there is something new.
 */
export interface StoredChat {
  turns: StoredTurn[];
  summarizedTurns: number;
}

/** Not `lume-device`: that one holds the reminder, which signing out must not delete. */
export const DEVICE_DB_NAME = 'lume-ai';

let opening: Promise<IDBPDatabase<DeviceDB>> | null = null;
let openName = DEVICE_DB_NAME;

function db(): Promise<IDBPDatabase<DeviceDB>> {
  opening ??= openDB<DeviceDB>(openName, 1, {
    upgrade(database) {
      database.createObjectStore('settings');
      database.createObjectStore('chats', { keyPath: 'exerciseId' });
    },
    // Another tab deleting the database (sign out) must not be blocked by this connection.
    blocking() {
      void close();
    },
  });
  return opening;
}

async function close() {
  const current = opening;
  opening = null;
  if (current) (await current).close();
}

/** Tests only: use another database name. */
export async function setDeviceDatabaseName(name: string): Promise<void> {
  await close();
  openName = name;
}

function isSettings(value: unknown): value is AiSettings {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    PROVIDER_IDS.includes(record.provider as ProviderId) &&
    typeof record.apiKey === 'string' &&
    record.apiKey.length > 0 &&
    typeof record.model === 'string'
  );
}

export async function loadAiSettings(): Promise<AiSettings | null> {
  const value = await (await db()).get('settings', 'ai');
  return isSettings(value) ? value : null;
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  const apiKey = settings.apiKey.trim();
  if (!PROVIDER_IDS.includes(settings.provider) || !apiKey) throw new Error('Invalid AI settings');
  await (await db()).put('settings', { provider: settings.provider, apiKey, model: settings.model }, 'ai');
}

export async function removeAiSettings(): Promise<void> {
  await (await db()).delete('settings', 'ai');
}

/** `chatId`: an exercise's id, or `question:<id>` for a review question. */
export async function loadChat(chatId: string): Promise<StoredChat> {
  const record = await (await db()).get('chats', chatId);
  const turns = record?.turns ?? [];
  const summarized = record?.summarizedTurns;
  return { turns, summarizedTurns: typeof summarized === 'number' ? Math.min(Math.max(0, Math.floor(summarized)), turns.length) : 0 };
}

/**
 * Saves the conversation, keeping the newest `TUTOR_HISTORY_KEPT` messages; `summarizedTurns` counts the turns
 * already summarized, and shrinks with the messages dropped from the start.
 */
export async function saveChat(chatId: string, turns: readonly StoredTurn[], summarizedTurns = 0): Promise<void> {
  const kept = turns.slice(-TUTOR_HISTORY_KEPT);
  await (await db()).put('chats', {
    exerciseId: chatId,
    turns: kept,
    updatedAt: new Date().toISOString(),
    summarizedTurns: Math.max(0, summarizedTurns - (turns.length - kept.length)),
  });
}

export async function clearChat(chatId: string): Promise<void> {
  await (await db()).delete('chats', chatId);
}

/** "Sair" and "Apagar meus dados": the key and every conversation go. */
export async function clearTutorDeviceData(): Promise<void> {
  await close();
  await deleteDB(openName);
}
