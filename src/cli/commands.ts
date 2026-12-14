import fs from 'node:fs';
import path from 'node:path';
import { keyFilePath } from '../hevy/auth';
import { HevyClient } from '../hevy/client';
import { describeError } from '../server';
import { VERSION } from '../version';
import { askHidden } from './prompt';

const PACKAGE_NAME = '@ste5an/hevy-mcp';
const SERVER_NAME = 'hevy';

function launchCommand(): { command: string; args: string[] } {
  const script = process.argv[1] ?? '';
  if (script.includes('_npx') || script.includes('node_modules')) return { command: 'npx', args: ['-y', PACKAGE_NAME] };
  return { command: process.execPath, args: [fs.realpathSync(script), 'serve'] };
}

export function printHelp(): void {
  console.error(`hevy-mcp ${VERSION}

Usage
  hevy-mcp setup     Save your Hevy API key and check that it works
  hevy-mcp status    Check that the saved key works
  hevy-mcp config    Print the setup snippet for Claude Code / Claude Desktop / Cursor
  hevy-mcp serve     Start the MCP server on stdio (what your AI client runs)

Quick start
  1. Create a key at https://hevy.com/settings?developer (Hevy Pro is required)
  2. hevy-mcp setup
  3. hevy-mcp config   and paste the snippet into your AI client

Set HEVY_WEIGHT_UNIT=lb to report weights in pounds (default kg).
`);
}

export function printConfig(): void {
  const { command, args } = launchCommand();
  const shell = [command, ...args].map((part) => (/\s/.test(part) ? JSON.stringify(part) : part)).join(' ');
  const json = JSON.stringify({ mcpServers: { [SERVER_NAME]: { command, args } } }, null, 2);
  console.error(`Claude Code
  claude mcp add ${SERVER_NAME} -- ${shell}

Claude Desktop (claude_desktop_config.json), Cursor (.cursor/mcp.json) and most other clients
${json}
`);
}

export async function setup(): Promise<void> {
  const file = keyFilePath();
  const key = await askHidden('Hevy API key (input is hidden): ');
  if (!key) throw new Error('A key is required.');

  const count = await new HevyClient({ apiKey: key }).getWorkoutCount();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${key}\n`, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  console.error(`\nKey accepted (${count} workouts found) and saved to ${file}\n`);
  printConfig();
}

export async function status(): Promise<void> {
  const client = new HevyClient();
  const count = await client.getWorkoutCount();
  console.error(`API key is valid. ${count} workouts in your Hevy account.`);
}

export function fail(error: unknown): never {
  console.error(describeError(error));
  process.exit(1);
}
