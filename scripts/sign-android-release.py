#!/usr/bin/env python3
"""Sign a release APK using the credential stored in macOS Keychain."""
import argparse
import os
from pathlib import Path
import subprocess
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
SERVICE = "CoCube-Android-release-signing"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    sdk = Path(os.environ.get("ANDROID_SDK_ROOT", str(Path.home() / "Library/Android/sdk")))
    candidates = list((sdk / "build-tools").glob("*/apksigner"))
    if not candidates:
        raise SystemExit("Android SDK apksigner was not found")
    signer = max(candidates, key=lambda p: tuple(int(x) for x in p.parent.name.split(".")))
    folder = ROOT / "android/app/build/outputs/apk/release"
    source = args.input or folder / "app-release-unsigned.apk"
    if not source.exists() and args.input is None:
        source = folder / "app-release.apk"
    if not source.exists():
        raise SystemExit("Build assembleRelease first; no release APK was found")
    date = datetime.now(ZoneInfo("Asia/Shanghai")).strftime("%Y%m%d")
    output = args.output or folder / f"CoCube-ICON-release-{date}-signed.apk"
    if source.resolve() == output.resolve():
        raise SystemExit("Input and output paths must differ")
    secret = subprocess.run(
        ["/usr/bin/security", "find-generic-password", "-a", "cocube", "-s", SERVICE, "-w"],
        capture_output=True, text=True,
    )
    if secret.returncode:
        raise SystemExit("Release credential unavailable. Unlock/allow access to the macOS Keychain.")
    # Password travels only through the signing process's environment, never
    # through command arguments, files, Gradle properties or console output.
    environment = os.environ.copy()
    environment["COCUBE_SIGNING_PASSWORD"] = secret.stdout.rstrip("\n")
    subprocess.run([
        str(signer), "sign", "--ks", str(ROOT.parent / "Android-key/cocube"),
        "--ks-key-alias", "cocube", "--ks-pass", "env:COCUBE_SIGNING_PASSWORD",
        "--key-pass", "env:COCUBE_SIGNING_PASSWORD", "--out", str(output), str(source),
    ], env=environment, check=True)
    environment.pop("COCUBE_SIGNING_PASSWORD", None)
    verified = subprocess.run([str(signer), "verify", "--print-certs", str(output)],
                              capture_output=True, text=True, check=True)
    for line in verified.stdout.splitlines():
        if line.startswith("Signer #1 certificate SHA-256 digest:"):
            print(line)
    print(f"Verified signed release: {output}")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(f"Release signing/verification failed (exit {error.returncode})")
