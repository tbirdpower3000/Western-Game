// Packs chosen Kenney GLBs into one GLB: each piece one node + one mesh, its node transforms baked, set on its foot at the
// middle (x, z) and scaled to metres; primitives of one material merged; only POSITION, NORMAL, indices kept; materials
// renamed to a small set and tinted to the town's palette (models/office/CREDITS.txt).
//   node scripts/pack-office.cjs models/office/office.glb <folder holding the unpacked Kenney kits (furniture-kit/...)>
const fs = require('fs'), path = require('path');
const K = process.argv[3], FK = path.join(K, 'furniture-kit/Models/GLTF format');
// [piece name, source file, scale]
const PIECES = [
  ['desk', path.join(FK, 'desk.glb'), 2], ['chair', path.join(FK, 'chair.glb'), 2], ['bookcase', path.join(FK, 'bookcaseOpen.glb'), 2],
  ['books', path.join(FK, 'books.glb'), 2], ['sideTable', path.join(FK, 'sideTableDrawers.glb'), 2], ['coatRack', path.join(FK, 'coatRackStanding.glb'), 2.2],
  ['rug', path.join(FK, 'rugRectangle.glb'), 1.8], ['paneling', path.join(FK, 'paneling.glb'), 2], ['bench', path.join(FK, 'bench.glb'), 2],
];
// the town's palette: weathered, warm wood; dark iron; faded cloth
const lin = (h) => [h >> 16, (h >> 8) & 255, h & 255].map((v) => { v /= 255; return +(v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)).toFixed(4); }); /* (sRGB to the linear colours glTF stores) */
const MAT = { wood: ['wood', lin(0x5e4330)], woodDark: ['woodDark', lin(0x3e2a1c)], _defaultMat: ['woodDark', lin(0x3e2a1c)],
  metal: ['iron', lin(0x2e2c2a)], metalDark: ['iron', lin(0x2e2c2a)], metalMedium: ['iron', lin(0x2e2c2a)],
  carpet: ['cloth', lin(0x5e2620)], carpetDarker: ['clothDark', lin(0x3c2418)], carpetWhite: ['paper', lin(0xc8b48a)],
  plant: ['clothGreen', lin(0x3e4a36)], lamp: ['glow', lin(0xffd890)] };
const read = (f) => { const b = fs.readFileSync(f), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), bo = 20 + jl, bl = b.readUInt32LE(bo); return { j, bin: b.slice(bo + 8, bo + 8 + bl) }; };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(src, i) { const a = src.j.accessors[i], v = src.j.bufferViews[a.bufferView], n = NC[a.type], off = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || 0;
  const T = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2], 5121: [Uint8Array, 1] }[a.componentType], out = new Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = off + (stride ? k * stride : k * n * T[1]) + c * T[1]; out[k * n + c] = T[1] === 4 ? (a.componentType === 5126 ? src.bin.readFloatLE(o) : src.bin.readUInt32LE(o)) : T[1] === 2 ? src.bin.readUInt16LE(o) : src.bin.readUInt8(o); }
  return out; }
function mat4(t, r, s) { t = t || [0, 0, 0]; r = r || [0, 0, 0, 1]; s = s || [1, 1, 1]; const [x, y, z, w] = r;
  return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0,
    (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; }
const mul = (a, b) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const out = { asset: { version: '2.0', generator: 'Copper Creek office pack (from Kenney Furniture Kit, CC0)' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [] };
const chunks = []; let blen = 0; const matIdx = {};
const view = (buf, target) => { while (blen % 4) { chunks.push(Buffer.alloc(1)); blen++; } out.bufferViews.push({ buffer: 0, byteOffset: blen, byteLength: buf.length, target }); chunks.push(buf); blen += buf.length; return out.bufferViews.length - 1; };
let tris = 0; const report = [];
for (const [name, file, sc] of PIECES) {
  const src = read(file), groups = {}; // material name -> { pos, nrm, idx }
  const walk = (ni, parent) => { const n = src.j.nodes[ni], m = mul(parent, n.matrix || mat4(n.translation, n.rotation, n.scale));
    if (n.mesh != null) for (const p of src.j.meshes[n.mesh].primitives) { const mname = (src.j.materials[p.material] || {}).name || '_defaultMat', key = (MAT[mname] || MAT._defaultMat)[0];
      const g = groups[key] || (groups[key] = { pos: [], nrm: [], idx: [], src: mname }), base = g.pos.length / 3, P = acc(src, p.attributes.POSITION), N = acc(src, p.attributes.NORMAL), I = p.indices != null ? acc(src, p.indices) : P.map((_, i) => i).filter((i) => i < P.length / 3);
      for (let k = 0; k < P.length; k += 3) { const [x, y, z] = [P[k], P[k + 1], P[k + 2]]; g.pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        const [a, b, c] = [N[k], N[k + 1], N[k + 2]]; let nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c; const l = Math.hypot(nx, ny, nz) || 1; g.nrm.push(nx / l, ny / l, nz / l); }
      for (const i of I) g.idx.push(base + i); }
    for (const c of n.children || []) walk(c, m); };
  for (const r of src.j.scenes[src.j.scene || 0].nodes) walk(r, mat4());
  // foot at the middle, scale to metres
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const g of Object.values(groups)) for (let k = 0; k < g.pos.length; k += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], g.pos[k + c]); mx[c] = Math.max(mx[c], g.pos[k + c]); }
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, prims = []; let ptris = 0;
  for (const [key, g] of Object.entries(groups)) {
    const P = new Float32Array(g.pos.length); let a0 = [1e9, 1e9, 1e9], a1 = [-1e9, -1e9, -1e9];
    for (let k = 0; k < g.pos.length; k += 3) { P[k] = (g.pos[k] - cx) * sc; P[k + 1] = (g.pos[k + 1] - mn[1]) * sc; P[k + 2] = (g.pos[k + 2] - cz) * sc; for (let c = 0; c < 3; c++) { a0[c] = Math.min(a0[c], P[k + c]); a1[c] = Math.max(a1[c], P[k + c]); } }
    const N = new Float32Array(g.nrm.map((v) => +v.toFixed(4))), I = new Uint16Array(g.idx);
    out.accessors.push({ bufferView: view(Buffer.from(P.buffer), 34962), componentType: 5126, count: P.length / 3, type: 'VEC3', min: a0, max: a1 }); const pa = out.accessors.length - 1;
    out.accessors.push({ bufferView: view(Buffer.from(N.buffer), 34962), componentType: 5126, count: N.length / 3, type: 'VEC3' }); const na = out.accessors.length - 1;
    out.accessors.push({ bufferView: view(Buffer.from(I.buffer), 34963), componentType: 5123, count: I.length, type: 'SCALAR' }); const ia = out.accessors.length - 1;
    if (matIdx[key] == null) { const c = Object.values(MAT).find((v) => v[0] === key)[1]; out.materials.push({ name: key, pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: key === 'iron' ? 0.5 : 0, roughnessFactor: key === 'iron' ? 0.55 : 0.85 } }); matIdx[key] = out.materials.length - 1; }
    prims.push({ attributes: { POSITION: pa, NORMAL: na }, indices: ia, material: matIdx[key] }); ptris += I.length / 3;
  }
  out.meshes.push({ name, primitives: prims }); out.nodes.push({ name, mesh: out.meshes.length - 1 }); out.scenes[0].nodes.push(out.nodes.length - 1);
  tris += ptris; report.push(name + ' ' + ptris + ' tris, ' + ((mx[0] - mn[0]) * sc).toFixed(2) + ' x ' + ((mx[1] - mn[1]) * sc).toFixed(2) + ' x ' + ((mx[2] - mn[2]) * sc).toFixed(2) + ' m, ' + Object.keys(groups).join('/'));
}
while (blen % 4) { chunks.push(Buffer.alloc(1)); blen++; }
out.buffers = [{ byteLength: blen }];
let js = Buffer.from(JSON.stringify(out)); const pad = (4 - js.length % 4) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]); const bin = Buffer.concat(chunks);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
fs.writeFileSync(process.argv[2], Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]));
console.log(report.join('\n')); console.log('total', tris, 'tris,', fs.statSync(process.argv[2]).size, 'bytes');
