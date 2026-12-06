import { TRACKS } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { TRACK_PRESETS, isPresetSelected, presetSelection } from './trackPresets';

const preset = (id: string) => TRACK_PRESETS.find((item) => item.id === id)!;

describe('TRACK_PRESETS', () => {
  it('lists known tracks, once each, in map order', () => {
    expect(new Set(TRACK_PRESETS.map((item) => item.id)).size).toBe(TRACK_PRESETS.length);
    for (const item of TRACK_PRESETS) {
      expect(item.tracks.length, item.id).toBeGreaterThan(0);
      expect(item.tracks, item.id).toEqual(TRACKS.filter((track) => item.tracks.includes(track)));
    }
  });

  it('starts from zero with the web basics and covers front-end, back-end and DevOps for full-stack', () => {
    expect(preset('from-zero').tracks).toEqual(['web', 'css', 'js']);
    expect(preset('full-stack').tracks).toEqual(['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'backend', 'devops']);
  });
});

describe('presetSelection', () => {
  it('returns a fresh selection in map order', () => {
    const selection = presetSelection(preset('full-stack'));
    expect(selection).toEqual([...preset('full-stack').tracks]);
    expect(selection).not.toBe(preset('full-stack').tracks);
  });
});

describe('isPresetSelected', () => {
  it('matches the same tracks in any order', () => {
    expect(isPresetSelected(preset('from-zero'), ['js', 'web', 'css'])).toBe(true);
  });

  it('does not match a subset, a superset or nothing', () => {
    expect(isPresetSelected(preset('from-zero'), ['web', 'css'])).toBe(false);
    expect(isPresetSelected(preset('from-zero'), ['web', 'css', 'js', 'react'])).toBe(false);
    expect(isPresetSelected(preset('from-zero'), [])).toBe(false);
  });
});
