import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { fail, printConfig, printHelp, setup, status } from './cli/commands';
import { HevyClient } from './hevy/client';
import { createServer } from './server';
import { VERSION } from './version';

async function serve(): Promise<void> {
  await createServer(new HevyClient()).connect(new StdioServerTransport());
  console.error(`Hevy MCP ${VERSION} running on stdio`);
}

async function main(): Promise<void> {
  const command = process.argv[2];
  switch (command) {
    case undefined:
      if (process.stdin.isTTY) return printHelp();
      return serve();
    case 'serve':
      return serve();
    case 'setup':
      return setup();
    case 'status':
      return status();
    case 'config':
      return printConfig();
    case '--version':
    case '-v':
      return console.log(VERSION);
    default:
      return printHelp();
  }
}

main().catch(fail);
