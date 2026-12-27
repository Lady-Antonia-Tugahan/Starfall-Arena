# Starfall Arena: Galactic Showdown

Laboratory 4 — In-Browser Graphics and Multiplayer Loop

## Overview

Starfall Arena: Galactic Showdown is a real-time multiplayer browser game in which pilots compete for crystals and points, fight rival spacecraft, and react to changing arena conditions. Players can compete individually in Crystal Rush or cooperate in Team Battle. Each room accommodates up to eight players using a WebGL-enabled desktop browser.

The application demonstrates in-browser graphics rendering, a client-server architecture, and a server-authoritative multiplayer game loop. Version 4 adds a responsive full-viewport game layout, optional fullscreen mode, and live room chat for local and internet-based multiplayer. It uses native WebGL 1.0 and a Node.js HTTP server. No third-party npm packages or database are required.

## Game Modes

| Mode | Objective |
| --- | --- |
| Crystal Rush | Achieve the highest individual score through crystal collection, combat, and dash attacks. |
| Team Battle | Compete as Blue or Red team. The team with the highest combined score wins. Friendly fire and friendly ramming are disabled. Requires at least two players. |

The host can choose a round duration of 60, 90, or 120 seconds. All players must ready up before the three-second launch countdown begins. Team assignments alternate among players to keep team sizes balanced.

## Gameplay

| Mechanic | Description |
| --- | --- |
| Gold crystal | Awards 1 point. |
| Rare purple crystal | Awards 3 points. |
| Nova crystal | Appears during a random event; awards 10 points before multipliers. |
| Laser combat | Hold J to fire in the current movement or facing direction. A hit deals 25 HP; an elimination awards 5 points. |
| Health and respawn | Each player has 100 HP, respawns three seconds after elimination, and receives brief spawn protection. |
| Dash | Press Space for a short burst of speed. Cooldown is four seconds. |
| Ram | Dashing into a rival transfers up to two of their points and briefly stuns them. |
| Shield | A green power-up blocks one hit within ten seconds. |
| Double score | A blue power-up doubles crystal points for seven seconds. |
| Comets | Moving hazards deduct one point, deal 20 HP, and briefly stun unprotected players. |
| Final rush | Crystal points double during the final 15 seconds; the blue boost stacks for a maximum 4x multiplier. |
| Arena events | Crystal shower, Nova crystal, and wormholes appear in randomized order during a round. |
| Ship selection | Scout, Interceptor, or Guardian. Appearances are cosmetic; all have the same abilities. |

### Controls

| Key | Action |
| --- | --- |
| W / Up Arrow | Move up |
| S / Down Arrow | Move down |
| A / Left Arrow | Move left |
| D / Right Arrow | Move right |
| J | Hold to fire lasers |
| Space | Dash |
| Enter | Open and focus in-game chat |
| Escape | Close chat or leaderboard |

## Responsive Game Interface

The game view automatically fits the available browser viewport while preserving the 960 × 600 logical game-world aspect ratio. This prevents stretching and maintains the same field of view across different screen resolutions. The arena occupies the central space; the timer, points, team scores, health and ability cooldowns remain in compact top and bottom bars. The optional leaderboard and chat drawers can be opened or closed independently of the game loop. The Full screen button uses the browser Fullscreen API where supported.

## Room Chat

Players can send and receive live text messages while waiting in the lobby, playing, or viewing round results. The chat opens using the Chat button or Enter key. Movement and firing inputs are cleared while typing to prevent accidental actions. Messages are limited to 200 characters with per-player rate limiting and a rolling history of the most recent 40 messages per room. Chat is carried over a named SSE event separate from the game snapshots. Messages are rendered as text rather than HTML and are not persisted after the room or server is closed. The room code grants access to the room; this is not end-to-end encrypted or account-based private communication.

## Installation and Gameplay

1. Install Node.js 22 or newer from [nodejs.org](https://nodejs.org/en/download).
2. Clone the repository or download and extract its ZIP.
3. Open a terminal in the project root, where `package.json` is located.
4. Start the server:

   ```bash
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000) in Chrome or Edge.
6. Enter a name, select a ship, and leave the room code blank to create a room.
7. Other players connect to the same server and enter the generated room code.
8. The host chooses the mode and duration, then clicks Apply settings.
9. Every player clicks Ready. The host clicks Start round.
10. Play using the keyboard controls. At the end of the match, all players ready up again to replay.

Only the computer hosting the server needs Node.js. Keep the terminal open while playing.

### Local Network Multiplayer

Connect all devices to the same trusted Wi-Fi network. The host runs `npm start` and shares the LAN URL printed in the terminal. On macOS, `ipconfig getifaddr en0` is one way to find the active Wi-Fi address; Windows hosts can use `ipconfig`.

For example, if the host IP is 192.168.1.25, other players open `http://192.168.1.25:3000`. Replace it with the actual host IP. Do not share localhost: it refers to the computer on which the browser runs.

### Online Multiplayer

Deploy one shared Node.js Web Service on Render. The repository includes a `render.yaml` Blueprint that configures a free Singapore service. After pushing the latest code to GitHub, the project owner can open [Deploy this repository on Render](https://render.com/deploy?repo=https://github.com/Lady-Antonia-Tugahan/Starfall-Arena), sign in and review the deployment. If a Render service already exists, update that service instead of creating a duplicate.

Alternatively, create a Web Service manually using the following settings:

| Setting | Value |
| --- | --- |
| Runtime | Node.js |
| Region | Singapore |
| Instance | Free for classroom testing, if available |
| Health check | /health |
| Root directory | Repository root |
| Build command | `npm ci` |
| Start command | `npm start` |
| Host | `0.0.0.0` |
| Port | Platform's PORT environment variable (3000 locally) |

Use a single service instance. Everyone must visit the same deployed HTTPS URL. The host can create a room, click Invite to copy a URL containing its room code, and send that URL to teammates. Different networks and operating systems are supported when their browsers connect to the same service. No teammate needs Node.js or a Render account. Free instances may sleep after inactivity, and room data is lost when the server restarts. GitHub Pages alone cannot execute the server.

Official deployment documentation: [Render Web Services](https://render.com/docs/web-services), [Deploy to Render](https://render.com/docs/deploy-to-render), and [Free instance limitations](https://render.com/docs/free).

## Technology Stack

| Technology | Use |
| --- | --- |
| HTML5 and CSS3 | Lobby, game interface, leaderboard and responsive layout |
| JavaScript | Player controls, graphics, networking, and interface updates |
| Native WebGL 1.0 | GPU-accelerated rendering |
| GLSL | Vertex and fragment shaders |
| Node.js | HTTP server, rooms, sessions, combat and multiplayer simulation |
| HTTP and JSON | Player commands and API responses |
| Server-Sent Events (SSE) | Persistent game-state updates to every client |
| Node.js Test Runner | Unit and server integration testing |

## System Architecture

```mermaid
flowchart LR
  A["Browser player A"] -->|HTTP input| S["Node.js server"]
  B["Browser player B"] -->|HTTP input| S
  C["Browser player C"] -->|HTTP input| S
  S -->|SSE snapshots| A
  S -->|SSE snapshots| B
  S -->|SSE snapshots| C
  S <--> G["Authoritative game state"]
```

The browser obtains a native WebGL context through `canvas.getContext('webgl')`. It compiles vertex and fragment shaders and renders spacecraft, laser projectiles, crystals, hazards, portals, and the background grid using vertex buffers and triangle geometry. The animation loop uses `requestAnimationFrame()` and interpolates player positions between server snapshots.

The Node.js server updates the game at a target rate of 20 Hz (every 50 milliseconds). The simulation processes inputs, movement, projectiles, collisions, health, scoring, respawning, timed abilities, events, and match results. Clients send input through HTTP and receive game state through an EventSource stream. The server controls scoring and health instead of accepting client-reported results.

### API Endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/` | Game interface |
| POST | `/api/join` | Create or join room and select a spacecraft |
| POST | `/api/ready` | Set player readiness |
| POST | `/api/settings` | Host-only mode and duration settings |
| POST | `/api/start` | Host-only shared countdown |
| POST | `/api/input` | Movement, held laser fire, dash |
| POST | `/api/leave` | Leave room |
| POST | `/api/chat` | Send an authenticated room message |
| GET | `/events` | Authenticated SSE game-state stream |
| GET | `/health` | Service status |

## Project Structure

```text
Starfall_Arena/
├── public/
│   ├── index.html
│   ├── style.css
│   └── game.js
├── tests/
│   ├── mechanics.test.js
│   └── server.test.js
├── mechanics.js
├── server.js
├── package.json
├── package-lock.json
├── render.yaml
├── README.md
├── SETUP_GUIDE.md
├── TESTING.md
└── .gitignore
```

`mechanics.js` implements combat, power-ups, scoring, team rules, dynamic events and match outcomes. `server.js` manages rooms, sessions, HTTP routes, SSE broadcasts and the simulation. The browser client is in `public/`.

## Verification

Run:

```bash
npm test
```

The automated tests cover movement and dash cooldown, shield behavior, laser damage, respawning, team rules, collision penalties, multipliers, events, match-result preservation, two-client integration, live chat, authentication, isolation between rooms, and rate limiting. Manual browser and device verification is described in [TESTING.md](TESTING.md).

## Laboratory Requirements

| Requirement | Implementation or deliverable |
| --- | --- |
| WebGL or WebGL2 | Native WebGL 1.0 shaders, vertex buffers, draw calls, and animation loop |
| Multiplayer connections | Node.js room and session management and SSE streams |
| Multiplayer loop | Server-authoritative simulation with shared state broadcasts |
| Video demonstration | Record actual group gameplay with all members present, or use a stand-in where permitted by the activity instruction |
| Submission | Submit GitHub repository URL and video demo link to MOLE |

## Limitations

This is a laboratory prototype. Rooms, scores, and player sessions exist only in server memory and reset on restart. Players may join between rounds, not during an active match. Gameplay depends on network conditions and WebGL browser support. The application is intended to run on keyboard-equipped desktop and laptop devices. Chat history is ephemeral and the code does not include moderation accounts or persistent messages.
