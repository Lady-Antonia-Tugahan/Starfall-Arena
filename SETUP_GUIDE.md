# Starfall Arena Online Setup Guide

## Upgrade an existing Starfall Arena GitHub project

1. Stop any currently running local game server with Control+C.
2. Download the Starfall Arena Online ZIP and extract it into Downloads.
3. In Terminal on macOS, merge the upgraded folder into the existing project. The ZIP contains no .git directory, so the existing Git connection is preserved.

   ```bash
   ditto ~/Downloads/Starfall_Arena_Online ~/Downloads/Starfall_Arena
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

For online play, complete the GitHub push below, then deploy exactly one shared web service:

1. If you already created a Render Web Service for Starfall Arena, open it and wait for the latest main branch deployment. Do not create a duplicate.
2. Otherwise, open https://render.com/deploy?repo=https://github.com/Lady-Antonia-Tugahan/Starfall-Arena after pushing. Sign in with GitHub and approve access to this repository if needed. Review the Blueprint and confirm the free plan. The included render.yaml configures Node.js, Singapore, npm ci, npm start, and /health.
3. If the shortcut is unavailable, choose New > Web Service. Connect the Starfall-Arena repository, select main, choose Node, Singapore, Free (if offered), blank root directory, build npm ci, start npm start, health check /health.
4. Wait for successful deployment and open the actual HTTPS URL displayed by Render. Append /health to the URL to verify that the response reports version 4.0.0.
5. Create a room on that online URL, click Invite, and share the link to your group. Everyone must use the same deployed service and room code; they do not need to install Node.js or create hosting accounts.
6. Test with a friend on another network before recording. Free hosting may sleep after inactivity: wake it by visiting the URL before your demonstration.

The application reads PORT automatically. A server restart clears the rooms and chat. Share room codes only with intended teammates. Official guide: https://render.com/docs/deploy-to-render.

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
10. Use Full screen to maximize the game. Use Leaderboard to expand details. Press Enter or Chat to talk with your room; press Escape or Close to return to controls.

## Push to GitHub

After verifying the game, stop the server and run in the existing Git repository:

```bash
git status
git add .
git commit -m "Add responsive full-screen gameplay and online room chat"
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
