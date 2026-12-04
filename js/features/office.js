// The sheriff's office (js/features/office.js): the room inside the town's 'sheriff' building (town.js cuts its door and
// leaves its walls hollow). Inside: a warm hanging lamp (the room's one small light, no shadow, made here at setup so no
// shader is built again later), the sheriff's desk with a lamp, ledger and chair, two visitor chairs, a rifle rack on the
// back wall, a pot-bellied stove, a shelf of ledgers, a coat rack, six wanted posters (made-up outlaws) and a jail cell
// at the back with iron bars, a cot, a bucket and a barred door that swings (world.office.cellDoor.open(true/false)).
// (0.6.0 art pass) The desk, chairs, bookcase, books, side table, bench, coat rack, rug and wall panelling are Kenney
// Furniture Kit pieces (CC0), packed at real size and tinted to the town's weathered wood in models/office/office.glb
// (models/office/CREDITS.txt); the stove, gun rack, cell, lamps and posters are modelled here. Every piece is baked into
// the same few merged meshes, one a material (darkened towards the floor, a little uneven, as old wood is), so the room
// costs few draw calls. The room has its own planked walls and ceiling on every side (the building's walls are single-
// sided and showed through from inside), a boxed-in stair, a board floor, painted shadow where things meet the floor,
// a patch of daylight from the door and dust drifting in it. Without the pack, plain boxes of the same sizes stand in.
// Collision: boxes in world.solid for the desk, stove, bookcase, side table, bench, chairs, coat rack, cot, stair and the
// cell's bars; the cell door's box is there only while it is shut.
// Waits for town.js's 'bld-sheriff' (up to 30 s, only if town.js is loaded); without the building it makes nothing, and
// world.office still says where things would be (ready true, built false).
//   world.office = { ready, built, door, inside, desk, spawn: { x, z, yaw }, cell: { x, z, yaw }, cellDoor: { open(bool),
//   isOpen, angle }, room: Box3, light, parts }.  yaw: 0 looks towards -z (the way the camera's yaw reads).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// the room, in the world (measured from town.js's sheriff building: walls x -11.8..-3.46, z 24.6..31.56, floor at its deck top)
const ROOM = { x0: -11.7, x1: -3.56, z0: 24.72, z1: 31.44 };
const DOOR_X = -6.89, CEIL0 = 3.3; /* (the middle of the door; the most the ceiling's height above the floor can be) */
const OUTLAWS = [
  ['LYLE HOBART', '$200', 'for horse stealing'], ['CUTTER MAYHEW', '$500', 'for robbing the stage'], ['NED BRACKETT', '$150', 'for cattle rustling'],
  ['SILAS VOSS', '$1,000', 'for arson and worse'], ['DUTCH HARLAN', '$75', 'for card cheating'], ['IKE TOLLIVER', '$300', 'for breaking jail'],
];

export async function setup(ctx) {
  const { THREE, scene, world, player } = ctx;
  let CEIL = CEIL0; /* (measured below: just under the building's own upper floor) */
  const only = new URLSearchParams(location.search).get('only'), townLoaded = only == null || only.split(',').includes('town');
  // the room's one light: made now (a new light later would make every lit material build its shader again)
  const light = new THREE.PointLight(0xffa850, 0, 10, 2); light.name = 'office-light'; light.castShadow = false; light.position.set(-7.6, 2.6, 28.1); scene.add(light);
  const cellDoorBox = new THREE.Box3(new THREE.Vector3(-10.55, -0.3, 28.37), new THREE.Vector3(-9.55, 2.5, 28.43));
  const cd = { open(b) { b = !!b; if (b === target) return; target = b; if (b) { const i = world.solid.indexOf(cellDoorBox); if (i >= 0) world.solid.splice(i, 1); } else if (!world.solid.includes(cellDoorBox)) world.solid.push(cellDoorBox); },
    get isOpen() { return target; }, get angle() { return angle; } };
  let target = false, angle = 0; /* (shut) */
  const office = world.office = { ready: false, built: false, door: { x: DOOR_X, z: 22.0 }, inside: { x: DOOR_X, z: 26.0 }, desk: { x: -6.6, z: 29.0 }, spawn: { x: -6.6, z: 29.9, yaw: 0 },
    cell: { x: -9.6, z: 30.0, yaw: Math.atan2(-(-6.6 - -9.6), -(29.0 - 30.0)) } /* (facing out through the bars, towards the desk) */, cellDoor: cd, room: new THREE.Box3(new THREE.Vector3(ROOM.x0, -0.1, ROOM.z0), new THREE.Vector3(ROOM.x1, -0.1 + CEIL, ROOM.z1)), light, parts: {} };

  // the furniture pack, fetched while the town is being built (null if it is missing: boxes stand in)
  const packP = townLoaded ? new GLTFLoader().loadAsync(new URL('../../models/office/office.glb?v=' + (ctx.VERSION || ''), import.meta.url).href).catch(() => null) : null;
  // wait for the building
  let bld = null;
  for (let t = 0; t < 300 && townLoaded; t++) { bld = scene.getObjectByName('bld-sheriff'); if (bld && scene.userData.townInfo) break; bld = null; await new Promise((r) => setTimeout(r, 100)); }
  const rec = bld && scene.userData.townInfo.buildings.find((q) => q.name === 'sheriff');
  if (!bld || !rec || !rec.door) { office.ready = true; return {}; } /* (nothing to furnish) */
  const F = rec.deckTop; /* (the floor: the deck's top) */
  { // the ceiling goes just under the building's own upper floor (above it was hidden by that floor's dark underside)
    bld.updateMatrixWorld(true); const rc = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0); let top = Infinity;
    for (const [x, z] of [[-9.5, 26], [-5, 26.2], [-9.5, 29.6], [-7.5, 28], [-4.5, 28.5]]) { rc.set(new THREE.Vector3(x, F + 1.2, z), up); rc.far = 4; const h = rc.intersectObject(bld, true).find((i) => i.distance > 0.8); if (h) top = Math.min(top, h.point.y); }
    if (top < Infinity) CEIL = Math.max(2.5, Math.min(CEIL0, top - F - 0.03)); office.parts.ceiling = +CEIL.toFixed(2); }
  office.room.min.y = F; office.room.max.y = F + CEIL;
  const dx = (rec.door.x0 + rec.door.x1) / 2; office.door.x = office.inside.x = +dx.toFixed(2);
  const pack = packP ? await packP : null;
  const doorTop = Math.min(F + 2.4, bld.localToWorld(new THREE.Vector3(0, 3.01, 0)).y); /* (the top of the door cut: town.js's DOORS) */

  // ---- tools: pieces gathered by material, then merged ----
  const sets = { wood: [], dark: [], iron: [], cloth: [], brass: [], glow: [], paper: [] };
  const colour = new THREE.Color(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
  function put(set, geo, hex, x, y, z, ry, rx, rz) { // a geometry coloured, turned (about y, then x, z) and moved
    const g = geo.clone(); e4.set(rx || 0, ry || 0, rz || 0, 'YXZ'); q4.setFromEuler(e4); m4.compose(new THREE.Vector3(x, y, z), q4, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m4);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); colour.set(hex); for (let i = 0; i < n; i++) { c[i * 3] = colour.r; c[i * 3 + 1] = colour.g; c[i * 3 + 2] = colour.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); sets[set].push(g); }
  const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d), CYL = (r0, r1, h, s) => new THREE.CylinderGeometry(r0, r1, h, s || 10);
  const bx = (set, hex, cx, y0, cz, w, h, d, ry) => put(set, BOX(w, h, d), hex, cx, F + y0 + h / 2, cz, ry); /* a box standing on y0 above the floor */
  const solid = (x0, y0, z0, x1, y1, z1) => { const b = new THREE.Box3(new THREE.Vector3(x0, F + y0, z0), new THREE.Vector3(x1, F + y1, z1)); world.solid.push(b); office.parts.solids = (office.parts.solids || 0) + 1; return b; };
  const WOOD = 0x6f4a2c, WOOD2 = 0x4e3220, PALE = 0x8a6a45, IRON = 0x2b2b2e, BRASS = 0xb08a3a;

  // ---- a Kenney piece from the pack (models/office/office.glb), its foot at (x, floor + y0, z), turned ry, scaled; its
  // materials go to the merged sets, each vertex coloured from its material, darker towards the floor and a little
  // uneven (old wood). tint multiplies the colour. Without the pack: a plain box of the piece's size ----
  const SIZE = { desk: [1.47, 0.77, 0.78], chair: [0.4, 0.94, 0.4], bookcase: [0.8, 1.76, 0.5], books: [0.3, 0.21, 0.19], sideTable: [1.07, 0.77, 0.44],
    coatRack: [0.6, 1.69, 0.6], rug: [2.83, 0.02, 1.66], paneling: [1, 1.19, 0.06], bench: [0.8, 0.94, 0.4] };
  const TO_SET = { wood: 'wood', woodDark: 'dark', iron: 'iron', cloth: 'cloth', clothDark: 'cloth', clothGreen: 'cloth', paper: 'paper', glow: 'glow' };
  const tc = new THREE.Color();
  function kp(name, x, y0, z, ry, sx, sy, sz, tint) {
    sx = sx || 1; sy = sy || sx; sz = sz || sx; q4.setFromEuler(e4.set(0, ry || 0, 0)); m4.compose(new THREE.Vector3(x, F + y0, z), q4, new THREE.Vector3(sx, sy, sz));
    const node = pack && pack.scene.getObjectByName(name), meshes = [];
    if (node) node.traverse((o) => { if (o.isMesh) meshes.push(o); });
    else { const s = SIZE[name], g = BOX(s[0], s[1], s[2]); g.translate(0, s[1] / 2, 0); meshes.push({ geometry: g, material: { name: 'wood', color: tc.set(WOOD).clone() } }); }
    for (const o of meshes) {
      const set = TO_SET[o.material.name] || 'wood', g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      const P = g.attributes.position, n = P.count, c = new Float32Array(n * 3), base = o.material.color; tc.copy(base); if (tint) tc.multiply(new THREE.Color(tint));
      for (let i = 0; i < n; i++) { const y = P.getY(i) * sy, hsh = Math.sin(P.getX(i) * 12.9898 + P.getZ(i) * 78.233 + y * 37.719) * 43758.5453, nz = 0.9 + 0.1 * (hsh - Math.floor(hsh));
        const k = (set === 'glow' ? 1 : (0.62 + 0.38 * Math.min(1, (y0 + y) / 0.55)) * nz); c[i * 3] = tc.r * k; c[i * 3 + 1] = tc.g * k; c[i * 3 + 2] = tc.b * k; }
      g.applyMatrix4(m4); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); sets[set].push(g); }
  }
  // its box in world.solid: half-sizes (hx, hz) turned with it (a quarter turn swaps them)
  const kSolid = (name, x, z, ry, s, h) => { const d = SIZE[name], q = Math.abs(Math.sin(ry || 0)) > 0.7, hx = (q ? d[2] : d[0]) * (s || 1) / 2, hz = (q ? d[0] : d[2]) * (s || 1) / 2; return solid(x - hx, 0, z - hz, x + hx, h || d[1], z + hz); };

  // ---- chair: a Kenney chair (front towards +z at ry 0) ----
  function chair(x, z, ry, tint) { kp('chair', x, 0, z, ry, 1, 1, 1, tint); solid(x - 0.22, 0, z - 0.22, x + 0.22, 0.5, z + 0.22); }
  // ---- floor: boards, painted (end joints, nails, grain, a worn path) ----
  const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const plank = (() => { const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), r = rnd(7), B = W / 8; /* 8 boards of 15 cm across 1.2 m */
    for (let i = 0; i < 8; i++) { let x = -r() * W; while (x < W) { const len = W * (0.45 + r() * 0.7), l = 21 + r() * 5; g.fillStyle = `hsl(${25 + r() * 5}, ${28 + r() * 8}%, ${l}%)`; g.fillRect(x, i * B, len, B);
        for (let k = 0; k < 26; k++) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '25,14,6,' : '120,85,50,') + (0.05 + r() * 0.1) + ')'; g.fillRect(x + r() * len, i * B + 2 + r() * (B - 4), 30 + r() * 90, 1 + r()); }
        if (r() > 0.6) { g.fillStyle = 'rgba(30,16,6,0.35)'; g.beginPath(); g.ellipse(x + r() * len, i * B + B / 2, 6 + r() * 5, 3, 0, 0, 7); g.fill(); } /* a knot */
        g.fillStyle = 'rgba(14,7,2,0.8)'; g.fillRect(x, i * B, 2, B); g.fillStyle = 'rgba(35,25,15,0.9)'; for (const nx of [x + 7, x + len - 9]) for (const ny of [i * B + 14, i * B + B - 16]) g.fillRect(nx, ny, 3, 3); /* the joint, nails */
        x += len; }
      g.fillStyle = 'rgba(12,6,2,0.85)'; g.fillRect(0, i * B + B - 2, W, 2); g.fillStyle = 'rgba(255,220,170,0.06)'; g.fillRect(0, i * B, W, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const rw = ROOM.x1 - ROOM.x0, rd = ROOM.z1 - ROOM.z0, cx = (ROOM.x0 + ROOM.x1) / 2, cz = (ROOM.z0 + ROOM.z1) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(rw + 0.1, rd + 0.1), new THREE.MeshStandardMaterial({ map: plank, roughness: 0.88 })); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, F + 0.012, cz); floor.name = 'office-floor';
  floor.material.map.repeat.set(rw / 1.2, rd / 1.2);

  // ---- the room's own walls and ceiling: vertical boards on every side, darker at the foot and under the ceiling, one
  // mesh (the building's walls are single-sided and showed the street through from inside) ----
  const boards = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = rnd(11), B = 256 / 4; /* 4 boards across 1.2 m, floor to ceiling */
    for (let i = 0; i < 4; i++) { const l = 24 + r() * 9; g.fillStyle = `hsl(${24 + r() * 6}, ${26 + r() * 12}%, ${l}%)`; g.fillRect(i * B, 0, B, 512);
      for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '25,14,6,' : '130,95,60,') + (0.04 + r() * 0.1) + ')'; g.fillRect(i * B + 2 + r() * (B - 4), r() * 512, 1 + r(), 40 + r() * 140); }
      if (r() > 0.4) { g.fillStyle = 'rgba(30,16,6,0.3)'; g.beginPath(); g.ellipse(i * B + B / 2, r() * 512, 4, 8, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(12,6,2,0.85)'; g.fillRect(i * B, 0, 2.5, 512); g.fillStyle = 'rgba(255,220,170,0.07)'; g.fillRect(i * B + 2.5, 0, 2, 512);
      g.fillStyle = 'rgba(30,22,14,0.9)'; for (const ny of [40, 300, 470]) g.fillRect(i * B + B / 2 - 1.5, ny, 3, 3); }
    let gr = g.createLinearGradient(0, 512, 0, 400); gr.addColorStop(0, 'rgba(8,4,2,0.55)'); gr.addColorStop(1, 'rgba(8,4,2,0)'); g.fillStyle = gr; g.fillRect(0, 400, 256, 112); /* the foot */
    gr = g.createLinearGradient(0, 0, 0, 90); gr.addColorStop(0, 'rgba(8,4,2,0.5)'); gr.addColorStop(1, 'rgba(8,4,2,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 90); /* under the ceiling */
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const shellParts = [];
  function wall(ax, az, bx2, bz, y0, y1, shade) { // a vertical quad from (ax, az) to (bx2, bz), y0..y1 above the floor; u in boards, v floor to ceiling
    const len = Math.hypot(bx2 - ax, bz - az), g = new THREE.BufferGeometry(), u0 = (ax + az) / 1.2, u1 = u0 + len / 1.2, v0 = 1 - y0 / CEIL, v1 = 1 - y1 / CEIL;
    g.setAttribute('position', new THREE.Float32BufferAttribute([ax, F + y0, az, bx2, F + y0, bz, bx2, F + y1, bz, ax, F + y0, az, bx2, F + y1, bz, ax, F + y1, az], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 1 - v0, u1, 1 - v0, u1, 1 - v1, u0, 1 - v0, u1, 1 - v1, u0, 1 - v1], 2));
    const s = shade || 1; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(18).fill(s), 3)); g.computeVertexNormals(); shellParts.push(g); }
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = ROOM, ST0 = { x: -6.8, z: 30.3 }; /* (the box round the model's stairs: x -6.8..X1, z 30.3..Z1) */
  const d0 = rec.door.x0, d1 = rec.door.x1, DH = doorTop - F;
  wall(X0, Z0, d0, Z0, 0, CEIL); wall(d0, Z0, d1, Z0, DH, CEIL); wall(d1, Z0, X1, Z0, 0, CEIL); /* the front, round the door */
  wall(X1, Z0, X1, ST0.z, 0, CEIL); wall(X0, Z1, X0, Z0, 0, CEIL); wall(ST0.x, Z1, X0, Z1, 0, CEIL); /* right, left, back */
  wall(X1, ST0.z, ST0.x, ST0.z, 0, CEIL, 0.92); wall(ST0.x, ST0.z, ST0.x, Z1, 0, CEIL, 0.92); /* the stair's boxing */
  { const g = new THREE.PlaneGeometry(rw + 0.1, rd + 0.1); g.rotateX(Math.PI / 2); g.translate(cx, F + CEIL, cz); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rw / 1.2, 0.35 + uv.getY(i) * 0.3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(0.55), 3)); shellParts.push(g); } /* the ceiling, darker */
  const shell = new THREE.Mesh(mergeGeometries(shellParts.map((g) => g.index ? g.toNonIndexed() : g)), new THREE.MeshStandardMaterial({ map: boards, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  shell.name = 'office-walls'; const ceil = shell; /* (one mesh: the walls and the ceiling) */
  // beams across the ceiling and a post-and-beam frame at the corners; a door frame; a skirting board
  for (let z = Z0 + 0.6; z < Z1; z += 1.6) bx('dark', WOOD2, cx, CEIL - 0.2, z, rw, 0.2, 0.18);
  bx('dark', WOOD2, cx, CEIL - 0.14, Z0 + 0.07, rw, 0.14, 0.14); bx('dark', WOOD2, cx, CEIL - 0.14, Z1 - 0.07, rw, 0.14, 0.14);
  for (const [px, pz] of [[X0 + 0.07, Z0 + 0.07], [X1 - 0.07, Z0 + 0.07], [X0 + 0.07, Z1 - 0.07], [ST0.x - 0.07, ST0.z - 0.07]]) bx('dark', WOOD2, px, 0, pz, 0.14, CEIL, 0.14);
  for (const x of [d0 - 0.06, d1 + 0.06]) bx('dark', WOOD2, x, 0, Z0 - 0.02, 0.12, DH + 0.1, 0.2); bx('dark', WOOD2, (d0 + d1) / 2, DH, Z0 - 0.02, d1 - d0 + 0.24, 0.12, 0.2); /* the door's frame */
  bx('dark', WOOD2, (d0 + d1) / 2, 0, Z0 - 0.05, d1 - d0, 0.04, 0.22); /* its sill */
  // wainscot: Kenney panelling round the foot of every wall, a rail along its top
  const wains = (ax, az, bx2, bz, ry) => { const len = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(len)), s = len / n;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; kp('paneling', ax + (bx2 - ax) * t, 0, az + (bz - az) * t, ry, s, 0.8, 1, 0x8a8a8a); }
    bx('dark', WOOD2, (ax + bx2) / 2, 0.93, (az + bz) / 2, Math.abs(bx2 - ax) + 0.06, 0.05, Math.abs(bz - az) + 0.06); };
  wains(X0, Z0 + 0.03, d0 - 0.12, Z0 + 0.03, 0); wains(d1 + 0.12, Z0 + 0.03, X1, Z0 + 0.03, 0); wains(X1 - 0.03, Z0, X1 - 0.03, ST0.z, -Math.PI / 2);
  wains(X0 + 0.03, Z0, X0 + 0.03, Z1, Math.PI / 2); wains(X0, Z1 - 0.03, ST0.x, Z1 - 0.03, Math.PI); wains(ST0.x, ST0.z - 0.03, X1, ST0.z - 0.03, 0); wains(ST0.x - 0.03, ST0.z, ST0.x - 0.03, Z1, -Math.PI / 2);
  // the stair's boxing has a plank door (to the floor above, not furnished)
  bx('dark', 0x3e281a, -5.3, 0, ST0.z - 0.04, 0.9, 2.1, 0.05); for (const y of [0.35, 1.75]) bx('dark', 0x34221a, -5.3, y, ST0.z - 0.07, 0.86, 0.12, 0.03); put('brass', CYL(0.03, 0.03, 0.05, 10), BRASS, -5.65, F + 1.0, ST0.z - 0.1, 0, Math.PI / 2);
  kp('rug', -6.55, 0.008, 28.15, 0, 1, 1, 1); /* the rug under the visitors' chairs and the front of the desk */

  // ---- the sheriff's desk (Kenney; drawers towards him), lamp, ledger, chair ----
  const D = { x: 6.6, z: 29.0 }; /* (the desk's middle; x is minus this) */
  kp('desk', -D.x, 0, D.z, 0, 1, 1, 1); kSolid('desk', -D.x, D.z, 0, 1, 0.78);
  chair(-7.5, 29.85, Math.PI + 0.5, 0xd8c8b8); /* the sheriff's chair, pushed back from the desk */
  chair(-7.05, 27.6, 0.3); chair(-6.0, 27.5, -0.15, 0xe0d0c0); /* two visitors' chairs facing the desk */
  bx('paper', 0xc9b98c, -D.x + 0.25, 0.77, D.z - 0.1, 0.4, 0.025, 0.28, 0.2); bx('cloth', 0x3a2418, -D.x + 0.25, 0.795, D.z - 0.1, 0.38, 0.03, 0.26, 0.2); /* a ledger, shut */
  bx('paper', 0xd8c9a0, -D.x - 0.35, 0.77, D.z - 0.08, 0.3, 0.008, 0.22, -0.4); bx('paper', 0xcdbd94, -D.x - 0.3, 0.778, D.z - 0.12, 0.22, 0.006, 0.3, 0.15); /* papers */
  put('iron', CYL(0.012, 0.012, 0.16, 6), IRON, -D.x - 0.12, F + 0.79, D.z + 0.05, 0, 0, 1.5); /* a pen */
  put('dark', CYL(0.035, 0.03, 0.1, 10), 0x2a1a10, -D.x - 0.6, F + 0.82, D.z + 0.15); put('cloth', CYL(0.033, 0.033, 0.012, 10), 0x6a3a14, -D.x - 0.6, F + 0.86, D.z + 0.15); /* a whisky glass, half full */
  // the desk lamp: a brass base, a glass chimney that glows
  put('brass', CYL(0.09, 0.11, 0.05, 12), BRASS, -D.x + 0.5, F + 0.795, D.z + 0.2); put('brass', CYL(0.06, 0.08, 0.1, 12), BRASS, -D.x + 0.5, F + 0.865, D.z + 0.2);
  put('glow', CYL(0.05, 0.06, 0.2, 12), 0xffe0a0, -D.x + 0.5, F + 0.995, D.z + 0.2); put('brass', CYL(0.035, 0.07, 0.05, 12), BRASS, -D.x + 0.5, F + 1.135, D.z + 0.2);

  // ---- the gun rack on the back wall: a board, two rails, pegs, three rifles lying on them ----
  const RK = { x: -7.75, z: ROOM.z1 - 0.05 };
  bx('dark', WOOD2, RK.x, 1.0, RK.z, 1.6, 1.0, 0.05); bx('wood', WOOD, RK.x, 1.95, RK.z - 0.01, 1.7, 0.05, 0.08); bx('wood', WOOD, RK.x, 0.97, RK.z - 0.01, 1.7, 0.05, 0.08);
  for (const [i, py] of [1.3, 1.6, 1.88].entries()) {
    for (const px of [-0.6, 0.4]) bx('iron', IRON, RK.x + px, py - 0.04, RK.z - 0.1, 0.04, 0.04, 0.12); /* pegs */
    const rz = RK.z - 0.12, ry0 = F + py + 0.02;
    put('iron', CYL(0.014, 0.014, 0.95, 8), IRON, RK.x - 0.27, ry0 + 0.015, rz, 0, 0, Math.PI / 2); /* barrel */
    put('wood', BOX(0.5, 0.055, 0.04), 0x7a4b25, RK.x + 0.5, ry0 - 0.01, rz); /* stock */
    put('wood', BOX(0.4, 0.035, 0.035), 0x6a4020, RK.x - 0.5, ry0 + 0.005, rz); /* fore-end */
    put('brass', BOX(0.06, 0.05, 0.045), BRASS, RK.x + 0.15, ry0 + 0.01, rz); /* the action */
  }

  // the model's own stairs, against the back wall (to a floor above that is not furnished): a solid block
  solid(-6.8, 0, 30.3, -3.5, 2.7, ROOM.z1 + 0.1); office.parts.stairs = true;
  // ---- the stove: pot-bellied, with a pipe to the ceiling, and a glowing door ----
  const ST = { x: -4.25, z: 27.2 };
  put('iron', CYL(0.28, 0.28, 0.7, 14), IRON, ST.x, F + 0.55, ST.z); put('iron', CYL(0.3, 0.25, 0.1, 14), IRON, ST.x, F + 0.95, ST.z); put('iron', CYL(0.1, 0.1, 0.12, 12), IRON, ST.x, F + 1.05, ST.z);
  for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) put('iron', BOX(0.06, 0.2, 0.06), IRON, ST.x + lx, F + 0.1, ST.z + lz);
  put('iron', CYL(0.05, 0.05, CEIL - 1.1, 8), IRON, ST.x, F + 1.1 + (CEIL - 1.1) / 2, ST.z);
  put('glow', BOX(0.02, 0.16, 0.2), 0xff7a20, ST.x - 0.285, F + 0.55, ST.z); /* its door, glowing */
  solid(ST.x - 0.34, 0, ST.z - 0.34, ST.x + 0.34, 1.2, ST.z + 0.34);
  bx('wood', WOOD2, ST.x + 0.0, 0.0, ST.z + 0.62, 0.5, 0.35, 0.35); for (let i = 0; i < 4; i++) put('wood', CYL(0.06, 0.06, 0.34, 8), 0x7a5230, ST.x - 0.12 + i * 0.08, F + 0.42, ST.z + 0.62, 0, 0, 0, 0); /* a woodbox of logs */

  // ---- a shelf of ledgers on the front wall, left of the door, and a coat rack ----
  // two Kenney bookcases of ledgers and books (Kenney's books, turned and shuffled; leather-bound ledgers between)
  const r3 = rnd(3), ledg = [0x3a2418, 0x4a241c, 0x2a3328, 0x40321e, 0x2c2630];
  for (const bxx of [-4.55, -5.37]) { const bz = Z0 + 0.06 + 0.25; kp('bookcase', bxx, 0, bz, 0, 1, 1, 1, bxx < -5 ? 0xc8b8a8 : 0xffffff); kSolid('bookcase', bxx, bz, 0);
    for (const sy of [0.27, 0.75, 1.23]) { let x = bxx - 0.32; while (x < bxx + 0.24) { if (r3() > 0.45) { kp('books', x + 0.15, sy, bz + 0.02, (r3() - 0.5) * 0.2 + (r3() > 0.5 ? Math.PI : 0), 0.95, 0.95 + r3() * 0.2, 0.95); x += 0.31; }
      else { const w = 0.04 + r3() * 0.04, h = 0.22 + r3() * 0.1; bx('cloth', ledg[Math.floor(r3() * 5)], x + w / 2, sy, bz + 0.02, w, h, 0.26); x += w + 0.006; } if (r3() > 0.8) x += 0.1; } } }
  kp('books', -4.6, 1.76, Z0 + 0.3, 0.3, 1, 1, 1); /* a pile on top */
  // a Kenney coat rack with the deputy's hat on it, and a side table of drawers under the posters, a jug and a cup on it
  const CR = { x: -3.95, z: Z0 + 0.95 };
  kp('coatRack', CR.x, 0, CR.z, 0.4, 1, 1, 1, 0xb8a898);
  put('dark', CYL(0.17, 0.17, 0.02, 14), 0x3a2a1c, CR.x + 0.2, F + 1.5, CR.z, 0); put('dark', CYL(0.09, 0.11, 0.11, 14), 0x3a2a1c, CR.x + 0.2, F + 1.56, CR.z, 0); /* a hat on a hook */
  solid(CR.x - 0.18, 0, CR.z - 0.18, CR.x + 0.18, 1.7, CR.z + 0.18);
  const TB = { x: -9.5, z: Z0 + 0.06 + 0.22 }; kp('sideTable', TB.x, 0, TB.z, 0, 1, 1, 1); kSolid('sideTable', TB.x, TB.z, 0);
  put('cloth', CYL(0.07, 0.09, 0.24, 12), 0x8a7a64, TB.x - 0.25, F + 0.89, TB.z); put('cloth', CYL(0.04, 0.07, 0.06, 12), 0x8a7a64, TB.x - 0.25, F + 1.04, TB.z); /* a stoneware jug */
  put('iron', CYL(0.04, 0.035, 0.08, 10), 0x5a5a58, TB.x + 0.05, F + 0.81, TB.z + 0.05); /* a tin cup */
  kp('books', TB.x + 0.3, 0.77, TB.z, -0.2, 1, 1, 1);
  // a Kenney bench for whoever waits, against the right wall under the posters
  kp('bench', X1 - 0.06 - 0.2, 0, 29.0, -Math.PI / 2, 1.3, 1, 1, 0xb0a090); kSolid('bench', X1 - 0.26, 29.0, -Math.PI / 2, 1.3, 0.5);

  // ---- the jail cell (back right): iron bars, a cot, a bucket ----
  const C = { x0: ROOM.x0, x1: -8.7, z0: 28.4, z1: ROOM.z1 }, GAP = [-10.55, -9.55], BH = 2.5;
  const bars = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.11)); for (let i = 0; i <= n; i++) { const t = i / n; put('iron', CYL(0.014, 0.014, BH, 6), IRON, x0 + (x1 - x0) * t, F + BH / 2, z0 + (z1 - z0) * t); }
    for (const y of [0.12, 1.0, BH]) { const a = Math.atan2(-(z1 - z0), x1 - x0); put('iron', BOX(len, 0.05, 0.05), IRON, (x0 + x1) / 2, F + y, (z0 + z1) / 2, a); } };
  bars(C.x0 + 0.03, C.z0, GAP[0], C.z0); bars(GAP[1], C.z0, C.x1, C.z0); bars(C.x1, C.z0, C.x1, C.z1 - 0.03);
  put('iron', BOX(0.07, BH, 0.07), IRON, GAP[0], F + BH / 2, C.z0); put('iron', BOX(0.07, BH, 0.07), IRON, GAP[1], F + BH / 2, C.z0); put('iron', BOX(0.07, BH, 0.07), IRON, C.x1, F + BH / 2, C.z0); put('iron', BOX(0.07, BH, 0.07), IRON, C.x1, F + BH / 2, C.z1 - 0.03);
  solid(C.x0, 0, C.z0 - 0.04, GAP[0], BH, C.z0 + 0.04); solid(GAP[1], 0, C.z0 - 0.04, C.x1 + 0.04, BH, C.z0 + 0.04); solid(C.x1 - 0.04, 0, C.z0, C.x1 + 0.04, BH, C.z1);
  for (const [lx, lz] of [[-0.36, -0.9], [0.36, -0.9], [-0.36, 0.9], [0.36, 0.9]]) bx('dark', WOOD2, -11.2 + lx, 0, 30.3 + lz, 0.07, 0.36, 0.07); /* the cot: legs, */
  for (const lx of [-0.37, 0.37]) bx('dark', WOOD2, -11.2 + lx, 0.26, 30.3, 0.06, 0.12, 1.9); for (const lz of [-0.93, 0.93]) bx('dark', WOOD2, -11.2, 0.26, 30.3 + lz, 0.8, 0.12, 0.06); /* rails, */
  bx('cloth', 0x6a5e48, -11.2, 0.3, 30.3, 0.7, 0.1, 1.8); bx('cloth', 0x4e2c22, -11.2, 0.4, 30.05, 0.72, 0.035, 1.15, 0.03); bx('cloth', 0x5a2f24, -11.2, 0.43, 30.65, 0.72, 0.05, 0.16); /* a straw tick, a wool blanket turned down */
  bx('cloth', 0x8a7e66, -11.2, 0.4, 30.98, 0.46, 0.09, 0.3, 0.06); /* a pillow */
  solid(-11.62, 0, 29.35, -10.78, 0.5, 31.25);
  put('iron', CYL(0.13, 0.11, 0.26, 12), 0x55565a, -9.25, F + 0.13, 31.1); /* the bucket */
  // the cell's door: bars hung from a pivot at its hinge, swinging into the room
  const doorG = new THREE.Group(); doorG.name = 'office-cell-door'; doorG.position.set(GAP[1], F, C.z0);
  { const w = GAP[1] - GAP[0], parts = []; const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
    for (let i = 1; i < 9; i++) add(new THREE.CylinderGeometry(0.014, 0.014, BH, 6), -w * i / 9, BH / 2, 0);
    add(new THREE.BoxGeometry(0.05, BH, 0.05), -0.03, BH / 2, 0); add(new THREE.BoxGeometry(0.05, BH, 0.05), -w + 0.03, BH / 2, 0);
    for (const y of [0.12, 1.0, BH - 0.03]) add(new THREE.BoxGeometry(w, 0.05, 0.05), -w / 2, y, 0);
    add(new THREE.BoxGeometry(0.1, 0.12, 0.06), -w + 0.12, 1.0, 0); /* the lock */
    const mesh = new THREE.Mesh(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g.toNonIndexed(); }).map((g) => { g.computeVertexNormals(); return g; })), new THREE.MeshStandardMaterial({ color: IRON, roughness: 0.55, metalness: 0.6 })); doorG.add(mesh); }
  scene.add(doorG);
  world.solid.push(cellDoorBox); cellDoorBox.min.y = F - 0.2; cellDoorBox.max.y = F + BH; /* (shut at the start) */

  // ---- the hanging lamp over the room's middle (the light is up in it) ----
  put('iron', CYL(0.006, 0.006, 0.35, 5), IRON, -7.6, F + CEIL - 0.18, 28.1); put('brass', CYL(0.05, 0.16, 0.12, 12), BRASS, -7.6, F + CEIL - 0.42, 28.1); light.position.y = F + CEIL - 0.55;
  put('glow', CYL(0.07, 0.07, 0.17, 12), 0xffe2a8, -7.6, F + CEIL - 0.5, 28.1); put('brass', CYL(0.07, 0.05, 0.04, 12), BRASS, -7.6, F + CEIL - 0.6, 28.1);

  // ---- wanted posters ----
  function poster(i, x, y, z, ry) {
    const W = 256, H = 340, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), [nm, rew, why] = OUTLAWS[i]; let s = 17 + i * 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#d6c496'; g.fillRect(0, 0, W, H); for (let k = 0; k < 900; k++) { g.fillStyle = 'rgba(' + (90 + r() * 40 | 0) + ',60,20,' + r() * 0.06 + ')'; g.fillRect(r() * W, r() * H, 2 + r() * 8, 2 + r() * 8); }
    g.strokeStyle = '#3a2410'; g.lineWidth = 4; g.strokeRect(10, 10, W - 20, H - 20); g.lineWidth = 1.5; g.strokeRect(17, 17, W - 34, H - 34);
    g.fillStyle = '#2a1608'; g.textAlign = 'center'; g.font = 'bold 50px Georgia, serif'; g.fillText('WANTED', W / 2, 70);
    g.fillStyle = '#b8a67a'; g.fillRect(48, 88, W - 96, 116); g.strokeRect(48, 88, W - 96, 116); // a made-up face: hat, head, shoulders
    g.fillStyle = '#3a2a1a'; g.beginPath(); g.ellipse(W / 2, 120, 40, 8, 0, 0, 7); g.fill(); g.fillRect(W / 2 - 22, 98, 44, 22);
    g.fillStyle = '#6a5436'; g.beginPath(); g.ellipse(W / 2, 148, 24, 30, 0, 0, 7); g.fill(); g.fillStyle = '#2f2214'; g.beginPath(); g.ellipse(W / 2, 195, 52, 30, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#2a1608'; g.font = 'bold 24px Georgia, serif'; g.fillText(nm, W / 2, 238); g.font = 'italic 17px Georgia, serif'; g.fillText(why, W / 2, 262);
    g.font = 'bold 20px Georgia, serif'; g.fillText('REWARD', W / 2, 295); g.font = 'bold 30px Georgia, serif'; g.fillText(rew, W / 2, 326);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.45), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'office-poster-' + i; m.userData.outlaw = nm; return m;
  }
  const posters = [poster(0, ROOM.x1 - 0.015, F + 1.55, 28.3, -Math.PI / 2), poster(1, ROOM.x1 - 0.015, F + 1.5, 29.0, -Math.PI / 2), poster(2, ROOM.x1 - 0.015, F + 1.58, 29.7, -Math.PI / 2),
    poster(3, -10.4, F + 1.55, ROOM.z0 + 0.015, 0), poster(4, -9.5, F + 1.55, ROOM.z0 + 0.015, 0), poster(5, -8.6, F + 1.5, ROOM.z0 + 0.015, 0)];
  posters.forEach((p, i) => { p.rotation.z = (i % 2 ? 1 : -1) * 0.02; scene.add(p);
    const nx = Math.sin(p.rotation.y), nz = Math.cos(p.rotation.y), P = p.position; /* (each held off the boards by a shadow behind it, a nail at the top) */
    put('dark', BOX(0.35, 0.46, 0.004), 0x1e140c, P.x - nx * 0.008 + nz * 0.012, P.y - 0.014, P.z - nz * 0.008 - nx * 0.012, p.rotation.y, 0, p.rotation.z);
    for (const s of [-1, 1]) put('iron', CYL(0.008, 0.008, 0.012, 6), IRON, P.x + nx * 0.004 + s * nz * 0.14, P.y + 0.2, P.z + nz * 0.004 - s * nx * 0.14, p.rotation.y, Math.PI / 2); });

  // ---- merge and add ----
  const root = new THREE.Group(); root.name = 'office'; scene.add(root);
  const mats = { wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 }), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }), glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xffa040, emissiveIntensity: 1.6 }),
    paper: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }) };
  for (const k in sets) if (sets[k].length) { const geo = mergeGeometries(sets[k].map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; })); const m = new THREE.Mesh(geo, mats[k]); m.name = 'office-' + k; root.add(m); }
  root.add(floor); root.add(ceil);
  // painted shadow on the floor: darker along the walls and under everything that stands on it (one see-through plane)
  const shade = (() => { const W = 512, H = Math.round(W * rd / rw), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), sx = W / rw, sz = H / rd;
    const at = (x, z) => [(x - X0) * sx, (z - Z0) * sz], E = 0.4 * sx;
    for (const [x0, y0, x1, y1] of [[0, 0, 0, E], [0, H, 0, H - E], [0, 0, E, 0], [W, 0, W - E, 0]]) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.filter = 'blur(7px)'; g.fillStyle = 'rgba(0,0,0,0.6)';
    const blob = (x, z, w, d, a) => { const [u, v] = at(x - w / 2, z - d / 2); g.globalAlpha = a || 1; g.fillRect(u, v, w * sx, d * sz); g.globalAlpha = 1; };
    blob(-6.6, 29.0, 1.5, 0.8); blob(-4.96, Z0 + 0.3, 1.7, 0.6); blob(TB.x, TB.z, 1.1, 0.5); blob(X1 - 0.26, 29.0, 0.45, 1.05, 0.7); blob(-4.25, 27.2, 0.75, 0.75); blob(-4.25, 27.82, 0.55, 0.4, 0.8);
    blob(-11.2, 30.3, 0.85, 1.95); blob((ST0.x + X1) / 2, ST0.z + 0.2, X1 - ST0.x, 0.6); blob(CR.x, CR.z, 0.35, 0.35, 0.6); blob(-7.75, Z1 - 0.1, 1.7, 0.25, 0.6);
    for (const [x, z] of [[-7.5, 29.85], [-7.05, 27.6], [-6.0, 27.5]]) blob(x, z, 0.42, 0.42, 0.55);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const shadeM = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  shadeM.rotation.x = -Math.PI / 2; shadeM.position.set(cx, F + 0.03, cz); shadeM.name = 'office-shade'; shadeM.renderOrder = 1; root.add(shadeM);
  // daylight through the door: a soft warm patch on the boards, and dust drifting in it (both fade with world.daylight)
  const sunC = document.createElement('canvas'); sunC.width = 64; sunC.height = 128; { const g = sunC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(14, 0); g.lineTo(50, 0); g.lineTo(64, 128); g.lineTo(0, 128); g.fill(); }
  const sunT = new THREE.CanvasTexture(sunC), sun = new THREE.Mesh(new THREE.PlaneGeometry((d1 - d0) * 1.6, 2.2), new THREE.MeshBasicMaterial({ map: sunT, color: 0xffc98a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  sun.rotation.x = -Math.PI / 2; sun.position.set((d0 + d1) / 2, F + 0.035, Z0 + 1.1); sun.name = 'office-sun'; sun.renderOrder = 2; root.add(sun);
  const NDUST = 70, dustP = new Float32Array(NDUST * 3), dust0 = new Float32Array(NDUST * 4), rD = rnd(21);
  for (let i = 0; i < NDUST; i++) { dust0[i * 4] = d0 - 0.4 + rD() * (d1 - d0 + 0.8); dust0[i * 4 + 1] = F + 0.3 + rD() * 2.0; dust0[i * 4 + 2] = Z0 + 0.15 + rD() * 2.2; dust0[i * 4 + 3] = rD() * 6.28; }
  const dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
  const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xffe2b0, size: 0.009, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.name = 'office-dust'; dust.frustumCulled = false; root.add(dust); posters.forEach((p) => { p.receiveShadow = true; }); doorG.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  office.parts.posters = posters.length; office.parts.meshes = root.children.length; office.built = true; office.ready = true;
  office.cell = { x: -9.6, z: 30.0, yaw: Math.atan2(-(-6.6 - -9.6), -(29.0 - 30.0)) } /* (facing out through the bars, towards the desk) */;

  
  return { update(dt, t) {
    const near = player && player.position && Math.hypot(player.position.x - cx, player.position.z - cz) < 30;
    light.intensity = near ? 4.2 + Math.sin(t * 7.3) * 0.12 + Math.sin(t * 13.1 + 1) * 0.08 : 0;
    const day = world.daylight == null ? 1 : world.daylight; sun.material.opacity = 0.2 * day; dust.visible = !!near;
    if (near) { dust.material.opacity = 0.06 + 0.3 * day; for (let i = 0; i < NDUST; i++) { const ph = dust0[i * 4 + 3] + t * 0.15;
      dustP[i * 3] = dust0[i * 4] + Math.sin(ph * 1.3) * 0.12; dustP[i * 3 + 1] = dust0[i * 4 + 1] + Math.sin(ph) * 0.18; dustP[i * 3 + 2] = dust0[i * 4 + 2] + Math.cos(ph * 0.9) * 0.12; } dustG.attributes.position.needsUpdate = true; }
    const want = target ? -Math.PI / 2 : 0; if (Math.abs(angle - want) > 1e-3) { const step = dt * 2.2; angle += Math.max(-step, Math.min(step, want - angle)); if (Math.abs(angle - want) < 1e-3) angle = want; doorG.rotation.y = angle; }
    // (0.6.0) the camera stays in the room while he is in it: behind him it could sit in a wall or go out of the doorway,
    // and the building's walls, seen from outside them, show straight through (the owner: "transparent on the inside")
    const R = office.room, p = player.position, cam = ctx.camera;
    if (cam && p.x > R.min.x && p.x < R.max.x && p.z > R.min.z && p.z < R.max.z && p.y < R.max.y) {
      const M = 0.3, c = cam.position, x = Math.min(R.max.x - M, Math.max(R.min.x + M, c.x)), z = Math.min(R.max.z - M, Math.max(R.min.z + M, c.z)), y = Math.min(R.max.y - 0.25, c.y);
      if (x !== c.x || z !== c.z || y !== c.y) { c.set(x, y, z); cam.lookAt(p.x, p.y + 1.45, p.z); }
    }
  } };
}
