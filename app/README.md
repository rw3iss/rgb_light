# AquaLight app

npm workspaces: `shared` (protocol types + reference lighting engine) and `server` (local background
server + simulated brains). `web` (Angular PWA) is a standalone npm project with its own lockfile;
the root scripts install and build it on demand.

| Command (in `app/`) | What it does |
|---|---|
| `npm install` | Install shared + server dependencies |
| `npm start` | Build `web` if `web/dist` is missing or older than its sources, then run the server on http://localhost:8787 |
| `npm run dev` | Server in watch mode + `ng serve` (proxies `/api` and `/ws` to :8787) |
| `npm run build:web` | Build the web UI only |
| `npm test` | Shared engine tests + server tests (vitest) |
| `npm run typecheck` | `tsc --noEmit` for shared + server |
| `npm run vectors` | Regenerate `shared/test/vectors.json` for the firmware tests |

Details: [server/README.md](server/README.md), protocol: [../docs/PROTOCOL.md](../docs/PROTOCOL.md).
