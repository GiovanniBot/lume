/** Where the learner keeps the Lume folder, before we publish the server to npm. */
export const DEFAULT_LUME_FOLDER = '/caminho/para/lume';

/** Shown in the snippet until the learner creates a key. */
export const TOKEN_PLACEHOLDER = 'COLE_SUA_CHAVE_AQUI';

export interface AgentConfigInput {
  /** The folder of the Lume repository on the learner's computer. */
  folder: string;
  /** Cloud mode: the agent key plus the project's public URL and anon key. Absent in local mode. */
  cloud?: { token: string; supabaseUrl: string; anonKey: string };
}

export interface AgentConfig {
  /** `claude mcp add …`, one line for the terminal. */
  command: string;
  /** The same as JSON, for `.mcp.json` or Claude Desktop's config. */
  json: string;
}

/** `C:\lume\` → `C:/lume/packages/mcp/dist/index.js`: forward slashes work for Node on every system. */
export function serverPath(folder: string): string {
  const base = (folder.trim() || DEFAULT_LUME_FOLDER).replaceAll('\\', '/').replace(/\/+$/, '');
  return `${base}/packages/mcp/dist/index.js`;
}

const quote = (value: string) => (/^[\w@%+=:,./-]+$/.test(value) ? value : `"${value.replaceAll('"', '\\"')}"`);

/** The two ways to add the Lume MCP server to Claude, with everything filled in. */
export function agentConfig({ folder, cloud }: AgentConfigInput): AgentConfig {
  const path = serverPath(folder);
  const env: Record<string, string> = cloud
    ? { LUME_TOKEN: cloud.token, LUME_SUPABASE_URL: cloud.supabaseUrl, LUME_SUPABASE_ANON_KEY: cloud.anonKey }
    : {};
  const envFlags = Object.entries(env).map(([key, value]) => `--env ${quote(`${key}=${value}`)}`);
  const command = ['claude mcp add --transport stdio --scope user', ...envFlags, 'lume', '--', 'node', quote(path)].join(' ');
  const server = { command: 'node', args: [path], ...(cloud ? { env } : {}) };
  return { command, json: JSON.stringify({ mcpServers: { lume: server } }, null, 2) };
}
