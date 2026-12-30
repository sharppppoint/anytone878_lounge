# AnyTone 878 Kitchen simulator (Modern 03)

This directory is the portable source for the Modern 03 simulator UI.  It is
an offline browser simulation only: it does not open a serial/USB device, send
RF, or produce a flashable radio image.  The C files under `firmware/` contain
the shared, side-effect-free menu/event core used by the simulator and the
RC2 firmware integration.

[中文操作手册](../docs/modern/simulator.md)

## Build

Requirements:

- Node.js 18 or newer;
- Python 3.10+ for `firmware/generate.py`;
- a C compiler for the host unit test;
- clang 14 (or compatible clang) and `wasm-ld` for the WebAssembly core;
- Playwright plus its Chromium browser only when running browser tests.

From this directory:

```sh
bash firmware/compile.sh
node build.cjs --wasm build/ui.wasm --out build/Kitchen-878.html
```

`build.cjs` can also compile a temporary WASM object itself when clang and
`wasm-ld` are on `PATH`; `CLANG`, `WASM_LD`, `SIMULATOR_WASM`, and
`SIMULATOR_HTML` may be used to select tools or paths.  The generated HTML,
WASM, and test screenshots belong under `build/` and are not source files.

## Tests

The core tests need no device, network, or private snapshot:

```sh
node tests/position-test.cjs
node tests/verify-ui.cjs
```

After building the page, install the normal Playwright package and browser:

```sh
npm install --save-dev playwright
npx playwright install chromium
SIMULATOR_HTML=build/Kitchen-878.html npm run test:browser
SIMULATOR_HTML=build/Kitchen-878.html npm run test:browser:more
SIMULATOR_HTML=build/Kitchen-878.html npm run test:browser:acceptance
```

On Windows PowerShell, set the page once with
`$env:SIMULATOR_HTML='build/Kitchen-878.html'` and then run the same npm
commands.  If Playwright's bundled browser is not installed, set
`$env:CHROMIUM_PATH` to an installed Chromium/Chrome executable. Browser
artifacts go to `build/test-artifacts/`.

The four files `firmware/ui.c`, `firmware/ui.h`, `firmware/menu.json`, and
`firmware/menu.inc` are the shared kernel inputs.  Keep them byte-for-byte
aligned with the firmware integration until the next deliberate kernel
change.
