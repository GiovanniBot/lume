import { Smartphone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useInstallPrompt } from '../lib/install';

/** Shown only when the browser says the app can be installed, until installed or dismissed. */
export function InstallHint({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { available, install, dismiss } = useInstallPrompt();
  return (
    <AnimatePresence initial={false}>
      {available && (
        <motion.section
          className={cn('grid grid-cols-[auto_1fr] items-center gap-3 overflow-hidden rounded-xl border border-border bg-raised p-4', compact && 'gap-2 p-3', className)}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
          transition={{ duration: 0.2 }}
          aria-labelledby="install-title"
        >
          <span className="grid size-11 place-items-center rounded-full bg-accent text-primary" aria-hidden>
            <Smartphone size={22} />
          </span>
          <div className="flex flex-col gap-0.5">
            <h3 id="install-title">Instalar o Lume</h3>
            <p className="text-sm text-muted-foreground">Fica na tela inicial e abre mesmo sem internet.</p>
          </div>
          <div className="col-span-full flex justify-end gap-2">
            <Button variant="ghost" size={compact ? 'sm' : 'default'} onClick={dismiss}>
              Agora não
            </Button>
            <Button size={compact ? 'sm' : 'default'} onClick={() => void install()}>
              Instalar
            </Button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
