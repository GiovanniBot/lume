import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { findNews, latestCreatedAt } from '../news/news';
import { markAllSeen, onSeenChange, readSeen, setAppBadge, type SeenRecord } from '../news/seenStore';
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

  // Every tab shows fresh data (a goal changed in Perfil, a pack imported in Agente), without a skeleton.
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

  useEffect(() => {
    if (count !== null) void setAppBadge(count);
  }, [count]);

  const newsState = useMemo<NewsState>(
    () => ({
      news,
      dismiss: () => {
        if (!userId || !news) return;
        void markAllSeen(userId, latestCreatedAt([...news.questions, ...news.exercises], new Date()));
      },
    }),
    [news, userId],
  );

  return <StudyDataContext.Provider value={{ data, news: newsState }}>{children}</StudyDataContext.Provider>;
}
