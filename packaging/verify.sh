#!/usr/bin/env bash
# Requires 7-Zip, msitools and GNU binutils.
set -eu
cd "$(dirname "$0")/../out"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
file VANT.exe *Setup*.exe *.msi
objdump -p VANT.exe | awk '/DLL Name:/{print $3}' | sort -fu
"${SEVENZIP:-7z}" x -tNsis -y "-o$stage/setup" *Setup*.exe > /dev/null
msiextract -C "$stage/msi" *.msi > /dev/null
unzip -qq *Portable*.zip -d "$stage/zip"
for folder in setup msi zip; do
  for f in VANT.exe WebView2Loader.dll; do
    cmp "$f" "$(find "$stage/$folder" -name "$f" -print -quit)"
  done
  echo "$folder verified"
done
msiinfo export *.msi LaunchCondition
