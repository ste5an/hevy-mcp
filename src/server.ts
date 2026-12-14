import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AuthRequiredError } from './hevy/auth';
import { HevyHttpError } from './hevy/client';
import type { HevyClient } from './hevy/client';
import { compact } from './tools/format';
import { tools } from './tools';
import { VERSION } from './version';

const MAX_RESPONSE_CHARS = 60_000;

function toText(data: unknown): string {
  const text = JSON.stringify(compact(data));
  if (text.length <= MAX_RESPONSE_CHARS) return text;
  return `${text.slice(0, MAX_RESPONSE_CHARS)}\n[truncated: response was ${text.length} characters. Ask for a shorter period or set brief.]`;
}

export function describeError(error: unknown): string {
  if (error instanceof AuthRequiredError) return error.message;
  if (error instanceof HevyHttpError) {
    if (error.status === 401 || error.status === 403) return 'Hevy rejected the API key. The API needs Hevy Pro: create a new key at https://hevy.com/settings?developer and run `npx @ste5an/hevy-mcp setup`.';
    if (error.status === 404) return `Hevy has no data for that request (404 for ${error.path}). Check the id or the date range.`;
    if (error.status === 429) return 'Hevy is rate limiting requests (429). Wait a minute and retry.';
    return error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

export function createServer(client: HevyClient): McpServer {
  const server = new McpServer({ name: 'hevy-mcp', version: VERSION });

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      },
      async (args: Record<string, unknown>) => {
        try {
          await client.connect();
          const data = await tool.run(args, { client });
          return { content: [{ type: 'text' as const, text: toText(data) }] };
        } catch (error) {
          return { isError: true, content: [{ type: 'text' as const, text: describeError(error) }] };
        }
      },
    );
  }

  return server;
}
