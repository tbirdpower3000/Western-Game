// The outside of the Brass Lantern dressed as a real building (js/features/saloon-front.js, 0.5.1), to stand beside the
// kit buildings of js/features/town.js. world.js keeps the saloon's walls, porch deck, posts and flat porch roof (the
// block-out, and every box walked on or run into); this part lays its dressing just outside them:
//   - lap siding (clapboard) on the front, both sides and the back: one board at a time, each tipped so its lower edge
//     stands proud and throws a line of shadow, in a sun-faded oxblood paint worn through to grey wood; each board its
//     own tone (three tones by row and run, as town.js shades the kit's planks), darker with dust near the ground; a few
//     boards sprung loose and a few missing;
//   - trim in a faded cream: corner boards, a casing, head and sill round every outside window, glazing bars, a casing
//     round the half-doors' opening (outside it, never narrowing it), eave boards along the side and back walls;
//   - board shutters on some windows, faded green, a few hanging askew and one gone;
//   - the false front: a moulded cornice on brackets, a stepped parapet with capped steps, the sign (world.js's) moved
//     5 cm forward onto a framed board;
//   - the porch: a header beam, corner braces and collars on the four posts, a sloped shingled roof over world.js's flat
//     one, a fascia and rake boards, and a balcony railing on the porch roof before the upper windows (out of reach: no
//     collision);
//   - two oil lanterns either side of the door (the flame look of world.js's lamps); one small light between them, on
//     at High and Ultra only;
//   - "SALOON · BILLIARDS" painted on the east wall, high up where it can be seen over the assay office, faded.
// No collision boxes are added and world.solid / world.walk are not touched. Nothing is placed inside the hall, in the
// doorway (x -1..1, z 6..11) or on the porch deck where people walk. All of it is made in code: eight materials, one
// merged mesh each; the textures (canvas, 1024 or less) are made once. Nothing is made per frame.
//   setup(ctx) -> { update(dt, t, playing) }; scene object 'saloonFront', its userData.info (and window.__saloonFront)
//   say what is where, for test/check-saloon-front.cjs.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function setup(ctx) {
  const { THREE, scene, world } = ctx;
  const Q = () => (ctx.quality && ctx.quality()) || {};
  let seed = 9173; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; /* (the same building every time) */
  const solidAtStart = world.solid.length, walkAtStart = world.walk.length;
  const info = { solidAtStart, walkAtStart, boards: 0, loose: [], missing: [], shutters: [], askew: 0, windows: 0, lanterns: [], brackets: 0, balusters: 0, word: null, sign: null, lightOn: null };

  // ---- textures, drawn once on canvases ----
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, s, px) => { const m = (i) => (px ? ((i % px) + px) % px : i), xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi);
    const a = hash(m(xi), yi, s), b = hash(m(xi + 1), yi, s), c = hash(m(xi), yi + 1, s), d = hash(m(xi + 1), yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, s, px, o = 4) => { let t = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { t += a * noise(x * f, y * f, s + i * 31, px ? px * f : 0); a *= 0.5; f *= 2; } return t; };
  function canvasTex(W, H, fn, srgb, rep) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), img = x.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const p = fn(i, y), k = (y * W + i) * 4; img.data[k] = p[0]; img.data[k + 1] = p[1]; img.data[k + 2] = p[2]; img.data[k + 3] = p[3] == null ? 255 : p[3]; }
    x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // one clapboard, 4 m along u (1024 px) by its width along v (128 px): paint (faded oxblood, sun-bleached in streaks)
  // worn through to grey wood where the noise says so, the grain showing through the thin places; a grime line at its
  // lower edge. Its bump: grain, and the paint's edge standing above the bare wood.
  const SW = 1024, SH = 128, paintA = [86, 42, 35], paintB = [112, 66, 54], bare = [100, 92, 82], bareD = [66, 60, 54];
  const sidingCol = [], sidingH = new Float32Array(SW * SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const grain = fbm(x / 90, y / 3.2, 5, SW / 90, 3), fine = noise(x / 6, y / 1.3, 9, SW / 6), peel = fbm(x / 64, y / 96, 17, SW / 64, 5) + (y > SH * 0.82 ? 0.07 : 0) + (y < SH * 0.1 ? 0.05 : 0) + (noise(x / 4, y / 40, 19, SW / 4) - 0.5) * 0.08;
    const fade = fbm(x / 180, y / 60, 23, SW / 180, 3), wood = mixc(bareD, bare, sm(Math.min(1, grain * 1.4 - 0.2 + fine * 0.25)));
    let c, h; if (peel > 0.66) { c = wood; h = 0.35 + grain * 0.2; } else { c = mixc(paintA, paintB, sm(Math.min(1, Math.max(0, fade * 1.6 - 0.35)))); const thin = Math.max(0, (peel - 0.5) / 0.13); c = mixc(c, wood, Math.max(0, thin * 0.5 + (grain - 0.5) * 0.35)); h = 0.6 + grain * 0.06; }
    if (y > SH - 12) c = mixc(c, [34, 26, 22], (y - (SH - 12)) / 12 * 0.85); if (y < 3) c = mixc(c, [190, 170, 150], 0.15);
    sidingCol.push(c); sidingH[y * SW + x] = h; }
  const sidingMap = canvasTex(SW, SH, (x, y) => sidingCol[y * SW + x], true), sidingBump = canvasTex(SW, SH, (x, y) => { const v = sidingH[y * SW + x] * 255; return [v, v, v]; }, false);
  // light weathered wood with long grain (it takes its colour from each piece's tint): the trim, shutters, porch timbers
  const timberMap = canvasTex(512, 512, (x, y) => { const g = fbm(x / 160, y / 2.6, 41, 512 / 160, 3), f = noise(x / 9, y / 1.1, 43, 512 / 9), w = fbm(x / 40, y / 40, 47, 512 / 40, 3); let v = 200 + (g - 0.5) * 60 + (f - 0.5) * 24 - (w > 0.62 ? 30 : 0); if (y % 128 < 2) v -= 70; return [v, v * 0.97, v * 0.93]; }, true);
  // weathered cedar shingles, eight courses to the picture (2 m), staggered, each its own grey-brown
  const shingleMap = canvasTex(512, 512, (x, y) => { const row = Math.floor(y / 64), yy = y % 64, off = row * 37 % 64, col = Math.floor((x + off * 3) / (48 + (hash(row, 3, 7) * 20 | 0))), h = hash(row, col, 51), g = noise(x / 3, y / 20, 53) * 0.5 + fbm(x / 30, y / 30, 55, 0, 3) * 0.5;
    const edge = (x + off * 3) % (48 + (hash(row, 3, 7) * 20 | 0)) < 2, base = [110 + h * 40, 100 + h * 34, 88 + h * 26]; let c = mixc(base, [70, 62, 54], g * 0.5); if (edge) c = [40, 34, 30]; if (yy > 56) c = mixc(c, [30, 26, 22], (yy - 56) / 8 * 0.85); return c; }, true);

  // ---- materials: one merged mesh each ----
  const MAT = {
    siding: new THREE.MeshStandardMaterial({ map: sidingMap, bumpMap: sidingBump, bumpScale: 1.4, roughness: 0.9, metalness: 0, vertexColors: true, name: 'saloonFront:siding' }),
    timber: new THREE.MeshStandardMaterial({ map: timberMap, bumpMap: timberMap, bumpScale: 0.6, roughness: 0.88, metalness: 0, vertexColors: true, name: 'saloonFront:timber' }),
    shingle: new THREE.MeshStandardMaterial({ map: shingleMap, bumpMap: shingleMap, bumpScale: 1.5, roughness: 0.95, metalness: 0, vertexColors: true, name: 'saloonFront:shingle' }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2a2622, metalness: 0.75, roughness: 0.55, vertexColors: true, name: 'saloonFront:iron' }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(6), toneMapped: true, name: 'saloonFront:flame' }), /* (world.js's flame) */
    glass: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffa040, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false, name: 'saloonFront:glass' }),
  };
  const lists = { siding: [], timber: [], shingle: [], iron: [], flame: [], glass: [] };
  const TONE = { trim: [0.5, 0.44, 0.36], shutter: [0.23, 0.29, 0.25], shutterB: [0.21, 0.26, 0.24], post: [0.27, 0.21, 0.17], dark: [0.38, 0.3, 0.24], gap: [0.13, 0.1, 0.08], board: [0.5, 0.36, 0.26], gilt: [0.95, 0.78, 0.45], iron: [1, 1, 1] };
  const M4 = () => new THREE.Matrix4();
  // add(kind, geometry (moved into place already, or with matrix m), tint [r,g,b])
  function add(kind, g, tint, m) { if (m) g.applyMatrix4(m); if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = tint[0]; a[i * 3 + 1] = tint[1]; a[i * 3 + 2] = tint[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); lists[kind].push(g); return g; }
  // a box from (x0, y0, z0) to (x1, y1, z1) in a frame (its uv in metres / T, the long side along u, so the grain runs
  // along each piece); a tall piece that reaches near the ground is cut at 1.4 m, so the dust darkens only its foot
  function box(kind, x0, y0, z0, x1, y1, z1, tint, frame, T) {
    if (y0 < 1.2 && y1 > 2.6) { box(kind, x0, y0, z0, x1, 1.4, z1, tint, frame, T); return box(kind, x0, 1.4, z0, x1, y1, z1, tint, frame, T); }
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, S = T || 2, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], o = rnd();
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k, a = dims[f][0], b = dims[f][1], u = uv.getX(i), v = uv.getY(i); if (b > a) uv.setXY(i, v * b / S + o, u * a / S); else uv.setXY(i, u * a / S + o, v * b / S); }
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return add(kind, g, tint, frame); }

  // ---- the walls' frames: local x along the wall (left to right seen from outside), local z out of the wall, local
  // origin on the wall's outer face; y is the world's ----
  const FR = {
    front: M4().makeTranslation(0, 0, 7),
    east: M4().makeTranslation(8, 0, 0).multiply(M4().makeRotationY(Math.PI / 2)), /* (local x = -world z) */
    west: M4().makeTranslation(-8, 0, 0).multiply(M4().makeRotationY(-Math.PI / 2)), /* (local x = world z) */
    back: M4().makeTranslation(0, 0, -7).multiply(M4().makeRotationY(Math.PI)),
  };
  // the holes world.js cut (front: door first), in each frame's local x
  const FRONT_HOLES = [[-1, 1, 0, 2.6], [-6, -3.2, 1, 2.7], [3.2, 6, 1, 2.7], [-6, -3.2, 5.4, 7.2], [-1.2, 1.2, 5.4, 7.4], [3.2, 6, 5.4, 7.2]];
  const SIDE = [[-5.5, -3.5, 1, 2.7], [0, 2, 1, 2.7], [-5, -3, 5.4, 7.2], [1, 3, 5.4, 7.2]];
  const HOLES = { front: FRONT_HOLES, east: SIDE.map((h) => [-h[1], -h[0], h[2], h[3]]), west: SIDE.map((h) => [h[0], h[1], h[2], h[3]]), back: [] };

  // ---- 1. the siding: rows of boards 20 cm to the weather, each tipped out at its foot ----
  const E = 0.2, LAP = 0.03, BT = 0.02, OUT = 0.022, ROWTONE = [1.0, 0.9, 0.8];
  function clad(name, a0, a1, y0, y1, holes, keepWhole) {
    const frame = FR[name]; let row = 0;
    for (let y = y0; y < y1 - 0.01; y += E, row++) {
      const top = Math.min(y + E, y1), hgt = top - y + (top < y1 - 1e-6 ? LAP : 0);
      let segs = [[a0, a1]]; for (const hl of holes) { if (!(hl[2] < top - 1e-3 && hl[3] > y + 1e-3)) continue; const nx = []; for (const [s0, s1] of segs) { if (hl[1] <= s0 || hl[0] >= s1) { nx.push([s0, s1]); continue; } if (hl[0] > s0) nx.push([s0, hl[0]]); if (hl[1] < s1) nx.push([hl[1], s1]); } segs = nx; }
      for (const [s0, s1] of segs) { let x = s0, first = true;
        while (x < s1 - 0.02) { let len = first ? 0.6 + rnd() * 3.2 : 2.6 + rnd() * 2.2; first = false; if (s1 - (x + len) < 0.5) len = s1 - x; const xb = Math.min(s1, x + len);
          const r = rnd(), tone = ROWTONE[Math.floor(hash(row, Math.floor(x * 0.4), 7 + name.length) * 3)] * (0.94 + rnd() * 0.1), tint = [tone * (1 + (rnd() - 0.5) * 0.04), tone, tone * (1 - (rnd() - 0.5) * 0.04)];
          const midY = y + hgt / 2, low = y < 4, on = (at) => name === 'front' && !keepWhole && x < at && xb > at, forceGone = on(7.2) && row === 2, forceLoose = on(-7.2) && row === 3;
          if (forceGone || (!keepWhole && r < 0.014 && xb - x > 1.2 && xb - x < 4.2 && low)) { // a board missing: the dark sheathing behind shows
            box('timber', x, y, 0.0005, xb, top, 0.006, TONE.gap, frame, 1.5); info.missing.push([name, +x.toFixed(2), +y.toFixed(2)]); x = xb; continue; }
          const g = new THREE.BoxGeometry(xb - x, hgt, BT), uv = g.attributes.uv, uo = rnd();
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (xb - x) / 4 + uo, uv.getY(i));
          const th = -Math.asin(OUT / hgt), m = M4().makeRotationX(th), zmin = (hgt / 2) * Math.sin(th) - (BT / 2) * Math.cos(th);
          let place = M4().makeTranslation((x + xb) / 2, midY, 0.004 - zmin).multiply(m);
          if (forceLoose || (!keepWhole && r > 0.986 && xb - x > 1.5 && low)) { // sprung: one end pulled away from the wall
            const s = forceLoose ? 1 : rnd() < 0.5 ? -1 : 1, ang = 0.03 + rnd() * 0.02, piv = s > 0 ? x : xb;
            place = M4().makeTranslation(piv, 0, 0.004).multiply(M4().makeRotationY(-s * ang)).multiply(M4().makeTranslation(-piv, 0, -0.004)).multiply(place); info.loose.push([name, +x.toFixed(2), +y.toFixed(2)]); }
          g.applyMatrix4(place); add('siding', g, tint, frame); info.boards++; x = xb; } } }
  }
  clad('front', -8, 8, 0, 11.5, FRONT_HOLES); clad('east', -7, 7, -0.5, 9.4, HOLES.east); clad('west', -7, 7, -0.5, 9.4, HOLES.west); clad('back', -8, 8, -0.5, 9.4, []);

  // ---- 2. trim: corner boards, eaves, casings, glazing bars ----
  for (const name of ['front', 'back']) for (const s of [-1, 1]) box('timber', s < 0 ? -8.08 : 7.86, name === 'front' ? 0 : -0.5, 0, s < 0 ? -7.86 : 8.08, name === 'front' ? 11.3 : 9.4, 0.07, TONE.trim, FR[name], 2);
  for (const name of ['east', 'west']) for (const s of [-1, 1]) box('timber', s < 0 ? -7.08 : 6.86, -0.5, 0, s < 0 ? -6.86 : 7.08, 9.4, 0.07, TONE.trim, FR[name], 2);
  for (const s of [-1, 1]) box('timber', 8.0 * s - (s < 0 ? 0.08 : 0), 9.4, 6.72, 8.0 * s + (s > 0 ? 0.08 : 0), 11.3, 7.08, TONE.trim, null, 2); /* (the false front's ends above the side walls) */
  for (const name of ['east', 'west', 'back']) { const a = name === 'back' ? 8.1 : 7.1; box('timber', -a, 9.18, 0, a, 9.4, 0.1, TONE.trim, FR[name], 2); box('timber', -a - 0.04, 9.4, -0.27, a + 0.04, 9.47, 0.14, TONE.dark, FR[name], 2); }
  function casing(name, h, door) {
    const fr = FR[name], [a0, a1, y0, y1] = h, C = 0.13, Z = 0.075;
    box('timber', a0 - C, door ? 0 : y0 - 0.06, 0, a0 - 0.015, y1, Z, TONE.trim, fr, 1.5); box('timber', a1 + 0.015, door ? 0 : y0 - 0.06, 0, a1 + C, y1, Z, TONE.trim, fr, 1.5);
    box('timber', a0 - C - 0.05, y1, 0, a1 + C + 0.05, y1 + 0.17, Z + 0.01, TONE.trim, fr, 1.5); box('timber', a0 - C - 0.1, y1 + 0.17, 0, a1 + C + 0.1, y1 + 0.23, Z + 0.07, TONE.trim, fr, 1.5); /* (head and its cap) */
    if (door) return;
    box('timber', a0 - C - 0.06, y0 - 0.07, -0.02, a1 + C + 0.06, y0, Z + 0.07, TONE.trim, fr, 1.5); box('timber', a0 - 0.05, y0 - 0.22, 0, a1 + 0.05, y0 - 0.07, 0.05, TONE.trim, fr, 1.5); /* (sill and apron) */
    // the reveal lined to the glass (the outer half of the wall's thickness only), and glazing bars, a cross
    box('timber', a0, y0, -0.12, a1, y0 + 0.04, 0, TONE.trim, fr, 1.5); box('timber', a0, y1 - 0.04, -0.12, a1, y1, 0, TONE.trim, fr, 1.5);
    box('timber', a0, y0, -0.12, a0 + 0.04, y1, 0, TONE.trim, fr, 1.5); box('timber', a1 - 0.04, y0, -0.12, a1, y1, 0, TONE.trim, fr, 1.5);
    const cx = (a0 + a1) / 2, cy = (y0 + y1) / 2; box('timber', cx - 0.025, y0, -0.115, cx + 0.025, y1, -0.07, TONE.trim, fr, 1.5); box('timber', a0, cy - 0.025, -0.115, a1, cy + 0.025, -0.07, TONE.trim, fr, 1.5);
    info.windows++;
  }
  for (const name of ['front', 'east', 'west']) HOLES[name].forEach((h, i) => casing(name, h, name === 'front' && i === 0));

  // ---- 3. shutters: board and batten, faded green; some askew, one gone ----
  function shutter(name, x0, y0, w, h, tint, ang, hingeLeft) {
    const fr = FR[name], parts = [], n = 3, bw = w / n;
    for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(bw - 0.012, h, 0.025); g.translate(x0 + bw * (i + 0.5), y0 + h / 2, 0.09); parts.push(g); }
    for (const yy of [0.22, h - 0.22]) { const g = new THREE.BoxGeometry(w - 0.08, 0.1, 0.025); g.translate(x0 + w / 2, y0 + yy, 0.115); parts.push(g); }
    { const len = Math.hypot(w - 0.2, h - 0.54), g = new THREE.BoxGeometry(0.09, len, 0.022); g.rotateZ((hingeLeft ? 1 : -1) * Math.atan2(w - 0.2, h - 0.54)); g.translate(x0 + w / 2, y0 + h / 2, 0.114); parts.push(g); }
    let geo = mergeGeometries(parts.map((p) => p.toNonIndexed())); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * h / 1.5, uv.getX(i) * bw / 1.5); /* (grain upright) */
    if (ang) { const px = hingeLeft ? x0 : x0 + w, py = y0 + h; geo.applyMatrix4(M4().makeTranslation(px, py, 0).multiply(M4().makeRotationZ(ang)).multiply(M4().makeTranslation(-px, -py, 0))); info.askew++; }
    add('timber', geo, tint, fr); info.shutters.push([name, +x0.toFixed(2), +y0.toFixed(2), +ang.toFixed(3)]);
  }
  shutter('front', -7.52, 0.95, 1.33, 1.8, TONE.shutter, 0, false);
  shutter('front', 6.19, 0.95, 1.33, 1.8, TONE.shutterB, -0.07, true); /* (hanging from its top hinge only) */
  shutter('front', -7.52, 5.35, 1.33, 1.9, TONE.shutterB, 0, false); shutter('front', -3.01, 5.35, 1.33, 1.9, TONE.shutter, 0.05, true);
  shutter('front', 1.86, 5.35, 1.33, 1.9, TONE.shutter, 0, false); /* (the upper right window's other shutter is gone) */
  shutter('east', -2.0 - 0.13 - 1.0, 5.35, 0.98, 1.9, TONE.shutter, 0, false); shutter('east', 3.13, 0.95, 0.98, 1.8, TONE.shutterB, -0.09, true);
  shutter('west', -5.5 - 0.13 - 1.0, 0.95, 0.98, 1.8, TONE.shutter, 0, false); shutter('west', -3.37, 0.95, 0.98, 1.8, TONE.shutterB, 0, true); shutter('west', 3.13, 5.35, 0.98, 1.9, TONE.shutter, 0.06, true);

  // ---- 4. the false front: the sign on a framed board, a cornice on brackets, a stepped parapet ----
  const sign = scene.children.find((o) => o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width === 9 && Math.abs(o.position.z - 7.02) < 0.01);
  if (sign) { sign.position.z = 7.125; sign.updateMatrix();
    const cv = sign.material.map && sign.material.map.image; if (cv && cv.getContext) { /* (world.js's sign as it drew it, its words now fitted inside the border: they ran off both ends) */
      const x = cv.getContext('2d'); x.fillStyle = '#2a1a10'; x.fillRect(0, 0, cv.width, cv.height); x.strokeStyle = '#c89a4a'; x.lineWidth = 10; x.strokeRect(14, 14, cv.width - 28, cv.height - 28);
      x.fillStyle = '#e8d2a0'; x.font = 'bold 104px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('THE BRASS LANTERN', cv.width / 2, 100, cv.width - 110); sign.material.map.needsUpdate = true; } info.sign = { x: sign.position.x, y: sign.position.y, z: sign.position.z }; }
  { const fr = FR.front; box('timber', -4.78, 8.2, 0, 4.78, 10.4, 0.11, TONE.board, fr, 2);
    box('timber', -4.68, 8.27, 0.11, 4.68, 8.45, 0.165, TONE.gilt, fr, 2); box('timber', -4.68, 10.15, 0.11, 4.68, 10.33, 0.165, TONE.gilt, fr, 2);
    box('timber', -4.68, 8.45, 0.11, -4.5, 10.15, 0.165, TONE.gilt, fr, 2); box('timber', 4.5, 8.45, 0.11, 4.68, 10.15, 0.165, TONE.gilt, fr, 2);
    // the cornice: frieze, bed moulding, brackets, crown and top cap
    box('timber', -8.1, 10.72, 0, 8.1, 11.14, 0.07, TONE.trim, fr, 2); box('timber', -8.16, 11.14, 0, 8.16, 11.24, 0.15, TONE.dark, fr, 2);
    box('timber', -8.22, 11.24, 0, 8.22, 11.3, 0.24, TONE.trim, fr, 2); box('timber', -8.3, 11.3, 0, 8.3, 11.48, 0.36, TONE.trim, fr, 2); box('timber', -8.34, 11.48, -0.3, 8.34, 11.56, 0.42, TONE.dark, fr, 2);
    for (let x = -7.7; x <= 7.71; x += 1.1) { box('timber', x - 0.05, 10.6, 0.07, x + 0.05, 10.82, 0.15, TONE.trim, fr, 1); box('timber', x - 0.05, 10.82, 0.07, x + 0.05, 11.04, 0.23, TONE.trim, fr, 1); box('timber', x - 0.05, 11.04, 0.07, x + 0.05, 11.3, 0.33, TONE.trim, fr, 1); info.brackets++; }
    // two steps above it, each clad, with a moulded cap
    for (const [a, y0, y1] of [[5.2, 11.56, 12.22], [2.5, 12.22, 12.9]]) { box('timber', -a, y0, -0.25, a, y1, -0.002, TONE.board, fr, 2); clad('front', -a, a, y0, y1 - 0.14, [], true);
      box('timber', -a - 0.04, y1 - 0.14, 0, a + 0.04, y1 - 0.06, 0.08, TONE.trim, fr, 2); box('timber', -a - 0.1, y1 - 0.06, -0.31, a + 0.1, y1 + 0.02, 0.16, TONE.trim, fr, 2); box('timber', -a - 0.1, y0, -0.25, -a + 0.0, y1 - 0.06, 0.06, TONE.trim, fr, 2); box('timber', a, y0, -0.25, a + 0.1, y1 - 0.06, 0.06, TONE.trim, fr, 2); }
  }

  // ---- 5. the porch: header, braces, collars and feet at the posts, a sloped shingled roof, fascia, rakes, balcony ----
  { const POSTS = [-8.6, -4, 4, 8.6], PZ = 9.9;
    box('timber', -8.75, 3.4, PZ - 0.09, 8.75, 3.6, PZ + 0.09, TONE.post, null, 2);
    for (const x of POSTS) { box('timber', x - 0.15, 3.2, PZ - 0.15, x + 0.15, 3.28, PZ + 0.15, TONE.trim, null, 1); box('timber', x - 0.15, 0, PZ - 0.15, x + 0.15, 0.1, PZ + 0.15, TONE.post, null, 1); box('timber', x - 0.135, 0.1, PZ - 0.135, x + 0.135, 3.2, PZ + 0.135, TONE.post, null, 2); /* (a collar under the header; a foot on the deck, at the post itself) */
      for (const s of [-1, 1]) { if (Math.abs(x + s * 0.7) > 8.75) continue; const g = new THREE.BoxGeometry(0.09, 0.82, 0.09); g.rotateZ(-s * Math.PI / 4); g.translate(x + s * 0.4, 3.12, PZ); add('timber', g, TONE.post); } }
    // the roof: from 4.12 at the wall down to 3.86 at its edge (a 4 degree fall), over world.js's flat one
    const z0 = 7.0, z1 = 10.47, yTop0 = 4.12, yTop1 = 3.86, len = Math.hypot(z1 - z0, yTop0 - yTop1), ang = Math.atan2(yTop0 - yTop1, z1 - z0), TH = 0.05, roofY = (z) => yTop0 - (z - z0) * Math.tan(ang);
    { const g = new THREE.BoxGeometry(18.7, TH, len), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 18.7 / 2, uv.getY(i) * len / 2); g.translate(0, -TH / 2, 0); g.rotateX(ang); g.translate(0, (yTop0 + yTop1) / 2, (z0 + z1) / 2); add('shingle', g, [1, 1, 1]); }
    { const g = new THREE.BoxGeometry(0.06, 0.6, len + 0.02); g.translate(0, -0.26, 0); g.rotateX(ang); for (const s of [-1, 1]) { const q = g.clone(); q.translate(s * 9.33, (yTop0 + yTop1) / 2, (z0 + z1) / 2); add('timber', q, TONE.trim); } } /* (rake boards) */
    box('timber', -9.36, 3.5, 10.36, 9.36, 3.9, 10.42, TONE.trim, null, 2); box('timber', -9.36, 3.9, 10.36, 9.36, 3.95, 10.48, TONE.dark, null, 2); /* (fascia and its drip edge) */
    box('timber', -8.0, 4.1, 0, 8.0, 4.32, 0.06, TONE.dark, FR.front, 2); /* (the flashing board where the roof meets the wall) */
    // the balcony railing along the roof's edge and back to the wall at each end, in front of the upper windows
    const RZ = 10.2, RX = 9.1, railTop = 1.0;
    const post = (x, z) => { const y = roofY(z); box('timber', x - 0.06, y - 0.02, z - 0.06, x + 0.06, y + railTop + 0.08, z + 0.06, TONE.trim, null, 1); };
    for (let i = 0; i <= 10; i++) post(-RX + i * (2 * RX / 10), RZ);
    for (const s of [-1, 1]) post(s * RX, 8.6);
    for (const [ax, az, bx, bz] of [[-RX, RZ, RX, RZ], [-RX, 7.05, -RX, RZ], [RX, 7.05, RX, RZ]]) {
      const along = ax !== bx, n = Math.round((along ? bx - ax : bz - az) / 0.16);
      if (along) { box('timber', ax, roofY(RZ) + railTop - 0.04, RZ - 0.05, bx, roofY(RZ) + railTop + 0.04, RZ + 0.05, TONE.trim, null, 2); box('timber', ax, roofY(RZ) + 0.12, RZ - 0.035, bx, roofY(RZ) + 0.19, RZ + 0.035, TONE.trim, null, 2); }
      else { for (const [hy, hh] of [[railTop - 0.04, 0.08], [0.12, 0.07]]) { const L = bz - az, a2 = -Math.atan2(roofY(az) - roofY(bz), L), g = new THREE.BoxGeometry(0.09, hh, Math.hypot(L, roofY(az) - roofY(bz))); g.rotateX(a2); g.translate(ax, (roofY(az) + roofY(bz)) / 2 + hy + hh / 2, (az + bz) / 2); add('timber', g, TONE.trim); } }
      for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = roofY(z); box('timber', x - 0.022, y + 0.19, z - 0.022, x + 0.022, y + railTop - 0.04, z + 0.022, TONE.trim, null, 1); info.balusters++; } }
  }

  // ---- 6. two oil lanterns either side of the door, and a small light between them ----
  { const sph = new THREE.SphereGeometry(0.055, 10, 8); sph.scale(1, 1.6, 1);
    for (const s of [-1, 1]) { const x = s * 1.6, y = 2.25, z = 7.34;
      box('iron', x - 0.08, y + 0.28, 7.0, x + 0.08, y + 0.5, 7.03, TONE.iron, null, 1); /* (the plate on the wall) */
      box('iron', x - 0.02, y + 0.42, 7.03, x + 0.02, y + 0.46, z + 0.02, TONE.iron, null, 1); box('iron', x - 0.012, y + 0.25, z - 0.012, x + 0.012, y + 0.44, z + 0.012, TONE.iron, null, 1); /* (arm, and the hook it hangs on) */
      { const g = new THREE.CylinderGeometry(0.02, 0.13, 0.1, 12); g.translate(x, y + 0.2, z); add('iron', g, TONE.iron); const b = new THREE.CylinderGeometry(0.1, 0.08, 0.06, 12); b.translate(x, y - 0.16, z); add('iron', b, TONE.iron); }
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; box('iron', x + Math.cos(a) * 0.1 - 0.008, y - 0.13, z + Math.sin(a) * 0.1 - 0.008, x + Math.cos(a) * 0.1 + 0.008, y + 0.15, z + Math.sin(a) * 0.1 + 0.008, TONE.iron, null, 1); }
      { const g = new THREE.CylinderGeometry(0.085, 0.095, 0.28, 14, 1, true); g.translate(x, y + 0.01, z); lists.glass.push(g.toNonIndexed()); }
      { const g = sph.clone(); g.translate(x, y - 0.02, z); lists.flame.push(g.toNonIndexed()); }
      info.lanterns.push({ x, y, z }); } }
  const light = new THREE.PointLight(0xffa458, 3.5, 7, 2); light.position.set(0, 2.35, 7.7); light.castShadow = false; light.visible = false; light.userData.saloonFront = true; scene.add(light);

  // ---- merge: one mesh a material; the dust: every vertex darker and browner the nearer the ground ----
  const group = new THREE.Group(); group.name = 'saloonFront'; let tris = 0;
  const DUST = [0.56, 0.47, 0.38];
  for (const kind of Object.keys(lists)) { if (!lists[kind].length) continue;
    const parts = lists[kind].map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; });
    const g = mergeGeometries(parts); const P = g.attributes.position, C = g.attributes.color;
    if (C && (kind === 'siding' || kind === 'timber')) for (let i = 0; i < P.count; i++) { const k = sm(Math.min(1, Math.max(0, (P.getY(i) + 0.5) / 1.7))); C.setXYZ(i, C.getX(i) * (DUST[0] + (1 - DUST[0]) * k), C.getY(i) * (DUST[1] + (1 - DUST[1]) * k), C.getZ(i) * (DUST[2] + (1 - DUST[2]) * k)); }
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, MAT[kind]); mesh.name = 'saloonFront:' + kind; mesh.castShadow = kind !== 'glass' && kind !== 'flame'; mesh.receiveShadow = kind !== 'flame'; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh); tris += P.count / 3; }

  // ---- the painted word on the east wall, faded and broken by the boards ----
  { const W = 1024, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#efe2c4'; x.font = 'bold 92px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SALOON · BILLIARDS', W / 2, H / 2 + 4, W - 30);
    const img = x.getImageData(0, 0, W, H), d = img.data; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const k = (y * W + i) * 4, wear = fbm(i / 26, y / 9, 61, 0, 4), line = (y % 18) > 15 ? 0.25 : 1; d[k + 3] = d[k + 3] * Math.max(0, Math.min(1, (0.72 - wear) * 2.4)) * line * 0.62; }
    x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const wm = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'saloonFront:word' });
    const g = new THREE.PlaneGeometry(11.6, 1.45); g.translate(0, 8.33, 0.06); g.applyMatrix4(FR.east); g.computeBoundingBox();
    const word = new THREE.Mesh(g, wm); word.name = 'saloonFront:word'; word.receiveShadow = true; word.matrixAutoUpdate = false; group.add(word); tris += 2;
    info.word = { text: 'SALOON · BILLIARDS', wall: 'east', box: [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()].map((a) => a.map((n) => +n.toFixed(3))), height: 1.45 }; }

  scene.add(group);
  info.meshes = group.children.length; info.triangles = Math.round(tris); info.solidAfter = world.solid.length; info.walkAfter = world.walk.length;
  group.userData.info = info; window.__saloonFront = info;

  let lit = null;
  return { update(dt, t) {
    const want = !!Q().lampShadow; if (want !== lit) { lit = want; light.visible = want; info.lightOn = want; }
    if (lit) light.intensity = 3.5 * (0.9 + 0.06 * Math.sin(t * 8.9 + 1.3) + 0.04 * Math.sin(t * 19.7));
  } };
}
