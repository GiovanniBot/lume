import { describe, expect, it } from 'vitest';
import { agentConfig, claudeCodeRemoteCommand, remoteMcpUrl, serverPath } from './agentConfig';

describe('agentConfig', () => {
  it('builds the local-mode command and JSON without secrets', () => {
    const config = agentConfig({ folder: '/home/ana/lume/' });
    expect(config.command).toBe('claude mcp add --transport stdio --scope user lume -- node /home/ana/lume/packages/mcp/dist/index.js');
    expect(JSON.parse(config.json)).toEqual({
      mcpServers: { lume: { command: 'node', args: ['/home/ana/lume/packages/mcp/dist/index.js'] } },
    });
  });

  it('fills in the key and project for cloud mode', () => {
    const config = agentConfig({
      folder: 'C:\\Users\\Ana\\lume',
      cloud: { token: 'lume_abc', supabaseUrl: 'https://x.supabase.co', anonKey: 'eyJ.a.b' },
    });
    expect(config.command).toBe(
      'claude mcp add --transport stdio --scope user --env LUME_TOKEN=lume_abc --env LUME_SUPABASE_URL=https://x.supabase.co ' +
        '--env LUME_SUPABASE_ANON_KEY=eyJ.a.b lume -- node C:/Users/Ana/lume/packages/mcp/dist/index.js',
    );
    expect(JSON.parse(config.json).mcpServers.lume.env).toEqual({
      LUME_TOKEN: 'lume_abc',
      LUME_SUPABASE_URL: 'https://x.supabase.co',
      LUME_SUPABASE_ANON_KEY: 'eyJ.a.b',
    });
  });

  it('quotes paths with spaces and falls back to a placeholder folder', () => {
    expect(agentConfig({ folder: 'C:/Meus Projetos/lume' }).command).toContain('node "C:/Meus Projetos/lume/packages/mcp/dist/index.js"');
    expect(serverPath('  ')).toBe('/caminho/para/lume/packages/mcp/dist/index.js');
  });
});

describe('remote server', () => {
  it('points at the mcp Edge Function of the project', () => {
    expect(remoteMcpUrl('https://abc.supabase.co')).toBe('https://abc.supabase.co/functions/v1/mcp');
    expect(remoteMcpUrl(' https://abc.supabase.co/ ')).toBe('https://abc.supabase.co/functions/v1/mcp');
  });

  it('builds the Claude Code command', () => {
    expect(claudeCodeRemoteCommand('https://abc.supabase.co/functions/v1/mcp')).toBe(
      'claude mcp add --transport http lume https://abc.supabase.co/functions/v1/mcp',
    );
  });
});
