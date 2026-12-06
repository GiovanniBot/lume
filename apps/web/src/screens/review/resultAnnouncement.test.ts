import { describe, expect, it } from 'vitest';
import { resultAnnouncement } from './resultAnnouncement';

describe('resultAnnouncement', () => {
  it('says so when the answer is right', () => {
    expect(resultAnnouncement({ right: true, correctText: 'const', comesBack: false })).toBe('Isso mesmo!');
  });

  it('names the right answer when it was missed', () => {
    expect(resultAnnouncement({ right: false, correctText: 'Retorna undefined.', comesBack: false })).toBe('Quase. A certa é: Retorna undefined.');
  });

  it('adds that the question comes back at the end', () => {
    expect(resultAnnouncement({ right: false, correctText: 'let', comesBack: true })).toBe('Quase. A certa é: let. Ela volta no fim da revisão.');
  });
});
