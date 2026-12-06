import type { MasteryColor } from '@lume/core';
import { MASTERY_BG } from './masteryColors';

const DOT: Record<MasteryColor, string> = { ...MASTERY_BG, green: 'bg-mastery-green shadow-[0_0_8px_rgb(111_207_151/0.6)]' };

export function MasteryDot({ color, size = 10 }: { color: MasteryColor; size?: number }) {
  return <span className={`inline-block flex-none rounded-full ${DOT[color]}`} style={{ width: size, height: size }} aria-hidden />;
}
