# AI feedback — 2026-11-04

Scope: MicroBlocks 3 experimental Web only. No positioning-loss issue; no changes to production apps, sites, NLD or firmware.

- [x] Reproduce language changes with the real Boardie VM and live bridge; restore background service safely.
- [x] Handle BLE disconnect during connection setup and writes; clean listeners and pending I/O.
- [x] Exercise the reported no-wait display loop; improve AI loop scheduling without changing ordinary loops.
- [x] Stop camera/worker and remove transient output when switching to ICON; test switching back.
- [x] Suppress automatic upgrade prompts for compatible CoCube firmware; retain manual upgrade and incompatibility checks.
- [x] Verify LED Display and 8 Bit Graphics dependencies in the built site.
- [x] Embed calibrated maze, racing and football maps with custom import preserved.
- [x] Move hand/body detection into their groups and add translated section labels.
- [x] Add AI event hats with defined triggering behavior, retaining reporters.
- [x] Run VM, transport, camera/model and UI tests; inspect screenshots at desktop and mobile sizes.
- [x] Deploy only the verified experimental site and verify deployed assets.

Hardware disconnect results must be distinguished from Boardie and transport simulations; do not claim physical USB/BLE verification without a connected robot.

Verified: 27 focused Node tests; 4 modes × 3 real-VM examples; six edge hats and no-wait loop/lease/language regression; real hand/body and expanded four-model inference; browser camera pipeline with VM; desktop/landscape/portrait screenshots and touch UI. Hardware not connected.

Deployment: https://cocube-microblocks3-alpha.pages.dev/ (https://f206f12c.cocube-microblocks3-alpha.pages.dev/), code commit `60182a0`. Online four-viewport UI/dependency/map/hat/ICON smoke test passed; deployed HTML and JS SHA-256 match local build. Additional v392 USB protocol simulation and 20-reconnect/scan-cancel transport stress passed.
