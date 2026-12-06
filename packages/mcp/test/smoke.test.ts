import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../scripts/build';

let dir: string;
let client: Client;

beforeAll(async () => {
  // Build the real bundle into a temp folder, then talk to it over stdio like Claude does.
  dir = await mkdtemp(join(tmpdir(), 'lume-mcp-smoke-'));
  const entry = join(dir, 'index.js');
  await buildServer(entry);
  client = new Client({ name: 'smoke-test', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [entry],
      env: { LUME_PACK_FILE: join(dir, 'perguntas.lume-pack.json') },
      stderr: 'ignore',
    }),
  );
}, 60_000);

afterAll(async () => {
  await client?.close();
  await rm(dir, { recursive: true, force: true });
});

describe('built server over stdio', () => {
  it('introduces itself with the teaching instructions', () => {
    expect(client.getServerVersion()?.name).toBe('lume');
    expect(client.getInstructions()).toContain('# Como ensinar no Lume');
  });

  it('lists the tools with JSON schemas', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toContain('criar_perguntas');
    const create = tools.find((tool) => tool.name === 'criar_perguntas')!;
    expect(create.inputSchema.properties).toHaveProperty('perguntas');
    expect(create.annotations?.readOnlyHint).toBe(false);
  });

  it('calls como_ensinar', async () => {
    const result = await client.callTool({ name: 'como_ensinar', arguments: {} });
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain('Como criar perguntas');
  });
});
