// Checks the saloon's outside dressing (js/features/saloon-front.js): it loads with no error; siding, trim, shutters,
// cornice, porch timbers, balcony railing, two lanterns and the painted word are there; nothing new in the doorway
// (x -1..1, y 0..2.5, z 6..11) or inside the hall (x -7.75..7.75, y 0..8.8, z -6.75..6.75), tested triangle by triangle;
// no new collision or walking boxes (and none on the porch deck but world.js's posts and barrels); the sign kept and in
// front of its board; 12 draw calls or fewer and under 40,000 triangles; the lanterns' light off at Low, on at High.
//   node test/check-saloon-front.cjs   Prints PASS or FAIL.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const res = []; const ok = (n, p, got) => { res.push(!!p); console.log((p ? '  ok   ' : '  FAIL ') + n + (p || got == null ? '' : '  (got ' + got + ')')); };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await pg.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('copperCreek:quality', '"low"'); } catch (e) {} });
  await pg.goto('http://127.0.0.1:' + server.address().port + '/?only=saloon-front', { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__frontier && window.__frontier.S.frames > 5, null, { timeout: 240000 });
  await pg.evaluate(() => window.__frontier.featuresReady);
  await pg.waitForFunction(() => window.__saloonFront && window.__saloonFront.lightOn !== null, null, { timeout: 240000 }); /* (its update has run once) */
  const s = await pg.evaluate(() => {
    const F = window.__frontier, T = F.THREE, g = F.scene.getObjectByName('saloonFront'), I = window.__saloonFront || {};
    const meshes = []; let tris = 0; const door = [], hall = [];
    const DOOR = new T.Box3(new T.Vector3(-1, 0, 6), new T.Vector3(1, 2.5, 11)), HALL = new T.Box3(new T.Vector3(-7.75, 0, -6.75), new T.Vector3(7.75, 8.8, 6.75));
    const strict = (bx, k) => bx.min.x < k.max.x - 1e-4 && bx.max.x > k.min.x + 1e-4 && bx.min.y < k.max.y - 1e-4 && bx.max.y > k.min.y + 1e-4 && bx.min.z < k.max.z - 1e-4 && bx.max.z > k.min.z + 1e-4;
    const tb = new T.Box3(), v = new T.Vector3();
    if (g) g.traverse((o) => { if (!o.isMesh) return; o.updateMatrixWorld(true); const P = o.geometry.attributes.position, Ix = o.geometry.index, n = Ix ? Ix.count : P.count; meshes.push(o.name); tris += n / 3;
      for (let t = 0; t < n; t += 3) { tb.makeEmpty(); for (let k = 0; k < 3; k++) tb.expandByPoint(v.fromBufferAttribute(P, Ix ? Ix.getX(t + k) : t + k).applyMatrix4(o.matrixWorld));
        if (strict(tb, DOOR) && door.length < 5) door.push(o.name + ' ' + tb.min.toArray().map((a) => a.toFixed(2)) + ' / ' + tb.max.toArray().map((a) => a.toFixed(2)));
        if (strict(tb, HALL) && hall.length < 5) hall.push(o.name + ' ' + tb.min.toArray().map((a) => a.toFixed(2)) + ' / ' + tb.max.toArray().map((a) => a.toFixed(2))); } });
    // collision: the porch deck where people walk (z 7.2..10.2, above the deck): only world.js's four posts and three barrels
    const DECK = new T.Box3(new T.Vector3(-9, 0.01, 7.2), new T.Vector3(9, 3, 10.2));
    const onDeck = F.world.solid.filter((bx) => strict(bx, DECK)).map((bx) => [+((bx.min.x + bx.max.x) / 2).toFixed(2), +((bx.min.z + bx.max.z) / 2).toFixed(2)]);
    const known = [[-8.6, 9.9], [-4, 9.9], [4, 9.9], [8.6, 9.9], [-8.3, 7.6], [-7.6, 8.1], [8.2, 7.6]];
    const strange = onDeck.filter(([x, z]) => !known.some(([a, c]) => Math.abs(a - x) < 0.05 && Math.abs(c - z) < 0.05));
    const doorSolid = F.world.solid.filter((bx) => strict(bx, DOOR)).length;
    const sign = F.scene.children.find((o) => o.isMesh && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width === 9);
    const lights = F.scene.children.filter((o) => o.isPointLight && o.userData.saloonFront).map((l) => ({ on: l.visible, shadow: l.castShadow, range: l.distance }));
    return { has: !!F.feats.find((f) => f.name === 'saloon-front'), err: F.featureErrors['saloon-front'] || null, I, meshes, tris: Math.round(tris), door, hall, onDeck, strange, doorSolid, solid: F.world.solid.length, walk: F.world.walk.length,
      sign: sign && { z: sign.position.z, y: sign.position.y, visible: sign.visible }, lights };
  });
  const I = s.I || {};
  ok('the saloon-front feature loads with no error and its dressing is in the scene', s.has && !s.err && s.meshes.length > 0, s.err);
  ok('siding laid board by board (800+), with a few boards loose (2+) and missing (2+)', I.boards >= 800 && (I.loose || []).length >= 2 && (I.missing || []).length >= 2, I.boards + ' ' + JSON.stringify([I.loose, I.missing]));
  ok('trim round every outside window (13), shutters (6+, some askew), cornice brackets (10+), a balcony railing (80+ balusters)', I.windows === 13 && (I.shutters || []).length >= 6 && I.askew >= 2 && I.brackets >= 10 && I.balusters >= 80, JSON.stringify({ w: I.windows, sh: (I.shutters || []).length, askew: I.askew, br: I.brackets, bal: I.balusters }));
  ok('two lanterns either side of the door, clear of its opening', (I.lanterns || []).length === 2 && I.lanterns.every((l) => Math.abs(l.x) > 1.3 && l.z < 7.45 && l.y > 1.9), JSON.stringify(I.lanterns));
  ok('the painted word on the east wall, outside it, high up, 1.2 m tall or more', !!I.word && I.word.wall === 'east' && I.word.box[0][0] > 8.02 && I.word.box[0][1] > 7.3 && I.word.height >= 1.2, JSON.stringify(I.word));
  ok('the sign kept, moved just in front of its new board', !!s.sign && s.sign.visible && Math.abs(s.sign.z - 7.125) < 0.01 && Math.abs(s.sign.y - 9.3) < 0.01, JSON.stringify(s.sign));
  ok('nothing new in the doorway (x -1..1, y 0..2.5, z 6..11), triangle by triangle', s.door.length === 0 && s.doorSolid === 0, s.door.join('; ') + ' solid ' + s.doorSolid);
  ok('nothing new inside the hall (x -7.75..7.75, y 0..8.8, z -6.75..6.75): the dressing is all outside the walls', s.hall.length === 0, s.hall.join('; '));
  ok('no new collision or walking boxes', I.solidAfter === I.solidAtStart && I.walkAfter === I.walkAtStart && s.solid === I.solidAtStart && s.walk === I.walkAtStart, JSON.stringify([I.solidAtStart, I.solidAfter, s.solid, I.walkAtStart, s.walk]));
  ok('on the porch deck where people walk, only world.js\'s posts and barrels are solid', s.strange.length === 0 && s.onDeck.length === 7, JSON.stringify(s.onDeck));
  ok('12 draw calls or fewer, under 40,000 triangles: ' + s.meshes.length + ' meshes, ' + s.tris + ' triangles', s.meshes.length <= 12 && s.tris < 40000 && s.tris === I.triangles, s.meshes.join(','));
  ok('one small light, no shadow, off at Low', s.lights.length === 1 && !s.lights[0].on && !s.lights[0].shadow && s.lights[0].range <= 8 && I.lightOn === false, JSON.stringify(s.lights));
  await pg.evaluate(() => { window.__frontier.auto = false; window.__frontier.setQuality('high'); });
  await pg.waitForFunction(() => window.__saloonFront.lightOn === true, null, { timeout: 240000 }).catch(() => {});
  ok('and on at High', await pg.evaluate(() => window.__saloonFront.lightOn === true && window.__frontier.scene.children.some((o) => o.isPointLight && o.userData.saloonFront && o.visible)));
  ok('no page errors, no feature error', errs.length === 0 && !(await pg.evaluate(() => window.__frontier.featureErrors['saloon-front'])), errs.slice(0, 3).join('|'));
  await b.close(); server.close();
  console.log(res.every(Boolean) ? 'PASS' : 'FAIL'); process.exit(res.every(Boolean) ? 0 : 1);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
