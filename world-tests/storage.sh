#!/usr/bin/env bash
set -euo pipefail
java_dir=app/src/main/java/com/srmlmobile/saveeditor
out="$(mktemp -d)"
trap 'find "$out" -depth -delete' EXIT
javac -encoding UTF-8 -d "$out" "$java_dir"/{WorldArchive,ShizukuFileAccess,BackupVault,BackupCatalog}.java \
  world-tests/transport/{android/content/Context,rikka/shizuku/Shizuku}.java \
  world-tests/{ArchiveCheck,StorageCheck,EditCheck}.java
java -cp "$out" com.srmlmobile.saveeditor.ArchiveCheck "$@"
node world-tests/interoperability.js "$out" "$@"
java -cp "$out" com.srmlmobile.saveeditor.StorageCheck "$@"
