# CoCube Alpha firmware — VM 427

Built 2026-12-01 from upstream `c8e7fb88b2c8d1760fa862e93a59427d71bb7404`, using the official classic CoCube PlatformIO target and all-in-one merge layout. Build commit: `e42e07bf35ed0d3f51f8f4a0f3124ab47575a871`.

- Hardware: classic ESP32 CoCube, 4 MB Flash; not CoCube-S3 or other boards.
- VM 427, CoCubeSensor 1.2.1, Arduino-ESP32 2.0.17.
- CoCube-Assets stays at the previously validated 1.0.9. Both data partitions match their previous hashes.
- `vm_cocube_all.bin` is the normal all-in-one installer, written at offset 0. `vm_cocube_app0.bin` is the application-only artifact at offset 0x10000, for tooling that explicitly handles the existing bootloader and partition layout.
- The normal all-in-one install contains the preset code and screen resources. Export work you wish to keep before reinstalling firmware.
- The Alpha editor's Settings → update firmware on board → CoCube uses `/mb3-alpha/precompiled/vm_cocube.bin`, identical to the dated all-in-one image.

The official build, ESP image checksum/digest, partition bounds and all six merged component hashes were verified. Browser tests cover the downloadable image, chip identification, offset selection and cancellation. Boardie is also VM 427 and is tested by executing its actual WASM. No physical robot was flashed or electrically validated in this release preparation.

This release is only for https://cocube-microblocks3-alpha.pages.dev/ . Formal CoCube websites and native apps are unchanged. Full hashes and build provenance are in `manifest.json`.
