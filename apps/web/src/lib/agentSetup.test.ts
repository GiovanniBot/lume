// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { agentStatus, readAgentStep, saveAgentStep, showConnectNudge } from './agentSetup';

const none = { questions: 0, lessons: 0, exercises: 0 };

describe('agentStatus', () => {
  it('is local in local mode, whatever there is', () => {
    expect(agentStatus({ mode: 'local', ...none })).toBe('local');
  });

  it('is connected once the agent created something', () => {
    expect(agentStatus({ mode: 'cloud', ...none, questions: 3 })).toBe('connected');
    expect(agentStatus({ mode: 'cloud', ...none, lessons: 1 })).toBe('connected');
    expect(agentStatus({ mode: 'cloud', ...none, exercises: 1 })).toBe('connected');
  });

  it('is connected when an agent key was used, not when it was only created or revoked', () => {
    const used = { lastUsedAt: '2026-12-01T10:00:00Z', revokedAt: null };
    expect(agentStatus({ mode: 'cloud', ...none, tokens: [used] })).toBe('connected');
    expect(agentStatus({ mode: 'cloud', ...none, tokens: [{ lastUsedAt: null, revokedAt: null }] })).toBe('not-connected');
    expect(agentStatus({ mode: 'cloud', ...none, tokens: [{ ...used, revokedAt: '2026-12-02T10:00:00Z' }] })).toBe('not-connected');
  });
});

describe('the first-run step', () => {
  afterEach(() => localStorage.clear());

  it('is unseen until answered, then remembered', () => {
    expect(readAgentStep()).toBe('unseen');
    saveAgentStep('later');
    expect(readAgentStep()).toBe('later');
  });

  it("nudges on Hoje only after 'later', while not connected", () => {
    expect(showConnectNudge('later', 'not-connected')).toBe(true);
    expect(showConnectNudge('later', 'connected')).toBe(false);
    expect(showConnectNudge('later', 'local')).toBe(false);
    expect(showConnectNudge('done', 'not-connected')).toBe(false);
    expect(showConnectNudge('unseen', 'not-connected')).toBe(false);
  });
});
