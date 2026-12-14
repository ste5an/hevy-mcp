# Hevy MCP

Ask your AI assistant about your gym training in plain language: what you lifted, how a lift is progressing, how much volume each muscle got this week.

> "How did Monday's session go?" · "Is my squat going up?" · "Am I hitting back as often as chest?"

Eight read-only tools on top of the official Hevy API. Responses are trimmed to what matters (sets collapsed to `100kgx5 @8 (3 sets)`, estimated 1RM, volume), so answers are fast and cheap.

## Quick start

Requires Node.js 20 or newer and Hevy Pro (the API is a Pro feature).

1. Create an API key at <https://hevy.com/settings?developer>.
2. Save it:

```bash
npx @ste5an/hevy-mcp setup
```

The key is checked against Hevy and stored in `~/.config/hevy/api-key` (owner-only). Set `HEVY_API_KEY` to skip the file, or `HEVY_API_KEY_FILE` to read it from another path.

3. Add the server to your client. `setup` prints the exact snippet; this is the typical form:

```bash
claude mcp add hevy -- npx -y @ste5an/hevy-mcp
```

```json
{
  "mcpServers": {
    "hevy": { "command": "npx", "args": ["-y", "@ste5an/hevy-mcp"] }
  }
}
```

Weights are reported in kilograms. Set `HEVY_WEIGHT_UNIT=lb` in the server's environment for pounds.

| Command | What it does |
|---|---|
| `setup` | Save your key and check that it works |
| `status` | Check that the saved key works |
| `config` | Print the client setup snippet |

## Tools

| Tool | Answers |
|---|---|
| `workouts` | Workouts in a date range (default 14 days): duration, working sets, volume and every set of every exercise with RPE, notes, top set and estimated 1RM. `brief` for names only. |
| `workout` | One workout in full, by id or date. With neither, the latest. |
| `exercise_progress` | One lift over time: sessions, top sets, estimated 1RM trend, best 1RM, heaviest set. Takes a name or template id. |
| `weekly_summary` | Per week (Monday to Sunday): sessions, workout names, working sets, volume, time, working sets per muscle group, volume change. |
| `routines` | The saved program: planned sets, reps or rep ranges, weight and rest per exercise. |
| `exercise_search` | Find exercises in the Hevy library by name or muscle group. |
| `body_measurements` | Body weight, lean mass, body fat and tape measurements. |
| `hevy_api` | Read-only escape hatch for any other `GET /v1/...` path. |

Dates accept `YYYY-MM-DD`, `today` and `yesterday`. Ranges take `days`, or `from` and `to`. Warm-up sets are listed but excluded from working sets, volume and estimated 1RM (Epley, up to 12 reps).

Everything is read-only; nothing is written to Hevy.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
node build/cli.js status
```
