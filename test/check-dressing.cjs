// Checks the dressing feature (crates, barrels, a cannon, a hoist, fences and the rest, in the street). node test/check-dressing.cjs   Prints PASS or FAIL.
// One browser, software graphics, only the town and the dressing loaded (?only=town,dressing).
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const res = []; const ok = (n, p, got) => { res.push(!!p); console.log((p ? '  ok   ' : '  FAIL ') + n + (p || got == null ? '' : '  (got ' + got + ')')); };
(async () => {
  const dir = path.join(ROOT, 'models/dressing'), glb = path.join(dir, 'dressing.glb'), size = fs.existsSync(glb) ? fs.statSync(glb).size : -1;
  ok('the packed models are under 600 KB, with credits (Kenney, CC0) and both kits\' licences beside them', size > 0 && size < 600e3 && fs.existsSync(path.join(dir, 'CREDITS.txt')) && /kenney\.nl/.test(fs.readFileSync(path.join(dir, 'CREDITS.txt'), 'utf8')) && /CC0|Creative Commons Zero/.test(fs.readFileSync(path.join(dir, 'CREDITS.txt'), 'utf8')) && fs.existsSync(path.join(dir, 'License-Kenney-Pirate-Kit.txt')) && fs.existsSync(path.join(dir, 'License-Kenney-Retro-Fantasy-Kit.txt')), size);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('copperCreek:quality', '"low"'); } catch (e) {} });
  await pg.goto('http://127.0.0.1:' + server.address().port + '/?only=town,dressing', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__frontier && window.__frontier.S.frames > 5, null, { timeout: 180000 });
  await pg.evaluate(() => window.__frontier.featuresReady);
  const s = await pg.evaluate(() => {
    const F = window.__frontier, T = F.THREE, d = window.__dressing, grp = F.scene.getObjectByName('dressing'), meshes = grp ? grp.children.filter((o) => o.isMesh) : [];
    const boxes = (d ? d.solid : []).map((a) => new T.Box3(new T.Vector3(a[0], a[1], a[2]), new T.Vector3(a[3], a[4], a[5])));
    const inWorld = boxes.filter((bx) => F.world.solid.some((w) => w.min.distanceTo(bx.min) < 0.011 && w.max.distanceTo(bx.max) < 0.011)).length;
    // the street area: x -40..40, z 6..36 (the town's own bounds, and the shop fronts at z 22.5 to the alleys behind them)
    const AREA = new T.Box3(new T.Vector3(-40, -2, 6), new T.Vector3(40, 12, 36));
    const outside = boxes.filter((bx) => !AREA.containsBox(bx)).length;
    const CLEAR = [['the saloon door', [-1, 6, 1, 11]], ['the street before the saloon', [-4, 6, 5, 17]], ['the saloon', [-8, -7, 8, 7]], ['the middle lane of the street', [-40, 13.5, 40, 19.0]]];
    const clash = []; boxes.forEach((bx, i) => CLEAR.forEach(([n, c]) => { if (bx.min.x < c[2] && bx.max.x > c[0] && bx.min.z < c[3] && bx.max.z > c[1]) clash.push(i + ' in ' + n); }));
    const near = []; [[-22, 16], [31, 16], [2, 16]].forEach(([x, z]) => boxes.forEach((bx, i) => { const dx = Math.max(bx.min.x - x, 0, x - bx.max.x), dz = Math.max(bx.min.z - z, 0, z - bx.max.z); if (Math.hypot(dx, dz) < 1.2) near.push(i + ' by ' + x + ',' + z); }));
    // none of mine on a building wall or a town prop (their boxes are in world.solid too: the ones not mine)
    const others = F.world.solid.filter((w) => !boxes.some((bx) => w.min.distanceTo(bx.min) < 0.011 && w.max.distanceTo(bx.max) < 0.011));
    const overlap = []; boxes.forEach((bx, i) => others.forEach((w) => { const ox = Math.min(bx.max.x, w.max.x) - Math.max(bx.min.x, w.min.x), oz = Math.min(bx.max.z, w.max.z) - Math.max(bx.min.z, w.min.z), oy = Math.min(bx.max.y, w.max.y) - Math.max(bx.min.y, w.min.y); if (ox > 0.05 && oz > 0.05 && oy > 0.05) overlap.push(i + ' at ' + bx.min.x.toFixed(1) + ',' + bx.min.z.toFixed(1)); }));
    const mats = new Set(); meshes.forEach((m) => mats.add(m.material));
    const matsOk = [...mats].every((m) => m.isMeshStandardMaterial && m.vertexColors && (!m.map || m.map.colorSpace === T.SRGBColorSpace));
    return { d: d && { pieces: d.pieces, tris: d.tris, draws: d.draws, by: d.byModel }, n: boxes.length, inWorld, outside, clash, near, overlap, calls: meshes.length, shadows: meshes.every((m) => m.castShadow && m.receiveShadow), matsOk, errs: F.featureErrors, tris: meshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0) };
  });
  ok('the part loads and places pieces: 20 to 60 in all, of at least 8 kinds (barrel, crate, cannon, hoist, ladder, shovel, planks, fence ...)', s.d && s.d.pieces >= 20 && s.d.pieces <= 60 && Object.keys(s.d.by).length >= 8 && s.d.by.cannon >= 1 && s.d.by.hoist >= 1 && s.d.by.barrel >= 3 && s.d.by.crate >= 3 && s.d.by.fence >= 4, JSON.stringify(s.d));
  ok('cheap: merged into at most 6 meshes (draw calls), under 8,000 triangles, every one casting and receiving shadow, standard materials in sRGB', s.calls >= 1 && s.calls <= 6 && s.tris < 8000 && s.shadows && s.matsOk, JSON.stringify([s.calls, s.tris, s.shadows, s.matsOk]));
  ok('every solid box (at least 15) is in world.solid, and inside the street area x -40..40, z 6..36', s.n >= 15 && s.inWorld === s.n && s.outside === 0, JSON.stringify([s.n, s.inWorld, s.outside]));
  ok('none overlaps the saloon\'s door, the street before it, the saloon, or the middle lane (z 13.5..19) where the tour and the tumbleweeds go', s.clash.length === 0, JSON.stringify(s.clash));
  ok('nothing within 1.2 m of the tour\'s points (-22, 16), (31, 16) and (2, 16)', s.near.length === 0, JSON.stringify(s.near));
  ok('none sits inside a building wall or a town prop', s.overlap.length === 0, JSON.stringify(s.overlap));
  ok('no page or feature errors', errs.length === 0 && !Object.keys(s.errs).length, errs.join('|') + JSON.stringify(s.errs));
  await b.close(); server.close();
  console.log(res.every(Boolean) ? 'PASS' : 'FAIL'); process.exit(res.every(Boolean) ? 0 : 1);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
