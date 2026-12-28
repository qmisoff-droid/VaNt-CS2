#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
dest=out
src=src-tauri/target/x86_64-pc-windows-gnu/release
mkdir -p "$dest"
cp "$src/vant.exe" "$dest/VANT.exe"
cp "$src/WebView2Loader.dll" packaging/installer.* src-tauri/icons/icon.ico "$dest"
cat public/licenses/*.txt > "$dest/NOTICE.txt"
cd "$dest"
makensis -V2 installer.nsi
zip -q -j VANT-1.0.0-RC1-Portable-x64.zip VANT.exe WebView2Loader.dll NOTICE.txt
wixl -a x64 -o VANT-1.0.0-RC1-x64.msi installer.wxs
