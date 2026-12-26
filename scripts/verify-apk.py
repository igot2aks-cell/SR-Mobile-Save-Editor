#!/usr/bin/env python3
"""Check Android identity, signature, release sequence, bundled modules and private files."""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
LEGACY = "com.srmlmobile.saveeditor.world32"
LEGACY_CERT = "6b120c1239d39651375d963da5211bd6afb95196dc5cffffac30d9910a40eb0e"


def require(condition, reason):
    if not condition:
        raise SystemExit(reason)


def read_apk(path):
    def tool(*args):
        return subprocess.check_output([*args, str(path)], text=True)
    certs = tool("apksigner", "verify", "--verbose", "--print-certs")
    fingerprints = re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([\da-f]{64})$", certs, re.M)
    require(len(fingerprints) == 1, "Expected one signer")
    info = tool("aapt", "dump", "badging")
    identity = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", info)
    require(identity and "application-debuggable" not in info, "Missing identity or debuggable APK")
    require("launchable-activity: name='com.srmlmobile.saveeditor.WorldActivity'" in info, "Wrong launcher")
    require("sdkVersion:'24'" in info and "targetSdkVersion:'35'" in info, "Unexpected SDK")
    package, code, version = identity.groups()
    print(f"{package} {version} ({code})\nCertificate SHA-256 {fingerprints[0]}\nAPK SHA-256 {hashlib.sha256(path.read_bytes()).hexdigest()}")
    return package, int(code), version, fingerprints[0]


def check_contents(path):
    with zipfile.ZipFile(path) as z:
        require(z.testzip() is None, "Damaged APK")
        for entry in z.namelist():
            name = Path(entry).name.lower()
            require(not (name in {"profile", "settings", "gamesave-sav"} or
                    re.match(r"\d{14}-", name) or name.endswith((".sav",".keystore",".jks",".p12",".pem",".srml"))),
                    "Private file in APK")
        for file in (ROOT / "app/src/main/assets/world").iterdir():
            if file.is_file():
                require(z.read("assets/world/"+file.name) == file.read_bytes(), "Outdated module "+file.name)
        for folder in ("fonts", "game-icons", "interface-icons"):
            require(any(k.startswith("assets/"+folder+"/") for k in z.namelist()), "Missing UI resources: "+folder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("apk", type=Path)
    parser.add_argument("--previous", type=Path, help="APK installed before this update")
    parser.add_argument("--test-only", action="store_true", help="Allow a non-distributable debug key")
    args = parser.parse_args()
    package, code, version, cert = read_apk(args.apk)
    build = (ROOT / "app/build.gradle").read_text()
    require(f"applicationId '{package}'" in build and f"def worldCode = {code}\n" in build
            and f"def worldVersion = '{version}'" in build and code > 11, "Version mismatch")
    if args.previous:
        old_package, old_code, _, old_cert = read_apk(args.previous)
        require(old_package == package and old_cert == cert and code > old_code,
                "Not a compatible update. Keep the existing installation.")
    if not args.test_only:
        pin = LEGACY_CERT if package == LEGACY else (ROOT / "signing-certificate.sha256").read_text().strip()
        require(cert == pin, "Wrong signing key. Do not distribute this APK.")
    check_contents(args.apk)
    print("PASS " + ("local test build only" if args.test_only else "release certificate and package"))
