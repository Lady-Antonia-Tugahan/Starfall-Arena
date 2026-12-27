# Testing and Verification

## Automated verification

Run `npm test` from the project root with Node.js 22 or newer.

The 12 automated tests passed in the development environment: ten mechanics tests and two server integration tests. Coverage includes dash, ram, shield, laser damage, elimination, respawn, projectile collision, friendly-fire prevention, team total calculation, comet penalties, score multipliers, arena events, portal travel, comet bounce, frozen match results, authorized settings, readiness, countdown, late-join validation, shared movement and firing, host reassignment, live room chat, authentication, message validation, reconnect history, cross-room isolation and rate limiting.

JavaScript syntax checks and direct DOM identifier checks also passed. Interactive WebGL rendering was not tested in the development environment because its Chromium executable was unavailable.

## Manual verification before recording

| Check | Expected result |
| --- | --- |
| Open on macOS and Windows | Lobby loads with WebGL available. |
| Resize browser and enter full screen | Arena fits viewport without stretching; HUD stays compact. |
| Open and close chat/leaderboard | Panels collapse and arena remains the main view. |
| Send chat while playing | Chat is delivered to room peers; typing does not move or fire. |
| Join using the invite URL | Room code is automatically entered. |
| Select different ships | Different cosmetic ship silhouettes appear. |
| Join shared room | Both devices display the same player roster. |
| Select Crystal Rush or Team Battle | Mode and duration are shared. Team Battle balances players between two teams. |
| Ready and start | All players must be ready; shared 3-second countdown. |
| Move and fire | WASD and arrows move; J fires in facing direction. Other clients see projectiles. |
| Combat | Four unshielded laser hits eliminate a rival. Elimination adds 5 points. |
| Respawn | Destroyed ship returns in 3 seconds with 100 HP. |
| Team Battle | Teammates cannot damage or ram one another. Team scores update. |
| Dash | Space activates a short dash; 4-second cooldown. |
| Arena events | Bonus crystals, Nova crystal, and wormholes appear. |
| Final rush | Double crystal points during last 15 seconds. |
| Round completion | Matching result and replay readiness across devices. |
| Cross-platform network | Actual Mac and Windows devices connect using same LAN or deployed URL. Test the public URL from different networks. |

Record the real gameplay for assessment. The test results above do not replace actual browser and device testing.
