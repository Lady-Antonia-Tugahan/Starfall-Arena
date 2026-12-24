# Testing and verification

## Automated checks performed
- Node.js syntax validation: server.js and public/game.js passed.
- Server integration test: passed using Node.js 24.
- Test covers HTTP page delivery, WebGL source presence, invalid name/code rejection, creating and joining a shared room, two independent sessions receiving the same round/crystals, rejecting non-host start and invalid credentials, remote movement synchronization, crystal collection and scoring propagation, crystal respawn, and host transfer when leaving.

To rerun: from the project root run `npm test`.

## Browser/device checks to perform before submission
The execution environment lacked a usable Chromium binary, so interactive WebGL rendering and Mac/Windows device testing were not completed here. Do these once on the actual laptops (also test the online service if you deploy it).

| Check | Expected result | Actual |
| --- | --- | --- |
| Open page on Mac + Windows | Join page appears with no WebGL error | |
| Create room and join from 2+ devices | Same room code and all player names | |
| Start round from host | All clients show the same running state | |
| Move each ship | Other devices see movement | |
| Collect crystal | Score increases and shared crystal list changes | |
| Wait 60 seconds | All clients show matching winner or tie | |
| Start next round | Timer and scores reset | |
| Leave / host transfer | Player disappears and new host can start | |
| Different networks (if deployed) | Each device joins actual HTTPS service and synchronizes | |

Record the real results and capture screenshots or the video on your own devices. No fabricated screenshots or demo are provided.
