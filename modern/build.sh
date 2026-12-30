#!/usr/bin/env bash
# Offline only. Keep all changes to the Kitchen builder in a disposable copy.
set -euo pipefail
export dest="$(cd "$(dirname "$0")/.." && pwd)"
cd "$dest"
venv="$(realpath "${KITCHEN_VENV:-.venv}")"
fonts="$(realpath "${MODERN_FONTS:-.local/fonts}")"
test -x "$venv/bin/python" || { echo "Missing Kitchen Python environment" >&2; exit 1; }
test -s "$fonts/cjk.h" && test -s "$fonts/type.h" || { echo "Generate both fonts first" >&2; exit 1; }
mkdir -p out
exec 9>out/modern.lock
flock -n 9 || { echo "Another build is active" >&2; exit 1; }
r="$(mktemp -d)"
trap 'rm -rf -- "$r"' EXIT
export m="$r/result" MODERN_CAPTURE="$r/result/logs"
mkdir -p "$MODERN_CAPTURE" "$r/firmware" "$r/work" "$r/out"
cp -r annotations patches tools "$r/"
cp firmware/D878UV{,II}_V4.00_20250725.{CDD,CDI,spi} "$r/firmware/"
ln -s "$venv" "$r/.venv"
mod="$r/patches/mods/modern"
mkdir "$mod"
cp modern/src/{font03.h,menu03.h,modern.c,mod.py} "$fonts"/{cjk.h,type.h} simulator/firmware/{ui.c,ui.h,menu.inc,menu.json} "$mod/"
cd "$r"
run() { .venv/bin/python -I -u "$dest/modern/$1.py" "${@:2}"; }
run setup
run verify > "$m/logs/build.log" 2>&1 || { tail -40 "$m/logs/build.log"; exit 1; }
tail -2 "$m/logs/build.log"
for test in integrate menutest fulltest; do
    run "$test" | tee "$m/logs/$test.log"
done
if [[ -n "${MODERN_REPLAY:-}" ]]; then
    args=(RC2)
    if [[ -n "${MODERN_RC1:-}" ]]; then args=(RC1 RC2); fi
    run replay "${args[@]}" | tee "$m/logs/replay.log"
fi
cd "$dest"
# Save the previous result only when the new candidate passed all checks.
if [[ -e out/modern ]]; then mv out/modern "out/modern-$(date +%Y%m%d-%H%M%S)-$$"; fi
cp -r "$m" out/modern
echo "Verified candidate in out/modern/candidate"
