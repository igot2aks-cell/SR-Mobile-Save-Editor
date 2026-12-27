#!/usr/bin/env python3
"""Recover the three untracked UI resource trees from the owner's original APK."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

ORIGINAL = 'e7e515cd9edbbf9b1522f4a20145b049ff99ee53d90a771828d2ca9fe434d5b1'
ROOT = Path(__file__).resolve().parents[1] / 'app/src/main/assets'
GROUPS = ('fonts', 'game-icons', 'interface-icons')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('apk', type=Path)
parser.add_argument('--check', action='store_true', help='verify existing resources only')
args = parser.parse_args()
if sha256(args.apk.read_bytes()).hexdigest() != ORIGINAL:
    raise SystemExit('Expected the original SRML-World-0.3.2.apk from SRML-World-Lite.zip')
with ZipFile(args.apk) as archive:
    count = 0
    missing = []
    for group in GROUPS:
        files = [z for z in archive.infolist() if z.filename.startswith('assets/'+group+'/') and not z.is_dir()]
        if not files:
            raise SystemExit('Missing resource group '+group)
        for z in files:
            path = ROOT / z.filename[len('assets/'):]
            if ROOT not in path.resolve().parents:
                raise SystemExit('Unexpected path '+str(path))
            if path.exists():
                if path.read_bytes() != archive.read(z):
                    raise SystemExit('Local changes preserved in '+str(path))
            else:
                missing.append((z,path))
            count += 1
    if missing and args.check:
        raise SystemExit('Missing resources: '+str(len(missing)))
    for z,path in missing:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as f:
            f.write(archive.read(z))
print('PASS',count,'resources,',len(missing),'restored')
