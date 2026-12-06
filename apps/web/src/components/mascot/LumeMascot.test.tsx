// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LumeMascot } from './LumeMascot';
import { MascotMotionContext, setMascotMotion } from './mascotMotion';
import type { MascotState } from './mascotStates';

let reducedMotion = false;
let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  reducedMotion = false;
  visibility = 'visible';
  localStorage.clear();
  setMascotMotion(true);
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query.includes('reduce') ? reducedMotion : false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const img = (container: HTMLElement) => container.querySelector('img')!;

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('LumeMascot', () => {
  it('shows the animated picture in a fixed square box', () => {
    const { container } = render(<LumeMascot state="focado" size={64} />);
    expect(img(container).getAttribute('src')).toBe('/lume/svg/focado.svg');
    expect(img(container).getAttribute('width')).toBe('64');
    expect(img(container).getAttribute('height')).toBe('64');
    expect(img(container).getAttribute('decoding')).toBe('async');
  });

  it('falls back to oi for an unknown state', () => {
    const { container } = render(<LumeMascot state={'nao-existe' as MascotState} />);
    expect(img(container).getAttribute('src')).toBe('/lume/svg/oi.svg');
  });

  it('is decorative by default, and described when given an alt', () => {
    const { container, rerender } = render(<LumeMascot state="oi" />);
    expect(img(container).getAttribute('alt')).toBe('');
    rerender(<LumeMascot state="oi" alt="Lume acenando" />);
    expect(img(container).getAttribute('alt')).toBe('Lume acenando');
  });

  it('shows the still picture with motion="off"', () => {
    const { container } = render(<LumeMascot state="focado" motion="off" />);
    expect(img(container).getAttribute('src')).toBe('/lume/static/focado.svg');
  });

  it('shows the still picture under reduced motion', () => {
    reducedMotion = true;
    const { container } = render(<LumeMascot state="acerto" eventKey={1} />);
    expect(img(container).getAttribute('src')).toBe('/lume/static/acerto.svg');
  });

  it('shows the still picture when the animations are paused in Perfil, or by a provider', () => {
    setMascotMotion(false);
    const { container, unmount } = render(<LumeMascot state="oi" />);
    expect(img(container).getAttribute('src')).toBe('/lume/static/oi.svg');
    unmount();
    setMascotMotion(true);
    const forced = render(
      <MascotMotionContext value={false}>
        <LumeMascot state="oi" />
      </MascotMotionContext>,
    );
    expect(img(forced.container).getAttribute('src')).toBe('/lume/static/oi.svg');
  });

  it('goes still in a hidden tab; a loop resumes, a reaction that played does not replay', () => {
    const loop = render(<LumeMascot state="focado" />);
    const reaction = render(<LumeMascot state="acerto" eventKey={3} />);
    expect(img(reaction.container).getAttribute('src')).toBe('/lume/svg/acerto.svg?e=3');
    setVisibility('hidden');
    expect(img(loop.container).getAttribute('src')).toBe('/lume/static/focado.svg');
    expect(img(reaction.container).getAttribute('src')).toBe('/lume/static/acerto.svg');
    setVisibility('visible');
    expect(img(loop.container).getAttribute('src')).toBe('/lume/svg/focado.svg');
    expect(img(reaction.container).getAttribute('src')).toBe('/lume/static/acerto.svg');
  });

  it('keeps the same image on a rerender with the same event', () => {
    const { container, rerender } = render(<LumeMascot state="acerto" eventKey={1} />);
    const before = img(container);
    const src = before.getAttribute('src');
    rerender(<LumeMascot state="acerto" eventKey={1} size={96} />);
    expect(img(container)).toBe(before);
    expect(img(container).getAttribute('src')).toBe(src);
  });

  it('replays a reaction on a new event, with a new image', () => {
    const { container, rerender } = render(<LumeMascot state="acerto" eventKey={1} />);
    const before = img(container);
    rerender(<LumeMascot state="acerto" eventKey={2} />);
    expect(img(container)).not.toBe(before);
    expect(img(container).getAttribute('src')).toBe('/lume/svg/acerto.svg?e=2');
  });

  it('plays a new event even after an earlier one was cut short', () => {
    const { container, rerender } = render(<LumeMascot state="revisar" eventKey={1} />);
    setVisibility('hidden');
    setVisibility('visible');
    expect(img(container).getAttribute('src')).toBe('/lume/static/revisar.svg');
    rerender(<LumeMascot state="revisar" eventKey={2} />);
    expect(img(container).getAttribute('src')).toBe('/lume/svg/revisar.svg?e=2');
  });
});
