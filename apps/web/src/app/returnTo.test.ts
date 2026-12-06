import { describe, expect, it } from 'vitest';
import { afterSignIn, returnPath } from './returnTo';

describe('returnPath', () => {
  it('keeps the query string', () => {
    expect(returnPath({ pathname: '/oauth/consentir', search: '?authorization_id=abc' })).toBe('/oauth/consentir?authorization_id=abc');
    expect(returnPath({ pathname: '/mapa', search: '' })).toBe('/mapa');
  });
});

describe('afterSignIn', () => {
  it('goes back where the visitor was heading, query string included', () => {
    expect(afterSignIn({ from: '/oauth/consentir?authorization_id=abc' })).toBe('/oauth/consentir?authorization_id=abc');
  });

  it('falls back to Hoje without a saved address', () => {
    expect(afterSignIn(null)).toBe('/hoje');
    expect(afterSignIn({})).toBe('/hoje');
    expect(afterSignIn({ from: 42 })).toBe('/hoje');
  });

  it('never leaves the app', () => {
    for (const from of ['https://example.com', '//example.com/x', '/\\example.com', 'javascript:alert(1)']) {
      expect(afterSignIn({ from })).toBe('/hoje');
    }
  });
});
