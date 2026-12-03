#!/usr/bin/env node
// Takes the pictures (textures) out of .glb model files into one shared folder, each saved once under a name made from
// its contents, and points the models at them. Why: Copper Creek's characters are built from one kit, so the same
// clothing and skin pictures were inside every character file (17.9 MB of 34.9 MB was copies). Kept apart, a browser
// downloads each picture once and reuses it for every character; the models and how they look do not change.
//   node scripts/split-glb-textures.cjs <shared texture folder> <model.glb> [more.glb ...]
//   e.g. node scripts/split-glb-textures.cjs apps/frontier/models/tex apps/frontier/models/cowboy.glb apps/frontier/models/people/*.glb
// A model with no embedded pictures is left as it is. Run it again after replacing a model with a new export.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [texDir, ...models] = process.argv.slice(2);
if (!texDir || !models.length) { console.log('usage: node scripts/split-glb-textures.cjs <texture folder> <model.glb> [...]'); process.exit(2); }
fs.mkdirSync(texDir, { recursive: true });
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/ktx2': '.ktx2' };
const pad4 = (n) => (n + 3) & ~3;
let before = 0, after = 0; const written = new Set();

for (const file of models) {
  const glb = fs.readFileSync(file);
  if (glb.readUInt32LE(0) !== 0x46546c67) { console.log('skip (not a .glb): ' + file); continue; }
  const jsonLen = glb.readUInt32LE(12), json = JSON.parse(glb.slice(20, 20 + jsonLen).toString('utf8'));
  const binHead = 20 + jsonLen, bin = glb.length > binHead ? glb.slice(binHead + 8, binHead + 8 + glb.readUInt32LE(binHead)) : Buffer.alloc(0);
  const views = json.bufferViews || [], images = json.images || [];
  const imageViews = new Set(images.filter((im) => im.bufferView != null).map((im) => im.bufferView));
  if (!imageViews.size) { console.log('no embedded pictures: ' + file); continue; }
  // a view used for a picture must not also be used by anything else (accessors): then it is safe to drop
  const usedElsewhere = new Set(); (json.accessors || []).forEach((a) => { if (a.bufferView != null) usedElsewhere.add(a.bufferView); if (a.sparse) { usedElsewhere.add(a.sparse.indices.bufferView); usedElsewhere.add(a.sparse.values.bufferView); } });
  for (const v of imageViews) if (usedElsewhere.has(v)) throw new Error(file + ': a picture shares its data with geometry; not changed');
  // 1. each picture to the shared folder, named by its contents
  const rel = path.relative(path.dirname(file), texDir).split(path.sep).join('/');
  for (const im of images) {
    if (im.bufferView == null) continue;
    const v = views[im.bufferView], data = bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    const name = crypto.createHash('sha1').update(data).digest('hex').slice(0, 16) + (EXT[im.mimeType] || '.bin');
    const out = path.join(texDir, name); if (!fs.existsSync(out)) { fs.writeFileSync(out, data); written.add(name); }
    im.uri = (rel ? rel + '/' : '') + name; delete im.bufferView; delete im.mimeType;
  }
  // 2. the binary part again without the pictures; every remaining view renumbered and moved
  const keep = views.map((v, i) => i).filter((i) => !imageViews.has(i)), newIndex = new Map(keep.map((old, n) => [old, n]));
  const parts = []; let off = 0;
  const newViews = keep.map((i) => { const v = { ...views[i] }, d = bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); const at = pad4(off); if (at > off) parts.push(Buffer.alloc(at - off)); parts.push(d); v.byteOffset = at; off = at + d.length; return v; });
  (json.accessors || []).forEach((a) => { if (a.bufferView != null) a.bufferView = newIndex.get(a.bufferView); if (a.sparse) { a.sparse.indices.bufferView = newIndex.get(a.sparse.indices.bufferView); a.sparse.values.bufferView = newIndex.get(a.sparse.values.bufferView); } });
  json.bufferViews = newViews; const newBin = Buffer.concat(parts.concat(Buffer.alloc(pad4(off) - off)));
  json.buffers = [{ byteLength: newBin.length }];
  // 3. write the .glb: header, JSON chunk (padded with spaces), BIN chunk (padded with zeros)
  let js = Buffer.from(JSON.stringify(json), 'utf8'); js = Buffer.concat([js, Buffer.alloc(pad4(js.length) - js.length, 0x20)]);
  const total = 12 + 8 + js.length + 8 + newBin.length, head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  fs.writeFileSync(file, Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(newBin.length, 0x004e4942), newBin]));
  before += glb.length; after += total;
  console.log(`${file}: ${(glb.length / 1e6).toFixed(2)} MB -> ${(total / 1e6).toFixed(2)} MB (${images.length} pictures now in ${texDir})`);
}
const texBytes = fs.readdirSync(texDir).reduce((a, f) => a + fs.statSync(path.join(texDir, f)).size, 0);
console.log(`models ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB, plus ${(texBytes / 1e6).toFixed(1)} MB of shared pictures (${written.size} new files)`);
