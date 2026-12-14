# Hevy MCP

MCP server for the Hevy public API in TypeScript. Eight read-only, task-level tools that return trimmed, human-readable data. It follows the conventions of the sibling garmin-connect-mcp project.

## Layout

```
src/
  cli.ts            Entry point: serve | setup | status | config
  cli/              hidden prompt, setup/status/config commands
  server.ts         MCP wiring: registers every tool, formats results and errors
  hevy/             auth.ts (API key lookup), client.ts (HTTP, retries, paging, endpoint methods)
  tools/            one file per tool, plus define.ts, dates.ts, format.ts, summaries.ts, templates.ts
```

## Design rules

- Tools answer questions, not endpoints. Return only useful fields in friendly units and drop nulls with `compact`. `hevy_api` is the only raw escape hatch.
- Warm-up sets are shown but never counted in working sets, volume or estimated 1RM.
- Hevy returns weights in kg; convert at the edge with `weight()` honoring `HEVY_WEIGHT_UNIT`.
- Dates are local-calendar: `localDate()` converts Hevy's ISO timestamps to the machine's local day.
- List endpoints return newest first; `getWorkoutsBetween` and `getBodyMeasurements` stop paging at the first page that reaches dates before the range. Max page size is 10 for workouts, 100 for exercise templates.
- The API is read-only here. Do not add write tools.
- Errors shown to the user come from `describeError` and must say what to do next.
- Never log to stdout (it is the MCP transport). Use `console.error`.

## Conventions

- Tool input types come from the zod shape in `defineTool`.
- Local imports have no extension. Library imports keep their full path.
- Files are kebab-case or single lowercase words; functions start with a verb; constants are UPPER_SNAKE_CASE.
- Code carries no comments.
- Add a unit test for every summarizer and date helper. Tests never call the network (inject `fetcher` into `HevyClient`).

## Auth

The key lives in `~/.config/hevy/api-key` (override with `HEVY_API_KEY_FILE`) or in `HEVY_API_KEY`. It is sent as the `api-key` header. Never print or log it.

## Commands

`npm run typecheck`, `npm test`, `npm run build`, `node build/cli.js <command>`.
