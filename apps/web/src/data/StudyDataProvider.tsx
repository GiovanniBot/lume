import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { findNews, newsCutoff } from '../news/news';
import { markSeen, onSeenChange, readSeen, setAppBadge, type SeenRecord } from '../news/seenStore';
import { mergeNewItem } from './newItems';
import { StudyDataContext, type NewsState } from './studyDataContext';
import { useSession, useStore } from './storeContext';
import { useLoadStudyData } from './useStudyData';

/**
 * The study data the tabs share (Hoje, Mapa, the sidebar's streak), and what is new in it.
 * Kept fresh without a loading state: refetched when the window gets focus or becomes visible and on every
 * navigation between tabs, and merged with what the learner's agent writes while the app is open (live in
 * cloud mode). Also keeps the number on the installed app's icon.
 */
export function StudyDataProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const data = useLoadStudyData();
  const { refresh, update } = data;
  const { pathname } = useLocation();
  const [seen, setSeen] = useState<SeenRecord | null>(null);
  // Bumped on every return to the app, to ask the server again about answers given elsewhere meanwhile.
  const [returns, setReturns] = useState(0);

  const reloadSeen = useCallback(() => {
    if (userId) void readSeen(userId).then(setSeen);
  }, [userId]);

  // What was seen: read once, and again whenever this tab changes it.
  useEffect(() => {
    reloadSeen();
    return onSeenChange((changedFor, record) => {
      if (changedFor === userId) setSeen(record);
    });
  }, [reloadSeen, userId]);

  // Back to the app: whatever arrived meanwhile (and whatever another tab marked as seen).
  useEffect(() => {
    function onFocus() {
      refresh();
      reloadSeen();
      setReturns((current) => current + 1);
    }
    function onVisibility() {
      if (document.visibilityState === 'visible') onFocus();
    }
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh, reloadSeen]);

  // Every tab shows fresh data (a goal changed in Perfil, a pack imported in the agent screen), without a skeleton.
  const firstPath = useRef(pathname);
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    refresh();
  }, [pathname, refresh]);

  // Live: what the agent writes now lands on screen.
  useEffect(() => store.subscribeToNewItems((item) => update((current) => mergeNewItem(current, item))), [store, update]);

  const ready = data.status === 'ready' ? data.data : null;
  const news = useMemo(() => (ready && seen ? findNews(ready, seen, new Date()) : null), [ready, seen]);
  const count = news?.count ?? null;

  // A new question answered on another device (the server keeps every answer) stops being new here too.
  // Keyed on the ids (and returns to the app), so marking them (which reloads `seen`) asks again only about the
  // ones left.
  const newQuestionIds = news?.questions.map((question) => question.id).join(',') ?? '';
  useEffect(() => {
    if (!userId || newQuestionIds === '') return;
    let live = true;
    void store
      .answeredQuestionIds(newQuestionIds.split(','))
      .then(async (answered) => {
        if (!live || answered.length === 0) return;
        await markSeen(userId, answered, newsCutoff(await readSeen(userId), new Date()));
      })
      // Offline: the device's own record is all there is, as before.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [store, userId, newQuestionIds, returns]);

  useEffect(() => {
    if (count !== null) void setAppBadge(count);
  }, [count]);

  const newsState = useMemo<NewsState>(() => ({ news }), [news]);

  return <StudyDataContext.Provider value={{ data, news: newsState }}>{children}</StudyDataContext.Provider>;
}
