import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { AgentError, type Backend } from './backend';
import { TEACHING_INSTRUCTIONS } from './teaching';
import { createTools, type ToolDefinition } from './tools';

export const SERVER_VERSION = '0.1.0';

// Messages of structural validation (wrong types, missing fields) in Portuguese too.
z.config(z.locales.pt());

/** Runs one tool and turns any failure into a tool error the agent can read and act on. */
export async function runTool(tool: ToolDefinition, args: unknown): Promise<CallToolResult> {
  try {
    return { content: [{ type: 'text', text: await tool.run(args) }] };
  } catch (error) {
    const text =
      error instanceof AgentError
        ? error.message
        : `Erro inesperado no servidor do Lume: ${error instanceof Error ? error.message : String(error)}. Tente de novo; se repetir, avise a pessoa.`;
    return { content: [{ type: 'text', text }], isError: true };
  }
}

/** The `lume` MCP server with every tool, ready to connect to a transport. */
export function createServer(backend: Backend): McpServer {
  const intro =
    backend.mode === 'local'
      ? 'Modo local: as perguntas que você criar vão para um arquivo que a pessoa importa no app do Lume.\n\n'
      : '';
  const server = new McpServer(
    { name: 'lume', title: 'Lume', version: SERVER_VERSION },
    // The agent gets the teaching instructions on connect; `como_ensinar` returns the same text.
    { instructions: intro + TEACHING_INSTRUCTIONS },
  );
  for (const tool of createTools(backend)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputShape,
        annotations: {
          readOnlyHint: tool.readOnly,
          destructiveHint: tool.name === 'aposentar_pergunta',
          idempotentHint: tool.readOnly,
          openWorldHint: false,
        },
      },
      (args: unknown) => runTool(tool, args),
    );
  }
  return server;
}
