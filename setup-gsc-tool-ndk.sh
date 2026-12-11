#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="app/src/main/cpp/third_party/gsc-tool"

if [ -d "$TARGET_DIR/.git" ]; then
  echo "xensik/gsc-tool ya está clonado en $TARGET_DIR"
  exit 0
fi

mkdir -p "$(dirname "$TARGET_DIR")"
git clone --depth 1 https://github.com/xensik/gsc-tool.git "$TARGET_DIR"
echo "Listo: xensik/gsc-tool listo para compilar con Android NDK."
