import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extRoot = path.resolve(__dirname, '..');
const distDir = path.join(extRoot, 'dist');
const iframeDir = path.join(extRoot, 'iframe');
const imagesDir = path.join(extRoot, 'images');

fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(imagesDir, { recursive: true });

// Generate a clean minimal 64x64 teal/slate PNG icon (valid PNG with CRC32 + zlib IDAT)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createLogoPng(filePath) {
  const w = 64;
  const h = 64;
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * 4);
    raw[row] = 0; // filter None
    for (let x = 0; x < w; x++) {
      const p = row + 1 + x * 4;
      // Draw a dark slate badge with cyan serpentine wave glyph
      const isBorder = x < 3 || x >= w - 3 || y < 3 || y >= h - 3;
      const waveY = 32 + Math.round(14 * Math.sin((x - 8) * 0.35));
      const isWave = x >= 10 && x <= 54 && Math.abs(y - waveY) <= 2;
      if (isWave) {
        raw[p] = 34; raw[p + 1] = 211; raw[p + 2] = 238; raw[p + 3] = 255;
      } else if (isBorder) {
        raw[p] = 14; raw[p + 1] = 165; raw[p + 2] = 233; raw[p + 3] = 255;
      } else {
        raw[p] = 15; raw[p + 1] = 23; raw[p + 2] = 42; raw[p + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// Pure-Node ZIP creator for packaging valid .eext archives cross-platform
function writeZip(zipPath, entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name.replace(/\\/g, '/'), 'utf8');
    const comp = zlib.deflateRawSync(data);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, nameBuf, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(zipPath, Buffer.concat([...localParts, centralBuf, eocd]));
}

async function run() {
  createLogoPng(path.join(imagesDir, 'logo.png'));

  // 1. Bundle extension host script (CommonJS / IIFE compatible with JLCEDA Pro)
  await esbuild.build({
    entryPoints: [path.join(extRoot, 'src', 'index.ts')],
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    outfile: path.join(distDir, 'index.js'),
  });

  // 2. Bundle iframe panel app (includes full @jlc-ddr-tuner/core!)
  await esbuild.build({
    entryPoints: [path.join(extRoot, 'src', 'panelApp.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    outfile: path.join(iframeDir, 'panel.bundle.js'),
  });

  console.log('✓ Built extension host (dist/index.js) and iframe bundle (iframe/panel.bundle.js)');

  if (process.argv.includes('--pack')) {
    const eextPath = path.join(distDir, 'jlc-ddr-tuner.eext');
    const filesToPack = [
      'extension.json',
      'dist/index.js',
      'iframe/panel.html',
      'iframe/panel.bundle.js',
      'images/logo.png',
    ];
    const entries = filesToPack.map((rel) => ({
      name: rel,
      data: fs.readFileSync(path.join(extRoot, rel)),
    }));
    writeZip(eextPath, entries);
    console.log(`✓ Packaged JLCEDA Pro extension: ${eextPath} (${fs.statSync(eextPath).size} bytes)`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
