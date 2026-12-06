import { AnimatePresence, motion, type Variants } from 'motion/react';
import { useState } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { Sidebar } from '../components/Sidebar';
import { TabBar } from '../components/TabBar';
import { isTabActive, TABS } from '../components/tabs';
import { StudyDataProvider } from '../data/StudyDataProvider';
import { useIsDesktop } from '../lib/useMediaQuery';
import { useReminderCheck } from '../reminder/useReminderCheck';

// Phones and tablets: tabs slide in from the side of the tab that was tapped; `direction` is -1, 0 or 1.
const slideVariants: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 24 }),
  center: { opacity: 1, x: 0, y: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -24 }),
};

// Wide screens: the page sits beside a fixed sidebar, so it fades in with a short rise instead.
const riseVariants: Variants = {
  enter: { opacity: 0, y: 8 },
  center: { opacity: 1, x: 0, y: 0 },
  exit: { opacity: 0 },
};

export function AppShell() {
  const location = useLocation();
  const desktop = useIsDesktop();
  useReminderCheck();
  // Keep the outgoing page's content while it animates out.
  const outlet = useOutlet();
  const index = TABS.findIndex((tab) => isTabActive(tab, location.pathname));

  // Remember the previous tab to know which way to slide (React's "derive state from props" pattern).
  const [previousIndex, setPreviousIndex] = useState(index);
  const [direction, setDirection] = useState(0);
  if (index !== previousIndex) {
    setDirection(Math.sign(index - previousIndex));
    setPreviousIndex(index);
  }

  return (
    <StudyDataProvider>
      <div className="relative mx-auto min-h-dvh w-full max-w-content md:max-w-[640px] lg:max-w-none lg:pl-64">
        <Sidebar />
        <main className="relative overflow-x-clip pb-[calc(64px+env(safe-area-inset-bottom)+1.5rem)] lg:pb-12">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <motion.div
              key={location.pathname}
              className="w-full"
              custom={direction}
              variants={desktop ? riseVariants : slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: desktop ? 0.18 : 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
        <TabBar />
      </div>
    </StudyDataProvider>
  );
}
