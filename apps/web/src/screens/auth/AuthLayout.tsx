import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { LumeMascot } from '../../components/mascot/LumeMascot';

interface AuthLayoutProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** The entry screens: the mascot and the wordmark on top, one focused card below. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <motion.div
      className="mx-auto flex min-h-dvh w-full max-w-content flex-col gap-6 px-4 pt-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {/* Centred in the free height, so tall phones don't leave a hole under the card. */}
      <div className="flex flex-1 flex-col justify-center gap-6">
        <div className="relative flex flex-col items-center gap-1">
          {/* The mascot says hi, on a soft warm halo, above the wordmark. */}
          <span className="absolute -top-4 size-36 rounded-full bg-halo blur-[6px]" aria-hidden />
          <LumeMascot state="oi" size={96} className="relative" />
          <span className="relative font-brand text-[2.5rem] leading-none">lume</span>
        </div>
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-[1.5rem]">{title}</h1>
          {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
    </motion.div>
  );
}
