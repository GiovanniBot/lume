import { buildTutorTurns, TUTOR_MESSAGE_MAX, type Profile, type TutorContextTag } from '@lume/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../../data/storeContext';
import { clearChat, loadAiSettings, loadChat, saveChat, type AiSettings, type StoredTurn } from '../../tutor/aiSettings';
import { PROVIDERS, TutorError, TUTOR_ERROR_TEXT, type ChatEnd } from '../../tutor/providers';

export type TutorProfile = Pick<Profile, 'displayName' | 'learningProfile' | 'interests'>;

export interface TutorChat {
  /** `undefined` while loading; `null` without a key. */
  settings: AiSettings | null | undefined;
  turns: StoredTurn[];
  /** The reply arriving now, `null` when nothing is streaming. */
  streaming: string | null;
  error: string | null;
  /** Something to say under the last reply (cut short, declined). */
  note: string | null;
  profile: TutorProfile | null;
  send: (message: string) => void;
  /** After an error: sends the learner's last message again (it is still the last turn). */
  retry: () => void;
  stop: () => void;
  clear: () => void;
}

const END_NOTES: Partial<Record<ChatEnd, string>> = {
  max_tokens: 'A resposta foi cortada por ser longa demais. Peça para o tutor continuar ou resumir.',
  refusal: 'O provedor não quis responder a essa mensagem. Tente perguntar de outro jeito.',
};

/**
 * The tutor conversation of one exercise (`chatId`: its id) or of one review question (`question:<id>`). It lives
 * in the screen (not in the panel), so closing the panel does not stop a reply. Each message is sent with the
 * exercise or the question as it is right now (`buildContext`, wrapped in `tag`) under `systemPrompt`, and the
 * conversation is saved on this device.
 */
export function useTutorChat(
  chatId: string,
  buildContext: (profile: TutorProfile | null) => string,
  systemPrompt: string,
  tag: TutorContextTag = 'estado_do_exercicio',
): TutorChat {
  const store = useStore();
  const [settings, setSettings] = useState<AiSettings | null | undefined>(undefined);
  const [turns, setTurns] = useState<StoredTurn[]>([]);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const controller = useRef<AbortController | null>(null);
  // Bumped by "Limpar conversa": a reply still arriving for the cleared conversation is dropped.
  const generation = useRef(0);
  // The conversation on screen: a reply still arriving for an earlier question is saved there, not shown here.
  const shownChat = useRef(chatId);
  const contextRef = useRef(buildContext);
  useEffect(() => {
    contextRef.current = buildContext;
  });

  // Another conversation (the next review question): start from empty until it loads.
  const [loadedChat, setLoadedChat] = useState(chatId);
  if (loadedChat !== chatId) {
    setLoadedChat(chatId);
    setTurns([]);
    setStreaming(null);
    setError(null);
    setNote(null);
  }

  useEffect(() => {
    let active = true;
    shownChat.current = chatId;
    Promise.all([loadAiSettings(), loadChat(chatId)]).then(
      ([loaded, history]) => {
        if (!active) return;
        setSettings(loaded);
        setTurns(history);
      },
      () => active && setSettings(null),
    );
    // A short note on the person helps the tutor pick examples; the tutor works without it.
    store.getProfile().then(
      (loaded) => active && setProfile({ displayName: loaded.displayName, learningProfile: loaded.learningProfile, interests: loaded.interests }),
      () => undefined,
    );
    return () => {
      active = false;
      controller.current?.abort();
    };
  }, [chatId, store]);

  // Sends `raw` after `history` (the conversation before it).
  const ask = useCallback(
    (history: StoredTurn[], raw: string) => {
      const message = raw.trim().slice(0, TUTOR_MESSAGE_MAX);
      if (!message || !settings || controller.current) return;
      const provider = PROVIDERS[settings.provider];
      const userTurn: StoredTurn = { role: 'user', text: message, at: new Date().toISOString() };
      const withUser = [...history, userTurn];
      setTurns(withUser);
      setError(null);
      setNote(null);
      setStreaming('');
      void saveChat(chatId, withUser);

      const abort = new AbortController();
      controller.current = abort;
      let reply = '';
      const current = generation.current;
      const shown = () => current === generation.current && shownChat.current === chatId;
      provider
        .streamChat({
          apiKey: settings.apiKey,
          model: settings.model,
          system: systemPrompt,
          turns: buildTutorTurns(history, message, contextRef.current(profile), tag),
          signal: abort.signal,
          onText: (delta) => {
            reply += delta;
            if (shown()) setStreaming(reply);
          },
        })
        .then(
          (end) => {
            if (current !== generation.current) return;
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), ...(end === 'stopped' ? { stopped: true } : {}) }];
              void saveChat(chatId, next);
              if (shown()) setTurns(next);
            }
            if (shown()) setNote(END_NOTES[end] ?? null);
          },
          (caught: unknown) => {
            if (current !== generation.current) return;
            // Whatever streamed before the error stays visible as a cut-off reply.
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), stopped: true }];
              void saveChat(chatId, next);
              if (shown()) setTurns(next);
            }
            if (shown()) setError(caught instanceof TutorError ? caught.message : TUTOR_ERROR_TEXT.other);
          },
        )
        .finally(() => {
          if (controller.current === abort) controller.current = null;
          if (shownChat.current === chatId) setStreaming(null);
        });
    },
    [settings, chatId, profile, systemPrompt, tag],
  );

  const send = useCallback((raw: string) => ask(turns, raw), [ask, turns]);

  const retry = useCallback(() => {
    const last = turns.at(-1);
    if (last?.role === 'user') ask(turns.slice(0, -1), last.text);
  }, [ask, turns]);

  const stop = useCallback(() => controller.current?.abort(), []);

  const clear = useCallback(() => {
    generation.current += 1;
    controller.current?.abort();
    // The screen empties once the device copy is gone, so a reload right after never brings it back.
    void clearChat(chatId).finally(() => {
      setTurns([]);
      setError(null);
      setNote(null);
    });
  }, [chatId]);

  return { settings, turns, streaming, error, note, profile, send, retry, stop, clear };
}
