#!/usr/bin/env bash
set -euo pipefail

# Portable simulator-core build.  Outputs are deliberately placed below
# simulator/build (or SIMULATOR_BUILD_DIR), never beside the shared sources.
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/.." && pwd)
out=${SIMULATOR_BUILD_DIR:-"$root/build"}
cc=${CC:-cc}
clang=${CLANG:-clang-14}
wasm_ld=${WASM_LD:-wasm-ld}
mkdir -p "$out"
work=$(mktemp -d "${TMPDIR:-/tmp}/anytone878-core.XXXXXX")
trap 'rm -rf "$work"' EXIT

python3 "$here/generate.py" --output "$work/menu.inc"
cmp "$work/menu.inc" "$here/menu.inc" || {
  echo 'Stale menu.inc. Run python3 firmware/generate.py and review the menu changes.' >&2
  exit 1
}
cp "$here/ui.c" "$here/ui.h" "$work/"
cp "$here/test.c" "$work/"

"$cc" -std=c11 -O2 -Wall -Wextra -Werror -I"$work" \
  "$work/test.c" "$work/ui.c" -o "$work/test-ui"
"$work/test-ui"

opts=(-target wasm32 -std=c11 -Os -Wall -Wextra -Werror -ffreestanding \
  -fno-builtin -fomit-frame-pointer -nostdlib -fno-common -fno-pic \
  -fno-unwind-tables -fno-asynchronous-unwind-tables)
"$clang" "${opts[@]}" -I"$work" -c "$work/ui.c" -o "$work/ui.wasm.o"
"$wasm_ld" --no-entry --export-all -o "$out/ui.wasm" "$work/ui.wasm.o"
echo "PASS simulator core build: $out/ui.wasm"
