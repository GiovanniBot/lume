import { describe, expect, it } from 'vitest';
import tokens from '../../styles/lume/tokens.json';
import { MASCOT_META, MASCOT_STATES, mascotSrc, toMascotState } from './mascotStates';

describe('mascot states', () => {
  it('are the ids of tokens.json, in the same order', () => {
    expect([...MASCOT_STATES]).toEqual(tokens.meta.map((meta) => meta.id));
  });

  it('carry the designer metadata', () => {
    expect(MASCOT_META.acerto).toMatchObject({ ms: 680, loop: false, copy: 'Você acertou!' });
    expect(MASCOT_META.oi.loop).toBe(true);
  });

  it('fall back to oi', () => {
    expect(toMascotState('nope')).toBe('oi');
    expect(toMascotState('chama-azul')).toBe('chama-azul');
  });

  it('live under the base URL', () => {
    expect(mascotSrc('oi', true, '/')).toBe('/lume/svg/oi.svg');
    expect(mascotSrc('oi', false, '/app')).toBe('/app/lume/static/oi.svg');
  });
});
