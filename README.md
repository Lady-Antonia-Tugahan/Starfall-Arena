# Starfall Arena
**Lab 4 — In-Browser Graphics & Multiplayer Loop**

Starfall Arena is an original multiplayer browser game. Each player pilots a spacecraft around a shared arena, collects glowing energy crystals, and competes for the highest score in a 60-second round. The same server controls the positions, crystals, scoring, and time for every player in a room. Up to eight players may join.

## Lab requirements
| Requirement | Implementation |
| --- | --- |
| In-browser graphics | Native WebGL 1.0; vertex and fragment shaders, vertex buffers and triangle rendering in `public/game.js`. |
| Multiplayer connections | Node.js HTTP server, room codes, independent client sessions, and Server-Sent Events (SSE). |
| Multiplayer loop | Server updates movement and checks collection every 50 ms (20 Hz); browser animation uses requestAnimationFrame and interpolates positions. |
| Synchronous gameplay | Players receive shared snapshots including positions, crystals, scores, phase and remaining time. |
| Cross-platform | Modern WebGL-enabled desktop browser; Node.js only on the host if running locally. |
| Video demo and GitHub URL | Group must record the actual demonstration, upload the code and video, and submit the two links to MOLE. |

## Quick start (host)
Install Node.js 22 or newer (LTS) from https://nodejs.org/en/download.
Extract the ZIP, open a terminal **inside this folder** (where package.json lives), and run:

```bash
node -v
npm start
```

Open http://localhost:3000 in Chrome, Edge, or another WebGL-enabled desktop browser.

No dependencies, database, API keys, accounts, paid software or npm install are necessary for local play. Keep the terminal open. See [SETUP_GUIDE.md](SETUP_GUIDE.md) for detailed Mac, Windows, local network, remote deployment, GitHub, troubleshooting and demo instructions.

## Controls
- WASD or arrow keys: move the ship.
- Enter a name and leave the room code blank to create a room.
- Share the six-character room code; teammates type it into the join form.
- The room creator starts the round once everyone has joined.
- Collect crystals for +1 point each. Crystals respawn when collected.
- Highest score after 60 seconds wins. Tied top scorers share the win.
- The host can start a new round once the previous round ends.
- Leave the room to disconnect. Host transfers to another remaining player.

## Architecture

```text
Browser A (WebGL) ── POST /api/input ──┐
Browser B (WebGL) ── POST /api/input ──┼── Node.js game server
Browser C (WebGL) ── POST /api/input ──┘   authoritative game state
        ▲                                  20 updates/second
        └──────── SSE /events snapshots ─────┘
```

HTTP serves the page and receives input. SSE is a persistent one-way stream from the server to each client; together they form two-way communication. The client does not decide scores or crystal collection. The server normalizes diagonal movement, clamps positions to the arena, and handles scoring and the timer.

## Project files
- `server.js` — HTTP routes, room management, authoritative simulation and SSE broadcasts
- `public/index.html` — join screen, arena, leaderboard, round overlay
- `public/style.css` — responsive dark space-themed UI
- `public/game.js` — WebGL shaders and rendering, controls, SSE subscription and HTTP client
- `package.json`, `package-lock.json` — project metadata and scripts
- `tests/server.test.js` — automated server integration test
- `SETUP_GUIDE.md` — installation, multiplayer, submission, and video instructions
- `TESTING.md` — verification results and manual checklist

## Testing
```bash
npm test
```
See TESTING.md for coverage and the remaining device checks.

## Limitations
Classroom prototype, not a production-hosted service. Rooms exist only while the server runs, use ephemeral session credentials, and are removed after players leave or time out. Restarting or redeploying the server loses rooms. Browser WebGL support, network connectivity, and firewall access are required. Remote play depends on deploying a single persistent Node.js service (not a static website). Avoid sharing a local server outside a trusted network; use HTTPS on public hosting. Keyboard controls are intended for laptop/desktop play.
