// Dressing (s5): the street of Copper Creek given the small things a real one has: crates and barrels stacked by the
// general store and the livery, an old cannon by the sheriff's office, a hoist with a crate, a building site with planks,
// a shovel and a ladder, low rail fences at the two ends of the street, and a few rocks beyond them.
// The pieces are from Kenney's "Pirate Kit" and "Retro Fantasy Kit" (CC0, https://kenney.nl), packed into one small file,
// models/dressing/dressing.glb (credits in models/dressing/CREDITS.txt; scripts/pack-dressing.cjs makes it). Kenney's
// colours are flat and bright, so the part pushes every picture toward the town's weathered wood and iron (less colour,
// warmer, darker, a little grain) when it loads, and every piece gets its own small shade, so no two crates match.
// Cheap: the pieces are merged into one mesh for each picture they use (a few draw calls in all), and all are placed
// once, at the start; nothing moves, so nothing is done each frame.
// Scale: Kenney's barrels and crates are chunky (a barrel is 1.3 m wide and 1.2 m high), so they are scaled to what a
// person would carry (a barrel 0.6 m across, 0.85 m high; a crate 0.6 by 0.5 by 0.65 m).
// Kept clear: the saloon's door and the street before it (x -4..5, z 6..17), the street's middle lane (z 13.5..19.5, where
// the tour and the tumbleweeds go), the points (-22, 16), (2, 16) and (31, 16). Boxes for what a person would bump into go
// in world.solid; the town's own props (town.js) are not touched.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const URL_KIT = new URL('../../models/dressing/dressing.glb', import.meta.url).href;
const GROUND = -0.5, DECK = -0.1; /* (the dirt of the street; the top of a porch, 0.4 m above it) */
// the kit's chunky pieces at a person's scale [sx, sy, sz]
const BARREL = [0.46, 0.68, 0.46], CRATE = [0.55, 0.66, 0.5], KEG = [2.2, 2.2, 2.2];
// [model, x, z, turn, scale (a number or [sx, sy, sz]), { lift: metres above where it stands, deck: stands on a porch, solid: box in world.solid, tilt: [about its length, about its width] }]
const PLACE = [
  // ---- the general store's porch (x -24.8..-14, the wall at z 24.6): barrels and crates against the wall, a shovel ----
  ['barrel', -23.4, 23.7, 0.3, BARREL, { deck: 1, solid: 1 }], ['barrel', -22.6, 23.9, 1.1, BARREL, { deck: 1, solid: 1 }],
  ['crate', -23.2, 23.0, 0.2, CRATE, { deck: 1, solid: 1 }], ['crateBottles', -15.4, 23.8, -0.1, CRATE, { deck: 1, solid: 1 }],
  ['crate', -16.3, 23.9, 0.25, CRATE, { deck: 1, solid: 1 }], ['crate', -16.2, 23.9, 0.7, CRATE, { deck: 1, lift: 0.5 }],
  ['barrel', -14.9, 23.0, 0.8, BARREL, { deck: 1, solid: 1 }],
  // ---- the livery: tack chest, barrels, a muck shovel against the wall ----
  ['barrel', 29.6, 23.0, 0.4, BARREL, { deck: 1, solid: 1 }], ['barrel', 30.5, 23.3, 1.0, BARREL, { deck: 1, solid: 1 }], ['chest', 32.2, 23.3, -0.25, [0.62, 0.62, 0.62], { deck: 1, solid: 1 }],
  ['crate', 21.5, 23.4, 0.1, CRATE, { deck: 1, solid: 1 }], ['shovel', 22.6, 23.6, 0.9, [0.62, 0.62, 0.62], { deck: 1, tilt: [0, 0.32], lift: 0.02 }],
  // ---- the sheriff's office: an old cannon in the street, and a powder keg by it ----
  ['cannon', -5.6, 20.0, 1.9, 0.9, { solid: 1 }], ['smallBarrel', -7.5, 19.9, 0.2, KEG, { solid: 1 }],
  // ---- the alleys between the shops: a few things set against the walls ----
  ['barrel', -2.4, 24.1, 0.5, BARREL, { solid: 1 }], ['crate', -1.5, 24.0, 0.1, CRATE, { solid: 1 }],
  ['crate', 8.2, 24.0, 0.3, CRATE, { solid: 1 }], ['crate', 9.1, 24.2, 0.9, CRATE, { solid: 1 }], ['barrel', 7.6, 24.1, 0.0, BARREL, { solid: 1 }],
  ['ladder', 18.3, 24.4, 3.14159, [3.4, 2.6, 1.4], { tilt: [0, -0.22], solid: 1 }],
  // ---- a building site north of the street, east of the assay office: planks in a pile, a shovel, a ladder ----
  ['planks', 22.3, 10.2, 0.15, [1.0, 1.0, 1.0], { solid: 1 }], ['planks', 22.4, 10.2, 0.2, [1.0, 1.0, 1.0], { lift: 0.43 }], ['planks', 22.2, 10.3, -0.1, [0.95, 0.9, 0.95], { lift: 0.86 }],
  ['crate', 24.6, 10.6, 0.5, CRATE, { solid: 1 }], ['roped', 25.4, 10.1, 0.3, [2.4, 2.4, 2.4], { solid: 1 }], ['shovel', 24.0, 9.5, 0.4, [0.62, 0.62, 0.62], { tilt: [0.5, 0.0] }],
  // ---- rocks beyond the ends of the street ----
  ['rocksA', -36.5, 12.0, 0.6, 0.28, { solid: 1 }], ['rocksB', 38.0, 11.5, 2.2, 0.26, { solid: 1 }],
];
// fence runs [x0, z0, x1, z1]: rails (the kit's wooden fence, 3 m a section) between posts a section apart, 0.9 m high
const FENCES = [[-34.2, 12.0, -28.0, 12.0], [-34.2, 21.2, -28.0, 21.2], [29.5, 11.6, 35.5, 11.6], [29.8, 21.4, 35.2, 21.4]];

const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export async function setup(ctx) {
  const { THREE, scene, world } = ctx;
  const gltf = await new Promise((res, rej) => new GLTFLoader().load(URL_KIT, res, undefined, rej));
  const kit = {}; gltf.scene.children.forEach((c) => { kit[c.name] = c; }); gltf.scene.updateMatrixWorld(true);
  const R = rnd(11);

  // ---- weather the pictures: less colour, warmer, darker, a little grain (once, here, on a small canvas) ----
  const worn = new Map();
  const weather = (m) => {
    if (worn.has(m)) return worn.get(m); const n = m.clone(), im = m.map && m.map.image;
    if (im && im.width) { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data, r2 = rnd(5);
      for (let i = 0; i < a.length; i += 4) { const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], k = 0.34, grain = 0.92 + r2() * 0.12;
        a[i] = Math.min(255, (l + (a[i] - l) * k) * 0.72 * grain); a[i + 1] = Math.min(255, (l + (a[i + 1] - l) * k) * 0.6 * grain); a[i + 2] = Math.min(255, (l + (a[i + 2] - l) * k) * 0.48 * grain); }
      g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; t.magFilter = m.map.magFilter; t.minFilter = m.map.minFilter; t.anisotropy = 4; n.map = t; }
    n.color.set(0xffffff); n.metalness = 0; n.roughness = 0.95; n.vertexColors = true; worn.set(m, n); return n;
  };

  // ---- place every piece into a merged geometry for its material ----
  const buckets = new Map(), E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const info = { pieces: 0, solid: [], tris: 0, draws: 0, byModel: {} };
  const add = (geoms, mat, shade, y0) => { const gs = geoms.map((g) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), P = g.attributes.position; /* (darker where it meets the ground: dust and shade, 0.65 at the foot to full by 0.7 m) */ for (let i = 0; i < n; i++) { const u = Math.min(1, Math.max(0, (P.getY(i) - y0) / 0.7)), ao = 0.65 + 0.35 * u * u * (3 - 2 * u); c[i * 3] = shade[0] * ao; c[i * 3 + 1] = shade[1] * ao; c[i * 3 + 2] = shade[2] * ao; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
    if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(...gs); };
  const placeGeoms = (geoms, mats, x, z, base, lift, shade) => { // lowest point onto `base + lift`, then merged
    let lo = Infinity; geoms.forEach((g) => { g.computeBoundingBox(); lo = Math.min(lo, g.boundingBox.min.y); }); const dy = base + lift - lo;
    const box = new THREE.Box3(); geoms.forEach((g, i) => { g.translate(0, dy, 0); g.computeBoundingBox(); box.union(g.boundingBox); add([g], weather(mats[i]), shade, lo + dy); }); return box; };
  function place(model, x, z, turn, scale, o = {}) {
    const src = kit[model]; if (!src) return null; const sc = typeof scale === 'number' ? [scale, scale, scale] : scale;
    E.set(o.tilt ? o.tilt[0] : 0, turn, o.tilt ? o.tilt[1] : 0, 'YXZ'); Q.setFromEuler(E); M.compose(V.set(x, 0, z), Q, S.set(sc[0], sc[1], sc[2]));
    const geoms = [], mats = []; src.traverse((m) => { if (m.isMesh) { geoms.push(m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld))); mats.push(m.material); } });
    const b = 0.82 + R() * 0.22, tone = [b * (0.98 + R() * 0.04), b, b * (0.96 + R() * 0.06)];
    const box = placeGeoms(geoms, mats, x, z, o.deck ? DECK : GROUND, o.lift || 0, tone); info.pieces++; info.byModel[model] = (info.byModel[model] || 0) + 1;
    if (o.solid) { const s = box.clone(); s.min.y = (o.deck ? DECK : GROUND) - 0.2; world.solid.push(s); info.solid.push([s.min.x, s.min.y, s.min.z, s.max.x, s.max.y, s.max.z].map((n) => +n.toFixed(2))); }
    return box;
  }
  for (const [model, x, z, turn, scale, o] of PLACE) place(model, x, z, turn, scale, o);

  // ---- the fences: a rail section every 3 m, a post at each joint (the planks picture, so they match the rails) ----
  const plankMat = (() => { let f = null; kit.fence.traverse((m) => { if (m.isMesh && !f) f = m.material; }); return f; })();
  for (const [x0, z0, x1, z1] of FENCES) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 3)), seg = len / n, turn = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) { const cx = x0 + (x1 - x0) * (i + 0.5) / n, cz = z0 + (z1 - z0) * (i + 0.5) / n;
      const box = place('fence', cx, cz, turn, [seg * 0.98, 3.0, 1.6], { solid: 1 }); if (box) { /* a rail: two bars high, so a person walks round it, not over */ } }
    for (let i = 0; i <= n; i++) { const px = x0 + (x1 - x0) * i / n, pz = z0 + (z1 - z0) * i / n, g = new THREE.BoxGeometry(0.14, 1.0, 0.14).translate(0, 0.5, 0);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.3, uv.getY(k) * 0.9);
      g.translate(px, GROUND, pz); add([g], weather(plankMat), [0.8 + R() * 0.15, 0.8 + R() * 0.15, 0.8 + R() * 0.15], GROUND); info.pieces++; }
  }

  // ---- the hoist: a post and a boom with a crate on a rope, by the general store ----
  place('hoist', -23.3, 24.66, 0, 1.7, { lift: 4.45 }); /* (on the store's front above its porch roof, which is 3 m high; its crate hangs at 3.9 m) */

  // ---- merge: one mesh for each picture ----
  const group = new THREE.Group(); group.name = 'dressing'; scene.add(group);
  for (const [mat, geoms] of buckets) { const g = mergeGeometries(geoms.map((q) => (q.index ? q : q)), false); if (!g) continue; const mesh = new THREE.Mesh(g, mat); mesh.name = 'dressing-' + (mat.name || 'part'); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; group.add(mesh);
    info.tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3; info.draws++; }
  info.errors = 0; window.__dressing = info;
  return {};
}
