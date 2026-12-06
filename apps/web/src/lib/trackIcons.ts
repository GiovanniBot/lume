import type { Track } from '@lume/core';
import {
  AppWindow,
  Atom,
  Braces,
  Briefcase,
  Cloud,
  FileCode2,
  FlaskConical,
  GitBranch,
  Globe,
  Hammer,
  Paintbrush,
  Server,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/** The icon of each track (`TRACK_META[track].icon` names them), imported one by one so the rest are shaken off. */
export const TRACK_ICONS: Record<Track, LucideIcon> = {
  web: Globe,
  css: Paintbrush,
  js: Braces,
  browser: AppWindow,
  ts: FileCode2,
  react: Atom,
  git: GitBranch,
  tools: Wrench,
  testing: FlaskConical,
  backend: Server,
  devops: Cloud,
  craft: Hammer,
  career: Briefcase,
};
