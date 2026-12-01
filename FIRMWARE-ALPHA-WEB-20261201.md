# CoCube Alpha firmware update

Scope: classic ESP32 CoCube firmware and the independent Alpha site's Boardie VM. Formal websites and Android/iOS are unchanged. No physical robot was flashed.

## Build and package

- Upstream editor/VM source: `c8e7fb88b2c8d1760fa862e93a59427d71bb7404`, VM 427.
- Isolated build worktree: `../../mb_official/smallvm-alpha-firmware-20261201`, commit `e42e07bf35ed0d3f51f8f4a0f3124ab47575a871`.
- Build follows the `cocube` portion of upstream `precompiled/updatePrecompiled.sh`, using `pio run -e cocube` and the six official merge offsets.
- CoCubeSensor remains Registry 1.2.1 (public header and static archive); no private source is copied or published. Arduino-ESP32 ABI remains 2.0.17.
- Assets is explicitly pinned to 1.0.9, the previously validated package. The unconstrained upstream dependency otherwise resolves to 1.0.11 and would replace both data partitions. Both 1.0.9 binaries match the previous release hashes.
- Boardie is rebuilt with its official `buildBoardie.sh`. One extra stable export, `_emscripten_set_main_loop_timing`, lets virtual-serial tests select their scheduler without relying on compressed JavaScript variable names. Normal Boardie timing is unchanged.
- `scripts/package-alpha-firmware.py` verifies chip/version, application bounds, all merged component bytes, unchanged Assets and manifest hashes; copies hardware firmware and Boardie. GP runtime files remain byte-identical.

The application is 1,533,168 bytes and fits the 0x1d8000-byte app0 partition. The all-in-one image is 0x3f0000 bytes. SHA-256: `f0dddd6eacb570fc5e49c1252151dd20289eb1ed7e9c94b3d5acbb423e28ff93`.

Files: `src/mb3-alpha/precompiled/vm_cocube.bin` and dated all-in-one/app0/manifest/README under `src/mb3-alpha/firmware/20261201/`. The all-in-one installer contains preset code and screen resources, as in the official flow.

## Verification

- [x] PlatformIO classic CoCube build and ESP image checksum/digest validation.
- [x] Exact application/data merge hashes, region bounds and prior Assets hashes.
- [x] Real ESP flasher classification and all-in-one offset selection, mocked transport; refused chip prevents writes.
- [x] Actual browser firmware URL bytes and menu selection; canceling port choice no longer reports an error. Genuine serial open errors retain the upstream error path.
- [x] Actual Boardie reports VM 427 and executes a newly added VM primitive.
- [x] Final regression: 66 Node tests and all 17 browser suites pass (21 stages including sync/build/fixtures/Node). Firmware prompt and editor/library screenshots inspected. Report: `artifacts/alpha-firmware-20261201-final/results.json`.
- [x] Deployed only `cocube-microblocks3-alpha` (`mb3-alpha`), deployment `4b7a3d56`, application commit `3ce64a7`. All 68 checked live files match tested dist, including canonical/dated hardware firmware, manifest and both Boardie runners. Live firmware menu, cancellation, VM 427 primitive execution, cold/warm cache reloads pass; live firmware prompt screenshot inspected. Hash report: `artifacts/alpha-firmware-20261201-final/live-assets.json`.

Alpha URL: https://cocube-microblocks3-alpha.pages.dev/

Dated all-in-one: https://cocube-microblocks3-alpha.pages.dev/mb3-alpha/firmware/20261201/vm_cocube_all.bin

Run `npm run test:alpha:web`. Tests record failure logs and final results separately. Hardware flashing, electrical timing and real CoCube movement are not claimed by these browser/VM tests.
