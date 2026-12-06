// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { clearEvolutionDeviceData, markStageCelebrated, readEvolution, recordStage } from './evolutionStore';

beforeEach(() => {
  clearEvolutionDeviceData();
  localStorage.clear();
});

describe('evolution on the device', () => {
  it('only ever raises the highest stage', () => {
    recordStage('u1', 3);
    recordStage('u1', 2);
    expect(readEvolution('u1').highest).toBe(3);
  });

  it('celebrates a stage once: after it is marked, it is never pending again', () => {
    recordStage('u1', 2);
    expect(readEvolution('u1')).toEqual({ highest: 2, celebrated: 0 });
    markStageCelebrated('u1', 2);
    expect(readEvolution('u1').celebrated).toBe(2);
    markStageCelebrated('u1', 1);
    expect(readEvolution('u1').celebrated).toBe(2);
    // A new visit (the cache cleared) reads it back from storage.
    const stored = localStorage.getItem('lume:evolution:u1');
    clearEvolutionDeviceData();
    localStorage.setItem('lume:evolution:u1', stored!);
    expect(readEvolution('u1')).toEqual({ highest: 2, celebrated: 2 });
  });

  it('keeps each user apart, and forgets them on sign out', () => {
    recordStage('u1', 4);
    expect(readEvolution('u2').highest).toBe(0);
    clearEvolutionDeviceData();
    expect(readEvolution('u1').highest).toBe(0);
  });

  it('ignores a broken record', () => {
    localStorage.setItem('lume:evolution:u3', '{"highest":"x","celebrated":99}');
    expect(readEvolution('u3')).toEqual({ highest: 0, celebrated: 0 });
  });
});
