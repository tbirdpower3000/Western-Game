// Packs the few Kenney pieces the street dressing uses (js/features/dressing.js) into one small glTF binary,
// models/dressing/dressing.glb. Each piece becomes a top-level node named after it; every picture is kept once; the
// unused tangents are dropped. Nothing else is changed (shapes, pictures, colours are Kenney's; the game tints them).
//   node scripts/pack-dressing.cjs <pirate-kit/Models/GLB format> <retro-fantasy-kit/Models/GLB format>
// (the kits are CC0: https://kenney.nl; see models/dressing/CREDITS.txt)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [PIRATE, RETRO] = process.argv.slice(2);
if (!PIRATE || !RETRO) { console.error('usage: node scripts/pack-dressing.cjs <pirate GLB folder> <retro-fantasy GLB folder>'); process.exit(2); }
const PIECES = [ // [folder, file, name in the pack]
  [PIRATE, 'barrel', 'barrel'], [PIRATE, 'crate', 'crate'], [PIRATE, 'crate-bottles', 'crateBottles'], [PIRATE, 'chest', 'chest'],
  [PIRATE, 'bottle', 'bottle'], [PIRATE, 'cannon', 'cannon'], [PIRATE, 'tool-shovel', 'shovel'], [PIRATE, 'platform-planks', 'planks'],
  [PIRATE, 'rocks-sand-a', 'rocksA'], [PIRATE, 'rocks-sand-b', 'rocksB'],
  [RETRO, 'detail-barrel', 'smallBarrel'], [RETRO, 'detail-crate', 'smallCrate'], [RETRO, 'detail-crate-ropes', 'roped'],
  [RETRO, 'fence-wood', 'fence'], [RETRO, 'pulley-crate', 'hoist'], [RETRO, 'ladder', 'ladder'],
];
const out = { asset: { version: '2.0', generator: 'scripts/pack-dressing.cjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
const chunks = []; let offset = 0;
const addBytes = (buf, target) => { while (offset % 4) { chunks.push(Buffer.alloc(1)); offset++; } out.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); offset += buf.length; return out.bufferViews.length - 1; };
const imageIdx = new Map(), matIdx = new Map(), samplerIdx = new Map();
for (const [dir, file, name] of PIECES) {
  const b = fs.readFileSync(path.join(dir, file + '.glb')), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), bin = b.slice(20 + jl + 8);
  const sampler = (si) => { const s = JSON.stringify(j.samplers && j.samplers[si] || {}); if (!samplerIdx.has(s)) { samplerIdx.set(s, out.samplers.length); out.samplers.push(JSON.parse(s)); } return samplerIdx.get(s); };
  const material = (mi) => { const m = JSON.parse(JSON.stringify(j.materials[mi])), pbr = m.pbrMetallicRoughness || {};
    if (pbr.baseColorTexture) { const t = j.textures[pbr.baseColorTexture.index], im = j.images[t.source], bytes = im.uri ? fs.readFileSync(path.join(dir, decodeURIComponent(im.uri))) : (() => { const bv = j.bufferViews[im.bufferView]; return bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); })(), h = crypto.createHash('sha1').update(bytes).digest('hex');
      if (!imageIdx.has(h)) { const v = addBytes(bytes); out.images.push({ bufferView: v, mimeType: im.mimeType || 'image/png', name: im.name || file }); out.textures.push({ source: out.images.length - 1, sampler: sampler(t.sampler) }); imageIdx.set(h, out.textures.length - 1); }
      pbr.baseColorTexture = { index: imageIdx.get(h) }; if (j.materials[mi].pbrMetallicRoughness.baseColorTexture.texCoord) pbr.baseColorTexture.texCoord = j.materials[mi].pbrMetallicRoughness.baseColorTexture.texCoord; }
    delete m.extensions; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; delete m.metallicRoughnessTexture; pbr.metallicFactor = 0; pbr.roughnessFactor = 1; m.pbrMetallicRoughness = pbr;
    const k = JSON.stringify(m); if (!matIdx.has(k)) { matIdx.set(k, out.materials.length); out.materials.push(m); } return matIdx.get(k); };
  const accessor = (ai) => { const a = j.accessors[ai], bv = j.bufferViews[a.bufferView]; if (bv.byteStride && bv.byteStride !== { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] * ({ 5126: 4, 5123: 2, 5125: 4 }[a.componentType])) throw new Error('interleaved ' + file);
    const len = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type] * { 5126: 4, 5123: 2, 5125: 4, 5121: 1 }[a.componentType], s = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const v = addBytes(bin.slice(s, s + len), a.type === 'SCALAR' ? 34963 : 34962); const n = { bufferView: v, componentType: a.componentType, count: a.count, type: a.type }; if (a.min) { n.min = a.min; n.max = a.max; } out.accessors.push(n); return out.accessors.length - 1; };
  const meshIdx = j.meshes.map((m) => { out.meshes.push({ name: m.name || name, primitives: m.primitives.map((p) => ({ attributes: { POSITION: accessor(p.attributes.POSITION), NORMAL: accessor(p.attributes.NORMAL), TEXCOORD_0: accessor(p.attributes.TEXCOORD_0) }, indices: accessor(p.indices), material: material(p.material) })) }); return out.meshes.length - 1; });
  const base = out.nodes.length; // nodes of this file, then a wrapper named for the piece
  j.nodes.forEach((n) => { const c = { ...n }; if (c.mesh != null) c.mesh = meshIdx[c.mesh]; if (c.children) c.children = c.children.map((x) => x + base); out.nodes.push(c); });
  const roots = j.scenes[j.scene || 0].nodes.map((x) => x + base); out.nodes.push({ name, children: roots }); out.scenes[0].nodes.push(out.nodes.length - 1);
}
if (!out.samplers.length) delete out.samplers;
out.buffers[0].byteLength = offset; while (offset % 4) { chunks.push(Buffer.alloc(1)); offset++; } out.buffers[0].byteLength = offset;
const bin = Buffer.concat(chunks); let js = Buffer.from(JSON.stringify(out)); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const h1 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.write('JSON', 4); const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.write('BIN\0', 4);
const dest = path.join(__dirname, '../models/dressing'); fs.mkdirSync(dest, { recursive: true });
fs.writeFileSync(path.join(dest, 'dressing.glb'), Buffer.concat([head, h1, js, h2, bin]));
console.log('wrote models/dressing/dressing.glb', 12 + 16 + js.length + bin.length, 'bytes;', out.nodes.length, 'nodes', out.meshes.length, 'meshes', out.materials.length, 'materials', out.images.length, 'pictures');
