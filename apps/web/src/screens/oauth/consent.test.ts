import { describe, expect, it } from 'vitest';
import { authorizationIdFrom, clientLabel, redirectHost } from './consent';

describe('authorizationIdFrom', () => {
  it('reads the id Supabase sends', () => {
    expect(authorizationIdFrom('?authorization_id=abc-123')).toBe('abc-123');
    expect(authorizationIdFrom('?x=1&authorization_id=abc')).toBe('abc');
  });

  it('is null without one', () => {
    expect(authorizationIdFrom('')).toBeNull();
    expect(authorizationIdFrom('?authorization_id=')).toBeNull();
    expect(authorizationIdFrom('?authorization_id=%20')).toBeNull();
  });
});

describe('clientLabel', () => {
  it('uses the registered name', () => {
    expect(clientLabel(' ChatGPT ')).toBe('ChatGPT');
  });

  it('has a neutral fallback and a length cap', () => {
    expect(clientLabel('')).toBe('Um aplicativo');
    expect(clientLabel(null)).toBe('Um aplicativo');
    const long = clientLabel('x'.repeat(100));
    expect(long).toHaveLength(60);
    expect(long.endsWith('…')).toBe(true);
  });
});

describe('redirectHost', () => {
  it('shows only the host of web addresses', () => {
    expect(redirectHost('https://chatgpt.com/connector_platform_oauth_redirect')).toBe('chatgpt.com');
    expect(redirectHost('http://localhost:33418/callback')).toBe('localhost:33418');
  });

  it('is null for app schemes and broken addresses', () => {
    expect(redirectHost('claude://oauth/callback')).toBeNull();
    expect(redirectHost('not a url')).toBeNull();
  });
});
