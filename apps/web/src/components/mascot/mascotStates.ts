import tokens from '../../styles/lume/tokens.json';

/**
 * The mascot's 18 states, in the designer's order (tokens.json `meta`). The ids are the file names under
 * public/lume/svg (animated) and public/lume/static (still); mascotStates.test.ts keeps this list in sync.
 */
export const MASCOT_STATES = [
  'oi',
  'curioso',
  'focado',
  'pensando',
  'acerto',
  'revisar',
  'dica',
  'conquista',
  'pausa',
  'retorno',
  'carregando',
  'sem-rede',
  'fagulha',
  'brasa',
  'chama',
  'labareda',
  'chama-azul',
  'estrela',
] as const;

export type MascotState = (typeof MASCOT_STATES)[number];

export interface MascotMeta {
  id: MascotState;
  /** The designer's name, e.g. "Chama azul". */
  name: string;
  /** How long the main animation runs (not a reading time). */
  ms: number;
  /** Loops (an idle state) or plays once (a reaction, replayed only by a new event). */
  loop: boolean;
  /** The designer's reference copy. */
  copy: string;
}

const STATE_SET: ReadonlySet<string> = new Set(MASCOT_STATES);

export function isMascotState(value: unknown): value is MascotState {
  return typeof value === 'string' && STATE_SET.has(value);
}

/** Every state's metadata, straight from tokens.json. */
export const MASCOT_META: Readonly<Record<MascotState, MascotMeta>> = Object.fromEntries(
  tokens.meta.filter((meta) => isMascotState(meta.id)).map((meta) => [meta.id, meta as MascotMeta]),
) as Record<MascotState, MascotMeta>;

/** Unknown states fall back to "oi". */
export function toMascotState(value: unknown): MascotState {
  return isMascotState(value) ? value : 'oi';
}

/** Where a state's picture lives, under the app's base URL: animated (`svg/`) or still (`static/`). */
export function mascotSrc(state: MascotState, animated: boolean, base: string = import.meta.env.BASE_URL): string {
  return `${base.endsWith('/') ? base : `${base}/`}lume/${animated ? 'svg' : 'static'}/${state}.svg`;
}
