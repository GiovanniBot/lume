import { buildTutorTurns, TUTOR_MESSAGE_MAX, TUTOR_SYSTEM_PROMPT, type Profile } from '@lume/core';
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
 * The tutor conversation of one exercise. It lives in the exercise screen (not in the panel), so closing the
 * phone's sheet does not stop a reply. Each message is sent with the exercise as it is right now
 * (`buildContext`), and the conversation is saved on this device.
 */
export function useTutorChat(exerciseId: string, buildContext: (profile: TutorProfile | null) => string): TutorChat {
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
  const contextRef = useRef(buildContext);
  useEffect(() => {
    contextRef.current = buildContext;
  });

  useEffect(() => {
    let active = true;
    Promise.all([loadAiSettings(), loadChat(exerciseId)]).then(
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
  }, [exerciseId, store]);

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
      void saveChat(exerciseId, withUser);

      const abort = new AbortController();
      controller.current = abort;
      let reply = '';
      const current = generation.current;
      provider
        .streamChat({
          apiKey: settings.apiKey,
          model: settings.model,
          system: TUTOR_SYSTEM_PROMPT,
          turns: buildTutorTurns(history, message, contextRef.current(profile)),
          signal: abort.signal,
          onText: (delta) => {
            reply += delta;
            if (current === generation.current) setStreaming(reply);
          },
        })
        .then(
          (end) => {
            if (current !== generation.current) return;
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), ...(end === 'stopped' ? { stopped: true } : {}) }];
              setTurns(next);
              void saveChat(exerciseId, next);
            }
            setNote(END_NOTES[end] ?? null);
          },
          (caught: unknown) => {
            if (current !== generation.current) return;
            // Whatever streamed before the error stays visible as a cut-off reply.
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), stopped: true }];
              setTurns(next);
              void saveChat(exerciseId, next);
            }
            setError(caught instanceof TutorError ? caught.message : TUTOR_ERROR_TEXT.other);
          },
        )
        .finally(() => {
          if (controller.current === abort) controller.current = null;
          setStreaming(null);
        });
    },
    [settings, exerciseId, profile],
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
    void clearChat(exerciseId).finally(() => {
      setTurns([]);
      setError(null);
      setNote(null);
    });
  }, [exerciseId]);

  return { settings, turns, streaming, error, note, profile, send, retry, stop, clear };
}
