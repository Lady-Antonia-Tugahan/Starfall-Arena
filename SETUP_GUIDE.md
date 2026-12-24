# Starfall Arena — Complete Setup and Submission Guide

## 1. Choose your setup
**Same room / same Wi-Fi:** Host on your MacBook Air M5. Everyone joins its local IPv4 address in a browser. This is the simplest live demo if the Wi-Fi allows device-to-device communication.

**Different locations / different Wi-Fi:** Deploy the project as one online Node.js Web Service on Render. All players visit the same HTTPS URL and use the same room code. This is preferable when groupmates cannot meet physically or when campus Wi-Fi isolates devices.

Do not open index.html directly from Finder or File Explorer. Do not have every groupmate start their own local server for the group round: separate servers have separate rooms. GitHub Pages alone cannot execute the Node.js multiplayer server.

## 2. What to download

| Software | Needed by | Link |
| --- | --- | --- |
| Node.js LTS (22 or newer) | Local host only | https://nodejs.org/en/download |
| Google Chrome (recommended) or Microsoft Edge | All players | https://www.google.com/chrome/ or https://www.microsoft.com/edge/download |
| Starfall Arena ZIP | Host / repository uploader | Provided with this activity |
| VS Code (optional) | Anyone editing the code | https://code.visualstudio.com/download |

No Unity, database, Python, Git CLI or VS Code is required to run the game. Node.js includes npm.

## 3. MacBook Air M5 — host the game
1. Download the latest **LTS** macOS Installer (.pkg) from the Node.js download page; choose Apple Silicon / ARM64 if offered a choice. Open it and complete the installer.
2. Extract the provided ZIP by double-clicking it in Finder. You should have a folder named Starfall_Arena.
3. Open Terminal: press Command + Space, type Terminal, press Return.
4. Check Node.js and npm:
   ```sh
   node -v
   npm -v
   ```
   Node should be version 22 or newer. If commands are not found, reopen Terminal after installation.
5. Move into the extracted project: type `cd ` (including a trailing space), drag the Starfall_Arena folder from Finder into Terminal, and press Return.
6. Run `ls`. Confirm you see package.json and server.js.
7. Start:
   ```sh
   npm start
   ```
8. You should see the server running and the Host URL. Open Chrome and enter http://localhost:3000.
9. Keep Terminal open and keep the Mac awake. Close the server later using Control + C.

## 4. Windows — host if needed
1. Install Node.js LTS (22+) using the Windows Installer (.msi) appropriate to the machine (usually x64).
2. Right-click the ZIP, choose Extract All, and extract it completely.
3. Open the inner Starfall_Arena folder in File Explorer (the folder containing server.js and package.json).
4. Click the address bar, type `cmd`, press Enter.
5. Run:
   ```bat
   node -v
   npm -v
   npm start
   ```
6. If Windows Defender Firewall asks whether Node.js may accept connections, allow on the trusted private network only. Do not disable the firewall.
7. Open http://localhost:3000 in a browser and keep Command Prompt open. Stop with Ctrl+C.
   If PowerShell blocks npm.ps1, use Command Prompt as above, or run `node server.js`.

## 5. Local multiplayer from individual laptops
1. Connect all laptops to the same trusted Wi-Fi or hotspot. Only one person starts the server.
2. The host's terminal prints a LAN URL (example: http://192.168.1.25:3000). Use the actual address shown, not this example.
3. If more than one address appears, identify the Wi-Fi address:
   - Mac: System Settings → Wi-Fi → Details beside the connected network → TCP/IP → IPv4 Address. Or try `ipconfig getifaddr en0` in Terminal and verify it matches Wi-Fi.
   - Windows: run `ipconfig` in Command Prompt, find the active Wireless LAN adapter, and use its IPv4 Address.
4. Host: open localhost:3000, enter your name, leave room code blank, then choose Enter arena.
5. Share both the LAN URL and the generated six-character room code with groupmates.
6. Each groupmate opens the LAN URL in Chrome/Edge, enters a different name and that code, then chooses Enter arena.
7. Wait for the player list to show everyone. The host clicks Start round.
8. Play with WASD or arrow keys. Every player should see the same ship positions, timer, crystals, and scores. The round ends after 60 seconds.
9. If a firewall prompts on the Mac, allow incoming connections for Node.js on the trusted network. If the network blocks peer connections use a personal hotspot or online deployment instead.

## 6. First sanity test (even before teammates join)
1. Start the server on your own laptop.
2. Open two browser windows, both at http://localhost:3000.
3. In the first, enter a distinct name and create a room.
4. In the second, enter another name and join the exact room code.
5. Confirm the leaderboard shows 2/8 in both windows.
6. Start in window 1, focus a window and move with WASD; switch windows and confirm that both clients show the same state. Collect a crystal and verify scores update.
7. Let the timer reach zero. Confirm the same result in both windows. Start a new round and verify scores reset.

## 7. GitHub repository — required by the professor
Only one shared GitHub repository is necessary.
1. Sign in at https://github.com/ and select New repository.
2. Name it e.g. `starfall-arena-lab4`. Choose public if the instructor must access it without authentication, or grant the instructor permission if a private repository is required.
3. Create the repository. Choose uploading an existing file or Add file → Upload files.
4. Open the extracted Starfall_Arena folder. Drag the **contents** (server.js, package.json, package-lock.json, public folder, tests folder, README and guide files) into the upload box.
5. Check that package.json and server.js appear at the repository root and that public retains its three files. Hidden .gitignore is optional for browser upload. Do not upload the ZIP alone or any node_modules.
6. Commit the files with a descriptive message such as `Initial Lab 4 multiplayer game`.
7. Open the repository and copy its URL. Give groupmates collaborator access if they need to contribute.

## 8. Remote multiplayer through Render
Use this when players are on different networks. The project is prepared for a Node.js server deployment; the group must create its own service.
1. Complete GitHub upload first.
2. Go to https://render.com/ and sign up/sign in (GitHub authorization may be required).
3. Select New → Web Service, connect the GitHub repository, and select the branch containing your source (typically main).
4. Enter these settings:
   - Name: a unique name, e.g. starfall-arena-lab4-yourgroup
   - Runtime: Node
   - Region: closest available region
   - Root Directory: blank (if package.json and server.js are at repo root)
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Instance Type: Free if available and suitable; no database
5. Create/deploy the service and wait for successful deployment. The server automatically uses the platform's PORT and binds to 0.0.0.0.
6. Open the service's actual HTTPS URL that Render gives you. Share that link with all members.
7. Create one room, share its code, then have the group join through the same URL. Verify live updates before recording.
8. Free Render services may sleep after inactivity and take time to wake. Open the URL well before the demonstration. The service is in-memory: a restart or redeploy loses the current room. Use a single instance and do not change the code during the demo.
9. No local Terminal needs to stay open when the online service is running.

Official documentation:
- https://render.com/docs/your-first-deploy
- https://render.com/docs/web-services
- https://render.com/docs/free
- https://nodejs.org/en/download

## 9. Record your actual demo (required)
Use QuickTime Player or Shift+Command+5 on macOS, Windows screen recording software, or a recorded group video call with consent from everyone. The professor permits direct screen recording of the game but requires **all members to be present in the video**; if one cannot attend, arrange a stand-in as the instruction allows. A meeting recording with cameras/name tiles and shared gameplay screen can show participation clearly. Check audio, camera layout, and screen before recording.

Suggested sequence (about 2–3 minutes; no specific duration was given):
1. Introduce the lab, game name and members.
2. Show WebGL evidence: `public/game.js` calling `getContext('webgl')`, compiling vertex and fragment shaders, and drawing triangles. Also show the in-game WebGL active indicator.
3. Show the host creates a room and other members join using the same code. Show the leaderboard names.
4. Start and demonstrate independent movement, crystal collection, live scores, and shared timer from at least two devices or views.
5. Let the 60-second round finish. Show the winner (or tie) and demonstrate that the host can play again.
6. Briefly mention that Node.js is the central authoritative server and that HTTP inputs and SSE state broadcasts synchronize the browser clients.

Upload the video to a permitted platform (e.g. YouTube unlisted or Google Drive shared with the instructor). Test the link in a signed-out browser if using public/unlisted access, or confirm the instructor is granted access if restricted.

## 10. Final MOLE submission
Submit both actual links to the designated activity:
- GitHub repository URL
- Video demo link

Optional: include the hosted game URL if the submission form allows it, but this does not replace the required repository and video links.

## 11. Troubleshooting
| Problem | Solution |
| --- | --- |
| node or npm not found | Install Node.js LTS and reopen Terminal/Command Prompt. |
| Missing package.json / ENOENT | Change directory to the extracted project root. |
| Port 3000 already in use | Stop the other local server. Alternatively Mac: `PORT=3001 npm start`; Windows CMD: `set PORT=3001&& npm start`. Use port 3001 in every URL. |
| Groupmate cannot open localhost | localhost refers to their own computer. Use the host's actual LAN IP or public hosted URL. |
| Same Wi-Fi but no connection | Verify IP and port, keep server open, check trusted-network firewall, try hotspot or Render. |
| Room not found | Everyone must use the same server URL and exact code. Create a fresh room if the server restarted. |
| WebGL unavailable | Enable browser graphics acceleration, restart browser, try current Chrome/Edge, update OS/graphics driver. |
| Reconnecting / input lag | Check Wi-Fi or internet, keep tab visible, retry or rejoin if session expires. |
| No copy code on HTTP | Clipboard permission may be unavailable on local HTTP. Select and copy the visible code manually. |
| Blank render on Render | Open its actual URL and allow time to wake. Check deploy logs, root directory, Web Service runtime and build/start commands. |
| One teammate left | Rejoin the room if it still exists. If the host leaves, another player becomes host. |

## 12. Before recording
Follow TESTING.md on the actual Mac and Windows laptops. This ZIP is source code and a setup guide, not a completed recording or a deployed public website.
