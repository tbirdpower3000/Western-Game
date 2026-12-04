// Copper Creek: the sheriff and being wanted (0.6.0). A feature of its own (js/features/law.js): setup(ctx) returns { update }.
// It follows docs/law-contract.md ("law.js gives"); it talks to the townsfolk (npcs.js) and the sheriff's office (office.js)
// only through window events and world.office, and does nothing harmful when either is missing.
//   The sheriff: a townsman figure (models/people/townsman.glb, the cowboy if that is missing) in darker clothes, with a hat,
//   a brass star and a small revolver made here. Clips from models/anims.glb, as the townsfolk use them.
//   At rest he stands at his desk (world.office.spawn; by the door at (-8.7, 20.6) if there is no office).
//   'cc-crime-reported': 4 s later ("he grabs his gun") he comes out hunting. He goes, by a route round world.solid, to where
//   the player was last seen; while he can see him (an eye-to-eye line clear of every box of world.solid, 45 m or less) he
//   chases him; at 25 m or less he stops, aims 0.6 s and shoots every 1.4 s. A hit (more likely near, less likely when the
//   player runs) sends 'cc-hurt' { amount: 1, from, by: 'sheriff' }. Out of sight he searches where he last saw him; 45 s
//   out of sight in all and he gives up ("The sheriff has lost your trail"), walks back, and wanted ends.
//   A 'cc-shot' fired within 35 m of him while he is at rest sends him to look (that alone does not make the player wanted).
//   'cc-down' while wanted: the player comes to in the office's cell, the door shut; 6 s later the sheriff lets him out with
//   a word. Shot (a capsule round him, tested against the shot's line, as the townsfolk are): 4 hits, the last one kills;
//   a hit makes the player wanted at once (he saw it himself); his killing fires 'cc-npc-down' { role: 'sheriff' } so
//   witnesses can report it. A new sheriff at dawn (world.daylight rising past 0.5) or after 6 minutes.
//   The law's line on screen, top centre under the story's line (#cc-obj): a witness running, WANTED, the trail lost.
// Routes: a fixed grid over the town (0.5 m cells), planned with A* on arrays made once; nothing is made per picture.
// For checks: world.law = { wanted, state, sheriff: { root, hp, alive, capsule() }, debug }.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const URL_OF = (f) => new URL('../../models/' + f, import.meta.url).href;
const DOOR = { x: -8.7, z: 20.6 }; /* (the street outside the sheriff's door, if there is no office part) */
const HEIGHT = 1.86, RADIUS = 0.34, PLAYER_R = 0.3, EYE = 1.6, P_EYE = 1.5, KNEE = 0.45, TALL = 1.75, GROUND = -0.5;
const WALK = 1.4, JOG = 3.4, SPRINT = 5.2, NAT = { Walk_Loop: 1.45, Jog_Fwd_Loop: 3.4, Sprint_Loop: 5.6 };
const CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Pistol_Idle_Loop', 'Pistol_Aim_Neutral', 'Pistol_Shoot', 'Hit_Chest', 'Death01'];
const ONCE = { Pistol_Shoot: 1, Hit_Chest: 1, Death01: 1 };
const LINES = { witness: 'A witness is running to the sheriff', wanted: 'WANTED: the sheriff is after you', lost: 'The sheriff has lost your trail', jail: 'Sheriff: Sober up and keep that iron holstered, Callahan.' };
const ACTIVE = { hunting: 1, shooting: 1, searching: 1 }, REST = { desk: 1, returning: 1, looking: 1 };
// the route grid: x -70..70, z -45..75 in half metres
const CELL = 0.5, GX0 = -70, GZ0 = -45, GW = 280, GH = 240, N = GW * GH, PAD = 0.26; /* (a little narrower than he is: the office door is 1.3 m wide; settle() keeps his full width off the walls) */

export async function setup(ctx) {
  const { THREE, scene, world, player } = ctx;
  const P = player.position, PS = player.state;
  const tune = { delay: 4, see: 45, shoot: 25, aim: 0.6, every: 1.4, lost: 45, look: 35, hp: 4, jail: 6, respawn: 360, lostLine: 4, speech: 6 };

  // ---- the figure ----
  const loader = new GLTFLoader();
  let fileName = 'people/townsman.glb', g;
  try { g = await loader.loadAsync(URL_OF(fileName)); } catch (e) { fileName = 'cowboy.glb'; g = await loader.loadAsync(URL_OF('cowboy.glb?v=0.6.0')); }
  const anims = await loader.loadAsync(URL_OF('anims.glb?v=0.6.0'));
  const clips = {}; for (const c of anims.animations) { if (!CLIPS.includes(c.name)) continue; const k = c.clone(); /* (no travel in the clips: he is moved here; drift along x and z taken out, as npcs.js does) */
    for (const tr of k.tracks) if (!/Death|Jump|Sitting_(Enter|Exit)|Roll/.test(k.name) && /^(root|pelvis)\.position$/.test(tr.name)) { /* (a fall is left whole: see npcs.js; the drift taken out of Death01 made the body float back up) */ const v = tr.values, n = v.length / 3, T = tr.times, t0 = T[0], t1 = T[n - 1] || 1;
      for (const ax of [0, 2]) { const d = v[(n - 1) * 3 + ax] - v[ax]; if (Math.abs(d) > 1e-4) for (let i = 0; i < n; i++) v[i * 3 + ax] -= d * (T[i] - t0) / (t1 - t0 || 1); } }
    clips[k.name] = k; }
  const fig = SkeletonUtils.clone(g.scene);
  { const box = new THREE.Box3().setFromObject(g.scene), s = HEIGHT / Math.max(0.01, box.max.y - box.min.y); fig.scale.setScalar(s); fig.position.y = -box.min.y * s; }
  fig.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
    for (const mt of [].concat(m.material)) { if (!mt || !mt.color) continue;
      if (/skin/i.test(mt.name || '')) mt.color.setHex(0x6e4630);
      else if (!/^(MI_Eyes|Hair)/.test(mt.name || '') && !/^Body/.test(mt.name || '')) { mt.color.multiplyScalar(0.42); mt.color.offsetHSL(0, -0.08, 0); } /* (darker clothes: the lawman in black and brown) */
      mt.roughness = Math.max(0.55, mt.roughness == null ? 0.8 : mt.roughness); mt.metalness = 0; } });
  const root = new THREE.Group(); root.name = 'npc:sheriff'; root.add(fig); scene.add(root);
  const mixer = new THREE.AnimationMixer(fig), act = {}, w = {};
  for (const n of CLIPS) if (clips[n]) { const a = mixer.clipAction(clips[n]); if (ONCE[n]) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.play(); a.setEffectiveWeight(0); act[n] = a; w[n] = 0; }
  const NAMES = Object.keys(act);
  const bone = (n) => { let b = null; fig.traverse((o) => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
  // stood at the origin, facing +z, in the idle pose: measured, and the hat and the star put on
  const pose = (clip) => { for (const n in act) act[n].setEffectiveWeight(n === clip ? 1 : 0); mixer.update(0); root.updateMatrixWorld(true); };
  pose('Idle_Loop');
  { const bb = new THREE.Box3(); fig.traverse((m) => { if (m.isSkinnedMesh) { m.computeBoundingBox(); bb.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); } });
    if (!bb.isEmpty()) { const k = HEIGHT / Math.max(0.01, bb.max.y - bb.min.y); fig.position.y = -k * (bb.min.y - fig.position.y); fig.scale.multiplyScalar(k); pose('Idle_Loop'); } }
  const felt = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 }), band = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a84a, metalness: 0.85, roughness: 0.3, emissive: 0x3a2a08 });
  const head = bone('Head'), chest = bone('spine_03') || bone('spine_02') || bone('spine_01');
  const top = (() => { const bb = new THREE.Box3(); fig.traverse((m) => { if (m.isSkinnedMesh) { m.computeBoundingBox(); bb.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); } }); return bb.isEmpty() ? HEIGHT : bb.max.y; })();
  // (0.6.0) the figure's own modelled hat is kept and dyed dark felt; the hat made in code only when the figure has none
  // (one was put on top of the other: the owner saw a stack of hats)
  let own = null; fig.traverse((o) => { if (!own && /^hat/i.test(o.name)) own = o; });
  const hat = own || new THREE.Group(); if (!own) hat.name = 'sheriff-hat';
  if (own) own.traverse((m) => { if (m.isMesh) m.material = [].concat(m.material).map((x) => { const c = x.clone(); c.color = new THREE.Color(0x2a1d15); if ('roughness' in c) c.roughness = 0.9; return c; }).reduce((a, x, i, all) => (all.length === 1 ? x : all), null); });
  if (!own) { const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.13, 16), felt); crown.position.y = 0.075; const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.117, 0.118, 0.025, 16), band); ribbon.position.y = 0.025;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.014, 24), felt); brim.scale.z = 1.12; for (const o of [crown, ribbon, brim]) { o.castShadow = true; hat.add(o); } }
  const hp0 = new THREE.Vector3(); if (head) head.getWorldPosition(hp0);
  if (!own) { hat.position.set(head ? hp0.x : 0, top - 0.09, (head ? hp0.z : 0) - 0.01); hat.rotation.x = -0.06; scene.add(hat); if (head) head.attach(hat); else root.attach(hat); }
  // the star, on the left of the chest: the chest's front found by a ray at its height
  const star = (() => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.016 : 0.038, a = Math.PI / 2 + i * Math.PI / 5; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }), brass); m.name = 'sheriff-star'; return m; })();
  { const cp = new THREE.Vector3(); if (chest) chest.getWorldPosition(cp); else cp.set(0, HEIGHT * 0.72, 0); const y = cp.y + 0.04, x = 0.1;
    let front = 0.15; const rc = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1), 0, 2); const meshes = []; fig.traverse((m) => { if (m.isMesh) meshes.push(m); });
    try { const h = rc.intersectObjects(meshes, false)[0]; if (h && h.point.z > 0.05 && h.point.z < 0.3) front = h.point.z; } catch (e) { /* (the guess stands) */ }
    star.position.set(x, y, front + 0.004); scene.add(star); (chest || root).attach(star); }
  // the revolver: small and plain, muzzle towards +z, the origin where the hand holds it (as weapon.js has it)
  const gun = new THREE.Group(); gun.name = 'sheriff-revolver';
  { const steel = new THREE.MeshStandardMaterial({ color: 0x1c1f24, metalness: 0.8, roughness: 0.4 }), wood = new THREE.MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.7 });
    const add = (geo, m, x, y, z, rx) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; o.castShadow = true; gun.add(o); };
    add(new THREE.CylinderGeometry(0.0105, 0.0095, 0.155, 10), steel, 0, 0.034, 0.1, Math.PI / 2); add(new THREE.CylinderGeometry(0.0185, 0.0185, 0.052, 6), steel, 0, 0.03, 0.01, Math.PI / 2);
    add(new THREE.BoxGeometry(0.03, 0.05, 0.1), steel, 0, 0.026, -0.04); add(new THREE.BoxGeometry(0.03, 0.105, 0.042), wood, 0, -0.04, -0.1, -0.42); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.034, 0.19); gun.add(muzzle);
  const flashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.25, 'rgba(255,200,90,0.9)'); r.addColorStop(1, 'rgba(255,120,20,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); flash.visible = false; flash.name = 'sheriff-flash'; flash.userData.noHit = true; muzzle.add(flash);
  const hand = bone('hand_r'), thigh = bone('thigh_r'), HAND = [0, 0.02, 0.02], HOLSTER = [0.12, 0.02, 0.1], ws = new THREE.Vector3();
  let gunAt = '';
  function holdGun(where) { if (where === gunAt) return; const b = where === 'hand' ? hand : thigh, o = where === 'hand' ? HAND : HOLSTER; gunAt = where; if (!b) { gun.visible = false; return; }
    b.add(gun); b.getWorldScale(ws); const k = 1 / (ws.x || 1); gun.scale.setScalar(k); gun.position.set(o[0] * k, o[1] * k, o[2] * k); gun.rotation.set(0, 0, 0); gun.visible = true; }
  holdGun('holster');
  for (const n in act) { act[n].setEffectiveWeight(0); w[n] = 0; }

  // ---- the ground under a point, and staying out of the boxes ----
  const groundAt = (x, z, y) => { let gy = -1e9; const wk = world.walk || []; for (let i = 0; i < wk.length; i++) { const b = wk[i]; if (x >= b.min.x - 0.05 && x <= b.max.x + 0.05 && z >= b.min.z - 0.05 && z <= b.max.z + 0.05 && b.max.y <= y + 0.45 && b.max.y > gy) gy = b.max.y; } return gy > -1e8 ? gy : GROUND; };
  const R = root.position;
  function settle() { const sol = world.solid, r = RADIUS;
    for (let i = 0; i < sol.length; i++) { const b = sol[i]; if (b.max.y <= R.y + KNEE || b.min.y >= R.y + TALL) continue;
      if (R.x > b.min.x - r && R.x < b.max.x + r && R.z > b.min.z - r && R.z < b.max.z + r) {
        const o0 = R.x - (b.min.x - r), o1 = (b.max.x + r) - R.x, o2 = R.z - (b.min.z - r), o3 = (b.max.z + r) - R.z, m = Math.min(o0, o1, o2, o3);
        if (m === o0) R.x = b.min.x - r; else if (m === o1) R.x = b.max.x + r; else if (m === o2) R.z = b.min.z - r; else R.z = b.max.z + r; } }
    const gy = groundAt(R.x, R.z, R.y); R.y += (gy - R.y) * 0.5; if (Math.abs(gy - R.y) < 0.01) R.y = gy; }

  // ---- seeing: the line between his eyes and the player's crosses no box of world.solid ----
  function clearLine(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, sol = world.solid;
    for (let i = 0; i < sol.length; i++) { const b = sol[i];
      if ((ax > b.min.x && ax < b.max.x && ay > b.min.y && ay < b.max.y && az > b.min.z && az < b.max.z) || (bx > b.min.x && bx < b.max.x && by > b.min.y && by < b.max.y && bz > b.min.z && bz < b.max.z)) continue; /* (an eye inside a box: not this box's doing) */
      let t0 = 0, t1 = 1, u0, u1, s;
      if (Math.abs(dx) < 1e-9) { if (ax < b.min.x || ax > b.max.x) continue; } else { u0 = (b.min.x - ax) / dx; u1 = (b.max.x - ax) / dx; if (u0 > u1) { s = u0; u0 = u1; u1 = s; } if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1; if (t0 > t1) continue; }
      if (Math.abs(dy) < 1e-9) { if (ay < b.min.y || ay > b.max.y) continue; } else { u0 = (b.min.y - ay) / dy; u1 = (b.max.y - ay) / dy; if (u0 > u1) { s = u0; u0 = u1; u1 = s; } if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1; if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (az < b.min.z || az > b.max.z) continue; } else { u0 = (b.min.z - az) / dz; u1 = (b.max.z - az) / dz; if (u0 > u1) { s = u0; u0 = u1; u1 = s; } if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1; if (t0 > t1) continue; }
      return false; }
    return true; }
  const distTo = () => Math.hypot(P.x - R.x, P.z - R.z);
  const seesPlayer = () => distTo() <= tune.see && Math.abs(P.y - R.y) < 8 && clearLine(R.x, R.y + EYE, R.z, P.x, P.y + P_EYE, P.z);

  // ---- routes: a grid of what blocks him (boxes between his knee and his head, widened by his radius), A*, straightened ----
  const block = new Uint8Array(N), closed = new Uint8Array(N), cost = new Float32Array(N), came = new Int32Array(N), queue = new Int32Array(N);
  const HCAP = N * 2, hk = new Float32Array(HCAP), hv = new Int32Array(HCAP); let hn = 0;
  const cells = new Int32Array(8192), RMAX = 256, route = { x: new Float32Array(RMAX), z: new Float32Array(RMAX), n: 0, i: 0, gx: 0, gz: 0, ok: false };
  const cellOf = (x, z) => { const i = Math.floor((x - GX0) / CELL), j = Math.floor((z - GZ0) / CELL); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
  function buildBlock(y) { block.fill(0); const sol = world.solid;
    for (let k = 0; k < sol.length; k++) { const b = sol[k]; if (b.max.y <= y + KNEE || b.min.y >= y + TALL) continue;
      /* (a cell is blocked when its middle is within PAD of the box: the gap between his desk and the shelf behind it is 0.86 m) */
      const i0 = Math.max(0, Math.ceil((b.min.x - PAD - GX0) / CELL - 0.5)), i1 = Math.min(GW - 1, Math.floor((b.max.x + PAD - GX0) / CELL - 0.5)), j0 = Math.max(0, Math.ceil((b.min.z - PAD - GZ0) / CELL - 0.5)), j1 = Math.min(GH - 1, Math.floor((b.max.z + PAD - GZ0) / CELL - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) block[j * GW + i] = 1; } }
  function nearestFree(c) { if (c < 0 || !block[c]) return c; closed.fill(0); let qh = 0, qt = 0; queue[qt++] = c; closed[c] = 1;
    while (qh < qt) { const k = queue[qh++]; if (!block[k]) return k; if (qh > 20000) break; const i = k % GW, j = (k - i) / GW;
      if (i > 0 && !closed[k - 1]) { closed[k - 1] = 1; queue[qt++] = k - 1; } if (i < GW - 1 && !closed[k + 1]) { closed[k + 1] = 1; queue[qt++] = k + 1; }
      if (j > 0 && !closed[k - GW]) { closed[k - GW] = 1; queue[qt++] = k - GW; } if (j < GH - 1 && !closed[k + GW]) { closed[k + GW] = 1; queue[qt++] = k + GW; } }
    return c; }
  function hpush(key, v) { if (hn >= HCAP) return; let m = hn++; while (m > 0) { const pa = (m - 1) >> 1; if (hk[pa] <= key) break; hk[m] = hk[pa]; hv[m] = hv[pa]; m = pa; } hk[m] = key; hv[m] = v; }
  function hpop() { const top = hv[0]; hn--; if (hn > 0) { const key = hk[hn], v = hv[hn]; let k = 0;
      for (;;) { const l = 2 * k + 1, r = l + 1; let m = -1, mk = key; if (l < hn && hk[l] < mk) { m = l; mk = hk[l]; } if (r < hn && hk[r] < mk) { m = r; } if (m < 0) break; hk[k] = hk[m]; hv[k] = hv[m]; k = m; }
      hk[k] = key; hv[k] = v; } return top; }
  function gridClear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.5)); for (let t = 0; t <= n; t++) { const c = cellOf(ax + (bx - ax) * t / n, az + (bz - az) * t / n); if (c >= 0 && block[c]) return false; } return true; }
  const stats = { plans: 0, failed: 0, expanded: 0 };
  function plan(tx, tz) { // fills route with corners from where he is to (tx, tz); false if there is no way (he then goes straight)
    stats.plans++; route.n = 0; route.i = 0; route.gx = tx; route.gz = tz; route.ok = false;
    buildBlock(R.y); let s = cellOf(R.x, R.z), gc = cellOf(tx, tz);
    if (s < 0 || gc < 0) { route.x[0] = tx; route.z[0] = tz; route.n = 1; return false; }
    s = nearestFree(s); gc = nearestFree(gc); if (block[gc]) { route.x[0] = tx; route.z[0] = tz; route.n = 1; stats.failed++; return false; }
    closed.fill(0); cost.fill(Infinity); hn = 0; cost[s] = 0; came[s] = -1; const gi = gc % GW, gj = (gc - gi) / GW; hpush(0, s); let found = false, exp = 0;
    while (hn > 0) { const k = hpop(); if (closed[k]) continue; closed[k] = 1; if (k === gc) { found = true; break; } if (++exp > 60000) break;
      const i = k % GW, j = (k - i) / GW;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const n = nj * GW + ni; if (block[n] || closed[n]) continue; if (di && dj && (block[j * GW + ni] || block[nj * GW + i])) continue; /* (no cutting a corner) */
        const c = cost[k] + (di && dj ? 1.4142 : 1); if (c >= cost[n]) continue; cost[n] = c; came[n] = k; hpush(c + Math.hypot(ni - gi, nj - gj), n); } }
    stats.expanded = exp;
    if (!found) { route.x[0] = tx; route.z[0] = tz; route.n = 1; stats.failed++; return false; }
    let nc = 0; for (let k = gc; k !== -1 && nc < cells.length; k = came[k]) cells[nc++] = k; /* (goal first) */
    // straightened: from each corner, on as far along the cells as the straight line stays clear
    let ax = R.x, az = R.z, m = nc - 1;
    while (m > 0 && route.n < RMAX - 1) { let far = m - 1; for (let q = m - 1; q >= 0; q--) { const c = cells[q], cx = GX0 + (c % GW + 0.5) * CELL, cz = GZ0 + (Math.floor(c / GW) + 0.5) * CELL; if (gridClear(ax, az, cx, cz)) far = q; else break; }
      const c = cells[far]; ax = GX0 + (c % GW + 0.5) * CELL; az = GZ0 + (Math.floor(c / GW) + 0.5) * CELL; route.x[route.n] = ax; route.z[route.n] = az; route.n++; m = far; }
    route.x[route.n] = tx; route.z[route.n] = tz; route.n++; route.ok = true; return true; }

  // ---- moving and turning ----
  const sh = { state: 'desk', t: 0, yaw: 0, hp: tune.hp, cur: 'Idle_Loop', rate: 5, speed: 0, aimT: 0, cool: 0, lostT: 0, shootT: 0, flashT: 9, stuckT: 0, sx: 0, sz: 0, lookT: 0, lookYaw: 0, replanT: 0, deadT: 0, jailT: 0, atOffice: false };
  const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));
  function turn(aim, dt, k) { sh.yaw += wrap(aim - sh.yaw) * Math.min(1, dt * k); root.rotation.y = sh.yaw; }
  function follow(speed, dt) { // along the route; true when at its end
    if (route.i >= route.n) return true;
    let gx = route.x[route.i] - R.x, gz = route.z[route.i] - R.z, gd = Math.hypot(gx, gz);
    while (gd < 0.35 && route.i < route.n - 1) { route.i++; gx = route.x[route.i] - R.x; gz = route.z[route.i] - R.z; gd = Math.hypot(gx, gz); }
    if (gd < 0.35 && route.i >= route.n - 1) { route.i = route.n; sh.speed = 0; return true; }
    const aim = Math.atan2(gx, gz); turn(aim, dt, 8); const step = Math.min(gd, speed * dt * Math.max(0.2, Math.cos(wrap(aim - sh.yaw))));
    R.x += Math.sin(sh.yaw) * step; R.z += Math.cos(sh.yaw) * step; sh.speed = step / Math.max(dt, 1e-4); settle();
    // stuck (under 0.3 m in 1.5 s): plan again
    sh.stuckT += dt; if (sh.stuckT > 1.5) { if (Math.hypot(R.x - sh.sx, R.z - sh.sz) < 0.3) plan(route.gx, route.gz); sh.stuckT = 0; sh.sx = R.x; sh.sz = R.z; }
    return false; }
  const gait = (speed) => (speed > JOG + 0.2 ? 'Sprint_Loop' : speed > WALK + 0.3 ? 'Jog_Fwd_Loop' : 'Walk_Loop');
  function go(speed, dt) { sh.cur = gait(speed); const a = act[sh.cur]; if (a) a.timeScale = speed / NAT[sh.cur]; return follow(speed, dt); }
  function once(n) { const a = act[n]; if (a) { a.reset(); a.play(); } sh.cur = n; }

  // ---- where things are ----
  const office = () => { const o = world.office; return o && o.ready && o.spawn ? o : null; };
  const home = { x: DOOR.x, z: DOOR.z, yaw: Math.PI };
  function homeSpot() { const o = office(); if (o) { home.x = o.spawn.x; home.z = o.spawn.z; home.yaw = (o.spawn.yaw || 0) + Math.PI; /* (world.office's yaw is the camera's: 0 looks towards -z; a body faces the other way round) */ sh.atOffice = true; } else { home.x = DOOR.x; home.z = DOOR.z; home.yaw = Math.PI; sh.atOffice = false; } return home; }
  function toDesk() { homeSpot(); R.set(home.x, 0, home.z); R.y = groundAt(R.x, R.z, 1); sh.yaw = home.yaw; root.rotation.y = sh.yaw; }
  toDesk();
  const lastSeen = { x: P.x, z: P.z };
  const L = { wanted: false, state: 'desk', sheriff: { root, get hp() { return sh.hp; }, get alive() { return sh.hp > 0; }, capsule() { return { x: R.x, z: R.z, y0: R.y, y1: R.y + HEIGHT, r: RADIUS }; } } };
  const counts = { reports: 0, alerts: 0, hunts: 0, shots: 0, hits: 0, misses: 0, struck: 0, deaths: 0, jailed: 0, released: 0, gaveUp: 0, looks: 0, respawns: 0, dawns: 0 };
  const T = { unseen: 0, lostLineT: 0, speechT: 0, clock: 0, lastDay: 1 }; let sees = false; /* (numbers that change every picture live on an object: a changing number in a closure's own variable is a new heap object each time) */
  function setState(s) { sh.state = s; L.state = s; sh.t = 0; }
  function startHunt() { counts.hunts++; setState('hunting'); T.unseen = 0; plan(lastSeen.x, lastSeen.z); sh.replanT = 0; }
  function giveUp() { counts.gaveUp++; L.wanted = false; T.lostLineT = tune.lostLine; homeSpot(); setState('returning'); plan(home.x, home.z); }

  // ---- the law's line, under the story's ----
  const css = document.createElement('style');
  css.textContent = '#cc-law{position:fixed;left:50%;top:54px;transform:translateX(-50%);z-index:6;pointer-events:none;max-width:min(560px,calc(100% - 32px));min-width:200px;text-align:center;'
    + 'padding:5px 14px;border-radius:6px;background:rgba(26,18,12,.62);color:#f1e4c8;font:17px/1.35 Georgia,"Times New Roman",serif}'
    + '#cc-law.wanted{color:#f0c8a8;box-shadow:inset 0 0 0 1px rgba(200,110,80,.55)}';
  document.head.appendChild(css);
  const lineEl = document.createElement('div'); lineEl.id = 'cc-law'; lineEl.hidden = true; lineEl.setAttribute('role', 'status'); document.body.appendChild(lineEl);
  let shown = '';
  function showLine(s) { if (s === shown) return; shown = s; lineEl.textContent = s; lineEl.hidden = !s; lineEl.className = s === LINES.wanted ? 'wanted' : '';
    if (s) { const ob = document.getElementById('cc-obj'); let topPx = 12; if (ob && !ob.hidden) { const r = ob.getBoundingClientRect(); topPx = Math.round(r.bottom + 6); } lineEl.style.top = topPx + 'px'; } }

  // ---- witnesses on their way (names, until they report or die; a minute and a half at most) ----
  const running = new Map(), victimOf = new Map(); /* (whose killing each witness carries: once it is reported, the others who saw it stop counting) */
  const keyOf = (x) => (x == null ? '' : typeof x === 'string' ? x : x.name || x.id || '');
  addEventListener('cc-witness', (e) => { const d = e.detail || {}, k = keyOf(d.witness) || ('w' + running.size); running.set(k, T.clock); victimOf.set(k, keyOf(d.victim)); });
  addEventListener('cc-npc-down', (e) => { const d = e.detail || {}; if (d.role !== 'sheriff') running.delete(keyOf(d.name)); });
  addEventListener('cc-crime-reported', (e) => { const d = e.detail || {}, v = keyOf(d.victim); running.delete(keyOf(d.witness)); if (v) victimOf.forEach((vv, k) => { if (vv === v) running.delete(k); }); counts.reports++;
    if (sh.hp <= 0 || sh.state === 'jail' || sh.state === 'release' || sh.state === 'hurt') { if (sh.state === 'hurt') L.wanted = true; return; }
    const at = d.seenAt || d.at; if (at && isFinite(at.x) && isFinite(at.z)) { lastSeen.x = at.x; lastSeen.z = at.z; } else { lastSeen.x = P.x; lastSeen.z = P.z; }
    L.wanted = true; T.lostLineT = 0;
    if (ACTIVE[sh.state]) { T.unseen = 0; if (sh.state === 'searching') startHunt(); return; }
    if (sh.state !== 'alerted') { counts.alerts++; setState('alerted'); } });

  // ---- shots: at him (a capsule round him against the shot's line), or near him ----
  const pathOf = (o) => { for (let q = o; q; q = q.parent) if (q === root) return true; return false; };
  function rayHits(o, d) { // the shot's line against a vertical capsule; the distance along it, or -1
    const y0 = R.y + RADIUS, y1 = R.y + HEIGHT - RADIUS; // closest approach between the ray o + t d and the segment (R.x, y, R.z), y in [y0, y1]
    const wx = o.x - R.x, wy = o.y - y0, wz = o.z - R.z, sy = y1 - y0, a = d.x * d.x + d.y * d.y + d.z * d.z, b = d.y * sy, c = sy * sy, dd = d.x * wx + d.y * wy + d.z * wz, e = sy * wy, den = a * c - b * b;
    let t = 0, u = 0; if (den > 1e-9) { t = (b * e - c * dd) / den; u = (a * e - b * dd) / den; } else { t = -dd / a; u = 0; }
    if (u < 0) { u = 0; t = -dd / a; } else if (u > 1) { u = 1; t = (b - dd) / a; } if (t < 0) return -1;
    const px = o.x + d.x * t - R.x, py = o.y + d.y * t - (y0 + sy * u), pz = o.z + d.z * t - R.z; return px * px + py * py + pz * pz <= RADIUS * RADIUS ? t * Math.sqrt(a) : -1; }
  addEventListener('cc-shot', (e) => { const d = e.detail || {}, o = d.origin; if (!o || sh.hp <= 0) return;
    if (d.dir) { const at = rayHits(o, d.dir); if (at >= 0 && (!d.hit || !d.object || d.distance >= at - 0.4 || pathOf(d.object))) { struck(o); return; } }
    if (!L.wanted && REST[sh.state] && Math.hypot(o.x - R.x, o.z - R.z) <= tune.look) { counts.looks++; lastSeen.x = o.x; lastSeen.z = o.z; setState('looking'); sh.lookT = 0; plan(o.x, o.z); } });
  function struck(o) { counts.struck++; sh.hp--; if (sh.hp <= 0) { die(); return; }
    once('Hit_Chest'); setState('hurt'); lastSeen.x = o.x; lastSeen.z = o.z; L.wanted = true; T.lostLineT = 0; T.unseen = 0; }
  function die() { counts.deaths++; sh.hp = 0; once('Death01'); setState('dead'); sh.deadT = 0; L.wanted = false; holdGun('holster'); flash.visible = false;
    window.dispatchEvent(new CustomEvent('cc-npc-down', { detail: { name: 'sheriff', role: 'sheriff', at: { x: R.x, z: R.z }, by: 'player' } })); }
  function respawn() { counts.respawns++; sh.hp = tune.hp; for (const n in act) { w[n] = 0; act[n].setEffectiveWeight(0); } act.Death01 && act.Death01.reset(); w.Idle_Loop = 1; sh.cur = 'Idle_Loop'; toDesk(); setState('desk'); root.visible = true; }

  // ---- his shot: aim, flash, the sound, and whether it lands ----
  const hurtEv = new CustomEvent('cc-hurt', { detail: { amount: 1, from: { x: 0, z: 0 }, by: 'sheriff' } }); /* (made once, sent again for each hit) */
  let AC = null, noise = null;
  const startAudio = () => { if (AC) { if (AC.state === 'suspended') AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { AC = new C(); const nb = AC.createBuffer(1, AC.sampleRate * 0.6, AC.sampleRate), dd = nb.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1; noise = nb; } catch (e) { AC = null; } };
  addEventListener('click', startAudio); addEventListener('keydown', startAudio);
  function bang(dist) { // a crack and a boom, quieter with distance (one shot's sound, made for that shot)
    if (!AC || !noise || AC.state !== 'running' || (ctx.store && ctx.store.get('mute', false))) return; const t = AC.currentTime + 0.01 + dist / 340, g = 0.9 / (1 + dist * dist / 150);
    const s = AC.createBufferSource(); s.buffer = noise; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.35);
    const e = AC.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.003); e.gain.exponentialRampToValueAtTime(0.0008, t + 0.5); s.connect(f); f.connect(e); e.connect(AC.destination); s.start(t); s.stop(t + 0.55);
    const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25); const ge = AC.createGain(); ge.gain.setValueAtTime(0, t); ge.gain.linearRampToValueAtTime(g * 0.8, t + 0.004); ge.gain.exponentialRampToValueAtTime(0.0008, t + 0.3); o.connect(ge); ge.connect(AC.destination); o.start(t); o.stop(t + 0.35); }
  const hitChance = (d) => { const run = (PS && PS.speed > 3) ? 0.5 : 1; return Math.max(0.08, (0.85 - 0.55 * Math.min(1, d / tune.shoot)) * run); };
  function shoot() { counts.shots++; sh.flashT = 0; flash.visible = true; once('Pistol_Shoot'); sh.shootT = 0.35; const d = distTo(); bang(d);
    if ((L.debug.rand ? L.debug.rand() : Math.random()) < hitChance(d)) { counts.hits++; const det = hurtEv.detail; det.amount = 1; det.from.x = R.x; det.from.z = R.z; det.by = 'sheriff'; window.dispatchEvent(hurtEv); } else counts.misses++; }

  // ---- out cold while wanted: the cell ----
  let wakeText = null;
  addEventListener('cc-down', () => { if (!L.wanted || sh.hp <= 0) return; counts.jailed++;
    const o = office(); let yaw = Math.PI;
    if (o && o.cell) { yaw = (o.cell.yaw || 0) + Math.PI; /* (camera yaw -> body yaw, as for his desk) */ P.x = o.cell.x; P.z = o.cell.z; P.y = groundAt(o.cell.x, o.cell.z, 0.6); if (o.cellDoor && typeof o.cellDoor.open === 'function') o.cellDoor.open(false); }
    else { P.x = DOOR.x; P.z = DOOR.z - 1.4; P.y = groundAt(P.x, P.z, 0.6); }
    if (PS) { PS.yaw = yaw; if (PS.vel) PS.vel.set(0, 0, 0); } if (player.cam) { player.cam.yaw = yaw + Math.PI; player.cam.pitch = 0.18; }
    // he stands outside the bars, 2 m from the player towards the middle of the room (world.office.inside), or beside him at the door
    let fx = Math.sin(yaw), fz = Math.cos(yaw); if (o && o.cell && o.inside) { const vx = o.inside.x - P.x, vz = o.inside.z - P.z, vl = Math.hypot(vx, vz); if (vl > 0.5) { fx = vx / vl; fz = vz / vl; } }
    buildBlock(P.y); let c = cellOf(P.x + fx * 2.0, P.z + fz * 2.0); c = nearestFree(c);
    if (c >= 0 && !block[c]) { R.x = GX0 + (c % GW + 0.5) * CELL; R.z = GZ0 + (Math.floor(c / GW) + 0.5) * CELL; } else { R.x = P.x + fx * 1.8; R.z = P.z + fz * 1.8; } R.y = groundAt(R.x, R.z, P.y + 0.5);
    sh.yaw = Math.atan2(P.x - R.x, P.z - R.z); root.rotation.y = sh.yaw; route.n = 0; route.i = 0; holdGun('holster'); setState('jail'); sh.jailT = 0; sh.jailFresh = true; /* (this picture's time passed before he was jailed: not counted) */
    const wk = document.getElementById('cc-wake'); if (wk) { if (wakeText == null) wakeText = wk.textContent; wk.textContent = 'Wade comes to behind bars at the sheriff’s office.'; } });
  function release() { counts.released++; L.wanted = false; T.speechT = tune.speech; const o = office(); if (o && o.cellDoor && typeof o.cellDoor.open === 'function') o.cellDoor.open(true); setState('release'); }

  // ---- one step of his thinking (at most 0.1 s of game time) ----
  const expire = (t0, k) => { if (T.clock - t0 > 90) running.delete(k); };
  T.lastDay = world.daylight == null ? 1 : world.daylight;
  function step(dt) {
    T.clock += dt; sh.t += dt; if (T.lostLineT > 0) T.lostLineT -= dt; if (T.speechT > 0) T.speechT -= dt;
    if (running.size) running.forEach(expire);
    const day = world.daylight == null ? 1 : world.daylight, dawn = T.lastDay < 0.5 && day >= 0.5; T.lastDay = day; if (dawn) counts.dawns++;
    if (sh.state === 'dead') { sh.deadT += dt; if (sh.deadT >= tune.respawn || dawn) respawn(); return; }
    if (wakeText != null) { const wk = document.getElementById('cc-wake'); if (!wk || wk.hidden) { if (wk) wk.textContent = wakeText; wakeText = null; } }
    if (sh.state === 'desk' && !sh.atOffice && office()) toDesk(); /* (the office part came in after him) */
    const d = distTo();
    sees = (L.wanted && sh.state !== 'alerted' && sh.state !== 'jail') ? seesPlayer() : false;
    if (sees) { lastSeen.x = P.x; lastSeen.z = P.z; T.unseen = 0; } else if (ACTIVE[sh.state] || sh.state === 'hurt') T.unseen += dt;
    if (L.wanted && ACTIVE[sh.state] && T.unseen >= tune.lost) { giveUp(); return; }
    if (sh.flashT < 0.07) { sh.flashT += dt; flash.scale.setScalar(0.26 + 0.1 * Math.sin(T.clock * 97)); flash.material.rotation = T.clock * 37; if (sh.flashT >= 0.07) flash.visible = false; }
    switch (sh.state) {
      case 'desk': holdGun('holster'); sh.cur = 'Idle_Loop'; turn(home.yaw, dt, 3); break;
      case 'alerted': holdGun('hand'); sh.cur = 'Pistol_Idle_Loop'; if (sh.t >= tune.delay) startHunt(); break;
      case 'hurt': if (sh.t >= 0.6) { if (sees && d <= tune.shoot) { setState('shooting'); sh.aimT = 0; } else startHunt(); } break;
      case 'hunting': holdGun('hand');
        if (sees) { if (d <= tune.shoot) { setState('shooting'); sh.aimT = 0; sh.lostT = 0; break; }
          sh.replanT += dt; if (sh.replanT > 1 || Math.hypot(route.gx - P.x, route.gz - P.z) > 1.5) { plan(P.x, P.z); sh.replanT = 0; }
          go(d > 15 ? SPRINT : JOG, dt); }
        else { if (Math.hypot(route.gx - lastSeen.x, route.gz - lastSeen.z) > 0.5) plan(lastSeen.x, lastSeen.z);
          if (go(JOG, dt)) { setState('searching'); sh.lookT = 0; sh.lookYaw = sh.yaw; } }
        break;
      case 'shooting': holdGun('hand'); sh.speed = 0; turn(Math.atan2(P.x - R.x, P.z - R.z), dt, 9);
        if (!sees) { sh.lostT += dt; if (sh.lostT > 0.6) { startHunt(); break; } } else sh.lostT = 0;
        if (d > tune.shoot + 3) { startHunt(); break; }
        sh.aimT += dt; sh.cool -= dt; if (sh.shootT > 0) { sh.shootT -= dt; if (sh.shootT <= 0) sh.cur = 'Pistol_Aim_Neutral'; } else sh.cur = 'Pistol_Aim_Neutral';
        if (sees && sh.aimT >= tune.aim && sh.cool <= 0) { shoot(); sh.cool = tune.every; }
        break;
      case 'searching': holdGun('hand');
        if (sees) { startHunt(); break; }
        if (sh.lookT < 4) { sh.lookT += dt; sh.cur = 'Pistol_Idle_Loop'; sh.speed = 0; turn(sh.lookYaw + Math.sin(sh.lookT * 1.6) * 1.4, dt, 3);
          if (sh.lookT >= 4) { buildBlock(R.y); const a = Math.random() * 6.283, r = 3 + Math.random() * 6; let c = nearestFree(cellOf(lastSeen.x + Math.cos(a) * r, lastSeen.z + Math.sin(a) * r));
            if (c >= 0) plan(GX0 + (c % GW + 0.5) * CELL, GZ0 + (Math.floor(c / GW) + 0.5) * CELL); else plan(lastSeen.x, lastSeen.z); } }
        else if (go(WALK + 0.6, dt)) { sh.lookT = 0; sh.lookYaw = sh.yaw; }
        break;
      case 'looking': holdGun('hand');
        if (sh.lookT === 0) { if (go(JOG * 0.75, dt) || sh.t > 30) sh.lookT = 0.001; }
        else { sh.lookT += dt; sh.cur = 'Pistol_Idle_Loop'; sh.speed = 0; turn(sh.yaw + Math.sin(sh.lookT * 1.5) * 0.04, dt, 1); if (sh.lookT >= 5) { homeSpot(); setState('returning'); plan(home.x, home.z); } }
        break;
      case 'returning': holdGun('holster'); if (go(WALK, dt) || sh.t > 120) { toDeskIfFar(); setState('desk'); } break;
      case 'jail': sh.cur = 'Idle_Loop'; sh.jailT += dt; turn(Math.atan2(P.x - R.x, P.z - R.z), dt, 4); if (sh.jailT >= tune.jail) release(); break;
      case 'release': sh.cur = 'Idle_Loop'; if (sh.t >= 2.5) { homeSpot(); setState('returning'); plan(home.x, home.z); } break;
    }
    // the player is pushed out of his circle (not when he is down)
    const ex = P.x - R.x, ez = P.z - R.z, rr = RADIUS + PLAYER_R, d2 = ex * ex + ez * ez;
    if (d2 < rr * rr && P.y > R.y - 0.6 && P.y < R.y + 1.6) { const dl = Math.sqrt(d2) || 1e-4, k = (rr - dl) / dl; if (d2 > 1e-8) { P.x += ex * k; P.z += ez * k; } else P.z += rr; }
  }
  function toDeskIfFar() { homeSpot(); if (Math.hypot(R.x - home.x, R.z - home.z) > 1.5) { R.x = home.x; R.z = home.z; R.y = groundAt(R.x, R.z, R.y + 0.5); } } /* (a route that could not be walked: he is put there) */

  function update(dt, t, playing) {
    if (!playing) return;
    if (sh.jailFresh) { sh.jailFresh = false; sh.jailT -= dt > 0.5 ? 0.5 : dt; }
    let left = dt > 0.5 ? 0.5 : dt; while (left > 1e-6) { const h = left > 0.1 ? 0.1 : left; left -= h; step(h); }
    // the clips: faded towards the one he is on (Death01 held)
    const rate = sh.state === 'dead' || sh.state === 'hurt' || sh.cur === 'Pistol_Shoot' ? 14 : 6;
    for (let i = 0; i < NAMES.length; i++) { const n = NAMES[i], want = n === sh.cur ? 1 : 0; w[n] += (want - w[n]) * Math.min(1, dt * rate); act[n].setEffectiveWeight(w[n]); }
    if (sh.speed < 0.05 && (sh.cur === 'Walk_Loop' || sh.cur === 'Jog_Fwd_Loop' || sh.cur === 'Sprint_Loop')) sh.cur = L.wanted ? 'Pistol_Idle_Loop' : 'Idle_Loop';
    mixer.update(dt);
    // the line
    showLine(ACTIVE[sh.state] && L.wanted ? LINES.wanted : T.lostLineT > 0 ? LINES.lost : T.speechT > 0 ? LINES.jail : running.size > 0 ? LINES.witness : '');
  }

  L.debug = { mixer, step: (h) => step(h), tune, counts, stats, route, lastSeen, grid: { block, cellOf, buildBlock, nearestFree, GW, CELL, GX0, GZ0 }, rand: null, file: fileName, hat, star, gun, flash, clearLine, plan, hitChance,
    get unseen() { return T.unseen; }, get sees() { return sees; }, get line() { return shown; }, get witnesses() { return running.size; }, get cur() { return sh.cur; }, get gunAt() { return gunAt; },
    respawn() { if (sh.hp <= 0) respawn(); }, home() { return homeSpot(); } };
  world.law = L;
  return { update };
}
