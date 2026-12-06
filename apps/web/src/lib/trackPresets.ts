import { TRACKS, type Track } from '@lume/core';

export type TrackPresetId = 'from-zero' | 'full-stack';

export interface TrackPreset {
  id: TrackPresetId;
  title: string;
  description: string;
  /** In map order (`TRACKS`). */
  tracks: readonly Track[];
}

/** Ready-made paths offered where the learner chooses tracks. Picking one replaces the current choice. */
export const TRACK_PRESETS: readonly TrackPreset[] = [
  {
    id: 'from-zero',
    title: 'Começando do zero',
    description: 'Fundamentos da web, CSS e JavaScript: um bom primeiro caminho.',
    tracks: ['web', 'css', 'js'],
  },
  {
    id: 'full-stack',
    title: 'Full-stack',
    description: 'Front-end, back-end e o básico de DevOps: a área mais comum entre devs hoje.',
    tracks: ['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'backend', 'devops'],
  },
];

/** The preset's tracks as a new selection, in map order. */
export function presetSelection(preset: TrackPreset): Track[] {
  return TRACKS.filter((track) => preset.tracks.includes(track));
}

/** Whether the current choice is exactly this preset (same tracks, in any order). */
export function isPresetSelected(preset: TrackPreset, value: readonly Track[]): boolean {
  const chosen = new Set(value);
  return chosen.size === preset.tracks.length && preset.tracks.every((track) => chosen.has(track));
}
