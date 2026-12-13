import { describe, expect, it } from 'vitest';
import { resultAnnouncement } from './resultAnnouncement';

describe('resultAnnouncement', () => {
  it('says so when the answer is right', () => {
    expect(resultAnnouncement({ right: true, correctText: 'const' })).toBe('Isso mesmo!');
  });

  it('names the right answer when it was missed, and nothing about it coming back', () => {
    expect(resultAnnouncement({ right: false, correctText: 'Retorna undefined.' })).toBe('Quase. A certa é: Retorna undefined.');
  });

  it('is neutral after "Não sei", and still names the right answer', () => {
    expect(resultAnnouncement({ right: false, dontKnow: true, correctText: 'Retorna undefined.' })).toBe(
      'Tudo bem, essa é para aprender. A certa é: Retorna undefined.',
    );
  });
});
