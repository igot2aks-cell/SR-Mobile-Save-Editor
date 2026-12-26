#!/usr/bin/env bash
set -euo pipefail
java_dir=app/src/main/java/com/srmlmobile/saveeditor
out="$(mktemp -d)"
trap 'find "$out" -depth -delete' EXIT
javac -encoding UTF-8 -d "$out" "$java_dir"/{WorldArchive,ShizukuFileAccess}.java \
  world-tests/transport/{android/content/Context,rikka/shizuku/Shizuku}.java \
  world-tests/{ArchiveCheck,StorageCheck}.java
java -cp "$out" com.srmlmobile.saveeditor.ArchiveCheck "$@"
java -cp "$out" com.srmlmobile.saveeditor.StorageCheck "$@"
