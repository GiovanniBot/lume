import { useId } from 'react';

interface LogoProps {
  size?: number;
  /** Shows "Lume" next to the mark. */
  withName?: boolean;
  className?: string;
}

/** The Lume mark: a small warm flame. Same drawing as public/favicon.svg. */
export function Logo({ size = 40, withName = false, className }: LogoProps) {
  // Unique gradient id, so several logos on one page don't share (and break) the same <defs>.
  const gradientId = useId();
  const mark = (
    <svg width={size} height={size} viewBox="6 4 52 54" aria-hidden={withName ? true : undefined} role={withName ? undefined : 'img'}>
      {!withName && <title>Lume</title>}
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd08a" />
          <stop offset="0.55" stopColor="#ffb347" />
          <stop offset="1" stopColor="#ff8a3d" />
        </linearGradient>
      </defs>
      <path
        d="M32 6c3 10 15 17 15 31 0 10-7 18-15 18s-15-8-15-18c0-8 5-13 8-18 1 6 3 9 7 10-2-7-2-15 0-23z"
        fill={`url(#${gradientId})`}
      />
      <path d="M32 35c3 5 6 8 6 12 0 4-3 6-6 6s-6-2-6-6c0-4 3-7 6-12z" fill="#fff4e0" />
    </svg>
  );

  if (!withName) return <span className={className}>{mark}</span>;
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.3 }}>
      {mark}
      <span style={{ fontSize: size * 0.75, fontWeight: 800, letterSpacing: '-0.02em' }}>Lume</span>
    </span>
  );
}
