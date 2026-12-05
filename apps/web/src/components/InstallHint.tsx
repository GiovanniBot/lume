import { Smartphone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useInstallPrompt } from '../lib/install';
import { Button } from './Button';
import styles from './InstallHint.module.css';

/** Shown only when the browser says the app can be installed, until installed or dismissed. */
export function InstallHint() {
  const { available, install, dismiss } = useInstallPrompt();
  return (
    <AnimatePresence initial={false}>
      {available && (
        <motion.section
          className={styles.hint}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
          transition={{ duration: 0.2 }}
          aria-labelledby="install-title"
        >
          <span className={styles.icon} aria-hidden>
            <Smartphone size={22} />
          </span>
          <div className={styles.text}>
            <h3 id="install-title">Instalar o Lume</h3>
            <p className="muted">Fica na tela inicial e abre mesmo sem internet.</p>
          </div>
          <div className={styles.actions}>
            <Button variant="ghost" onClick={dismiss}>
              Agora não
            </Button>
            <Button onClick={() => void install()}>Instalar</Button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
