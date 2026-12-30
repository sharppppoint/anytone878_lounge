'use strict';

/*
 * Build the local simulator page from source modules and the portable C UI
 * core.  The page and WASM are generated artifacts: keep them outside the
 * tracked source tree (or remove them before committing).
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');

const root = __dirname;
const read = file => fs.readFileSync(file, 'utf8');
const exists = file => fs.existsSync(file);

function option(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : undefined;
}

function executable(candidates) {
  for (const candidate of candidates) {
    const r = cp.spawnSync(candidate, ['--version'], { stdio: 'ignore', windowsHide: true });
    if (!r.error && r.status === 0) return candidate;
  }
  return undefined;
}

function run(command, args) {
  const r = cp.spawnSync(command, args, { cwd: root, stdio: 'inherit', windowsHide: true });
  if (r.error) throw new Error(`${command} could not be started: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${command} exited with status ${r.status}`);
}

function compileWasm() {
  const clang = process.env.CLANG || executable(process.platform === 'win32'
    ? ['clang-14.exe', 'clang.exe', 'clang-14', 'clang']
    : ['clang-14', 'clang']);
  const wasmLd = process.env.WASM_LD || executable(process.platform === 'win32'
    ? ['wasm-ld.exe', 'wasm-ld-14.exe', 'wasm-ld', 'wasm-ld-14']
    : ['wasm-ld', 'wasm-ld-14']);
  if (!clang || !wasmLd) {
    throw new Error('WASM build needs clang-14 (or clang) and wasm-ld on PATH; use --wasm with a locally built ui.wasm to skip compilation');
  }

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'anytone878-simulator-'));
  const object = path.join(temp, 'ui.wasm.o');
  const wasm = path.join(temp, 'ui.wasm');
  const opts = [
    '--target=wasm32', '-std=c11', '-Os', '-Wall', '-Wextra', '-Werror',
    '-ffreestanding', '-fno-builtin', '-fomit-frame-pointer', '-nostdlib',
    '-fno-common', '-fno-pic', '-fno-unwind-tables', '-fno-asynchronous-unwind-tables'
  ];
  try {
    run(clang, [...opts, '-c', path.join('firmware', 'ui.c'), '-o', object]);
    run(wasmLd, ['--no-entry', '--export-all', '-o', wasm, object]);
    return { wasm, cleanup: () => fs.rmSync(temp, { recursive: true, force: true }) };
  } catch (error) {
    fs.rmSync(temp, { recursive: true, force: true });
    throw error;
  }
}

const suppliedWasm = option('--wasm') || process.env.SIMULATOR_WASM;
const checkedInWasm = path.join(root, 'firmware', 'ui.wasm');
let build = null;
let wasmPath = suppliedWasm ? path.resolve(suppliedWasm) : (exists(checkedInWasm) ? checkedInWasm : undefined);
if (!wasmPath) {
  build = compileWasm();
  wasmPath = build.wasm;
}

try {
  const wasm = fs.readFileSync(wasmPath);
  const core = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
  const menu = JSON.parse(read(path.join(root, 'firmware', 'menu.json')));
  for (let flags = 0; flags < 64; flags++) {
    const visible = menu.filter(row => (row[5] & flags) === row[5]);
    if (core.ui_count(flags) !== visible.length) throw new Error(`menu count for flags ${flags}`);
    for (let i = 0; i < visible.length; i++) {
      const [id, key, name, , slot] = visible[i];
      if (core.ui_item(flags, i) !== id || core.ui_stock_slot(id) !== slot) {
        throw new Error(`menu order ${key}`);
      }
      const bytes = new Uint8Array(core.memory.buffer, core.ui_title(id), 17);
      const end = bytes.indexOf(0);
      const decoded = new TextDecoder('gbk').decode(bytes.subarray(0, end < 0 ? bytes.length : end));
      if (decoded !== name) throw new Error(`menu title ${key}`);
    }
  }

  let html = read(path.join(root, 'template.html'));
  const modules = {
    CSS: 'extra.css', POSITION: 'position.js', SCOPE: 'scope.js', SNAKE: 'snake.js',
    APP: 'app.js', APRS: 'aprs.js', MIRROR: 'mirror.js', STOCK: 'stock.js',
    PACKETS: 'packets.js', SCANNING: 'scanning.js', CONTROL: 'controls.js', VESSELS: 'vessels.js'
  };
  for (const [marker, file] of Object.entries(modules)) {
    const token = `/*${marker}*/`;
    if (!html.includes(token)) throw new Error(`missing insertion point ${token}`);
    html = html.replace(token, () => read(path.join(root, file)));
  }
  html = html.replaceAll('WASM_BASE64', wasm.toString('base64')).replaceAll('MENU_DATA', JSON.stringify(menu));
  // Parse the browser script here so syntax errors fail before an artifact is written.
  const script = html.split('<script>')[1].split('</script>')[0];
  new Function(script); // eslint-disable-line no-new-func

  const output = path.resolve(option('--out') || process.env.SIMULATOR_HTML || path.join(root, 'build', 'Kitchen-878.html'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, html);
  console.log(`PASS simulator build: ${output} (${html.length} bytes)`);
} finally {
  if (build) build.cleanup();
}
