import { TRACKS, type Track } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { currentTrail, inMapOrder, overlap, removedWithProgress, TRAILS, trailLine, trailName } from './trails';

const trail = (id: string) => TRAILS.find((item) => item.id === id)!;

describe('TRAILS', () => {
  it('has stable, unique ids in the offered order', () => {
    expect(TRAILS.map((item) => item.id)).toEqual(['from-zero', 'front-end', 'back-end', 'full-stack', 'first-job']);
  });

  it.each(TRAILS.map((item) => [item.id, item] as const))('%s lists known modules, once each, in map order', (_, item) => {
    expect(item.tracks.length).toBeGreaterThan(0);
    expect(new Set(item.tracks).size).toBe(item.tracks.length);
    for (const track of item.tracks) expect(TRACKS).toContain(track);
    expect(item.tracks).toEqual(TRACKS.filter((track) => item.tracks.includes(track)));
    expect(item.title.length).toBeGreaterThan(0);
    expect(item.description.length).toBeGreaterThan(0);
  });

  it('keeps the modules agreed for each trail', () => {
    expect(trail('from-zero').tracks).toEqual(['web', 'css', 'js']);
    expect(trail('back-end').tracks).toEqual(['web', 'js', 'ts', 'git', 'tools', 'testing', 'backend', 'devops']);
    expect(trail('full-stack').tracks).toEqual(['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'backend', 'devops']);
    expect(trail('first-job').tracks).toEqual(['git', 'craft', 'career']);
  });

  it('no two trails have the same modules', () => {
    const keys = TRAILS.map((item) => [...item.tracks].sort().join(','));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('currentTrail', () => {
  it('is none with no modules', () => {
    expect(currentTrail(null)).toEqual({ kind: 'none' });
    expect(currentTrail([])).toEqual({ kind: 'none' });
    expect(trailName(currentTrail([]))).toBeNull();
  });

  it('is the catalog trail with exactly its modules, in any order', () => {
    expect(currentTrail(['js', 'css', 'web'])).toEqual({ kind: 'catalog', trail: trail('from-zero') });
    expect(trailName(currentTrail(['js', 'css', 'web']))).toBe('Começando do zero');
  });

  it('is custom, from the closest trail when one clearly is', () => {
    // Full-stack minus devops: 9 of 10.
    const fullStackish: Track[] = ['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'backend'];
    expect(trailName(currentTrail(fullStackish))).toBe('Personalizada (a partir de Full-stack)');
  });

  it('is plain custom when nothing is close enough or two trails tie', () => {
    expect(trailName(currentTrail(['react', 'career']))).toBe('Personalizada');
    // web, css, js + browser + testing: as close to Começando do zero (3/5) as… check it stays a single best.
    expect(overlap(trail('from-zero').tracks, ['web', 'css', 'js', 'git'])).toBe(0.75);
    expect(trailName(currentTrail(['web', 'css', 'js', 'git']))).toBe('Personalizada (a partir de Começando do zero)');
    // Exactly between two trails (git, craft + js: 2/4 with Primeiro emprego) stays plain.
    expect(trailName(currentTrail(['git', 'craft', 'js']))).toBe('Personalizada');
  });

  it('names the trail with its size', () => {
    expect(trailLine(trail('full-stack').tracks)).toBe('Full-stack · 10 módulos');
    expect(trailLine(['react'])).toBe('Personalizada · 1 módulo');
    expect(trailLine(null)).toBeNull();
  });
});

describe('removedWithProgress', () => {
  it('names only the modules taken out where there is progress, in map order', () => {
    const started = new Set<Track>(['react', 'css', 'backend']);
    expect(removedWithProgress(trail('full-stack').tracks, trail('back-end').tracks, started)).toEqual(['css', 'react']);
  });

  it('is empty when nothing with progress is taken out', () => {
    expect(removedWithProgress(['web', 'css'], ['web', 'css', 'js'], new Set(['web']))).toEqual([]);
    expect(removedWithProgress(['web', 'css'], ['js'], new Set())).toEqual([]);
  });
});

describe('inMapOrder', () => {
  it('sorts a choice in map order', () => {
    expect(inMapOrder(['react', 'web', 'js'])).toEqual(['web', 'js', 'react']);
  });
});
