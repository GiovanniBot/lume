import { anthropicProvider } from './anthropic';
import { geminiProvider } from './gemini';
import { openAiProvider } from './openai';
import type { ProviderId, TutorProvider } from './types';

export const PROVIDERS: Record<ProviderId, TutorProvider> = {
  anthropic: anthropicProvider,
  openai: openAiProvider,
  gemini: geminiProvider,
};

export * from './types';
