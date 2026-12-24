# Galactic Showdown Setup Guide

## Upgrade an existing Starfall Arena GitHub project

1. Stop any currently running local game server with Control+C.
2. Download the Galactic Showdown ZIP and extract it into Downloads.
3. In Terminal on macOS, merge the upgraded folder into the existing project. The ZIP contains no .git directory, so the existing Git connection is preserved.

   ```bash
   ditto ~/Downloads/Starfall_Arena_Galactic_Showdown ~/Downloads/Starfall_Arena
   cd ~/Downloads/Starfall_Arena
   npm test
   npm start
   ```

If your folders have different names or locations, change the paths accordingly. Back up your existing project first if you have made your own changes since the previous version.

On Windows, extract the ZIP and copy its contents (including public and tests) into the existing repository folder, replacing matching project files but retaining the existing .git folder. Open Command Prompt in the project directory and run npm test and npm start.

## Fresh setup

Download Node.js LTS 22+ from https://nodejs.org/en/download. Open Terminal (Mac) or Command Prompt (Windows) inside the extracted project folder, then run:

```bash
node -v
npm start
```

Open http://localhost:3000 in Chrome or Edge. No npm package installation is needed for local play.

## LAN or online multiplayer

For same-Wi-Fi play, share the host's LAN URL displayed in Terminal. On Mac use `ipconfig getifaddr en0` to find the Wi-Fi IP; Windows hosts use `ipconfig`. Keep the host server awake; use the host's IP, not localhost, on other devices. Check trusted-network firewall rules if the URL is unreachable. If the Wi-Fi isolates clients, use a personal hotspot or an online service.

For online play, connect your GitHub repository to a Render Web Service. Runtime Node, build command npm ci, start command npm start, root directory repository root, one instance. The application reads PORT automatically. Use the same HTTPS service URL and room code on all devices. On free services, allow time for the instance to wake before the demonstration.

## Play the game

1. Pick a pilot name and ship. Leave room code blank to create.
2. Others enter the same code from their own browsers.
3. Host selects Crystal Rush (individual scoring) or Team Battle (combined scores, at least 2 players), and 60/90/120 seconds. Click Apply settings.
4. Everyone clicks Ready. Host clicks Start round.
5. Use WASD or arrows to move, J to fire, and Space to dash.
6. Collect crystals and avoid comets, attack rivals and pick up green shields and blue score boosts.
7. Watch the arena event banner for crystal showers, the Nova crystal and teleporting wormholes. During the final 15 seconds, crystal points double.
8. A destroyed ship respawns after three seconds. Players can continue scoring. Highest individual or team score wins.
9. After the round, ready up and play again.

## Push to GitHub

After verifying the game, stop the server and run in the existing Git repository:

```bash
git status
git add .
git commit -m "Upgrade Starfall Arena to Galactic Showdown"
git push origin main
```

If Render is connected to your main branch with auto-deploy, wait for the new version to deploy. Refresh all devices before joining a new room.

## Demo and submission

- All group members must be present in the actual demonstration (or a stand-in as allowed by the professor).
- Show the lobby, ship selection, shared room code, ready-up controls and countdown.
- Show both users moving, firing, collecting crystals, score updates, health and respawn.
- Show an arena event, final rush and the result screen.
- Explain that the game uses native WebGL for rendering and a Node.js server for authoritative real-time synchronization.
- Submit both the GitHub repository URL and the actual video demo link to MOLE.
