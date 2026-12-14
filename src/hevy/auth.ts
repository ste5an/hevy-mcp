import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const KEY_PAGE = 'https://hevy.com/settings?developer';
const DEFAULT_BASE_URL = 'https://api.hevyapp.com';
const DEFAULT_KEY_FILE = path.join(os.homedir(), '.config', 'hevy', 'api-key');

export class AuthRequiredError extends Error {
  constructor(detail: string) {
    super(`${detail} Create a key at ${KEY_PAGE} (Hevy Pro is required), then run \`npx @ste5an/hevy-mcp setup\`.`);
    this.name = 'AuthRequiredError';
  }
}

export function keyFilePath(env: NodeJS.ProcessEnv = process.env): string {
  return env.HEVY_API_KEY_FILE ?? DEFAULT_KEY_FILE;
}

export function baseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return (env.HEVY_API_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
}

export function readApiKey(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = env.HEVY_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const fromFile = fs.readFileSync(keyFilePath(env), 'utf-8').trim();
    if (fromFile) return fromFile;
  } catch {
  }
  throw new AuthRequiredError('No Hevy API key found.');
}
