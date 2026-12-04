// Checks the sheriff's office (js/features/office.js, with the door cut in js/features/town.js). node test/check-office.cjs
// Run alone, software graphics. Prints PASS or FAIL.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let fails = 0; const ok = (n, p, got) => { if (!p) fails++; console.log((p ? '  PASS ' : '  FAIL ') + n + (p || got == null ? '' : '  (got ' + got + ')')); };
(async () => {
  const dir = path.join(ROOT, 'models/office');
  if (fs.existsSync(dir)) { const bytes = fs.readdirSync(dir).reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0); ok('models/office is under 1 MB with credits and a licence beside it', bytes < 1e6 && fs.existsSync(path.join(dir, 'CREDITS.txt')) && fs.readdirSync(dir).some((f) => /^LICENSE/.test(f)), bytes); }
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  p.on('response', (r) => { if (r.status() >= 400 && !/\/js\/features\/(?!office\.js)[a-z-]+\.js/.test(r.url())) errs.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '')); });
  await p.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('copperCreek:quality', '"low"'); } catch (e) {} });
  await p.goto('http://127.0.0.1:' + server.address().port + '/?only=town,signs,office,story&cycle=0', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__frontier && window.__frontier.S.frames > 5, null, { timeout: 180000 });
  await p.evaluate(() => window.__frontier.featuresReady); await p.click('#play').catch(() => {}); await p.evaluate(() => { document.getElementById('hint').hidden = true; window.__frontier.auto = false; });
  const o = await p.evaluate(() => { const F = window.__frontier, O = F.world.office, pt = (a) => !!a && Number.isFinite(a.x) && Number.isFinite(a.z);
    return { has: !!O, ready: O && O.ready, built: O && O.built, pts: !!O && ['door', 'inside', 'desk', 'spawn', 'cell'].every((k) => pt(O[k])), yaws: !!O && Number.isFinite(O.spawn.yaw) && Number.isFinite(O.cell.yaw),
      cd: !!O && typeof O.cellDoor.open === 'function' && typeof O.cellDoor.isOpen === 'boolean', room: !!O && O.room.isBox3 === true && !O.room.isEmpty(), O: O && { door: O.door, inside: O.inside, desk: O.desk, spawn: O.spawn, cell: O.cell },
      inRoom: !!O && ['inside', 'desk', 'spawn', 'cell'].every((k) => O.room.containsPoint(new F.THREE.Vector3(O[k].x, O.room.min.y + 0.5, O[k].z))), doorOutside: !!O && O.door.z < O.room.min.z - 1,
      light: F.scene.getObjectByName('office-light') ? 1 : 0, posters: F.scene.children.filter((c) => /^office-poster/.test(c.name)).length, errs: F.featureErrors, notice: !!F.scene.getObjectByName('story-notice') }; });
  console.log('  world.office', JSON.stringify(o.O));
  ok('world.office is there and ready, the room built', o.has && o.ready && o.built, JSON.stringify([o.has, o.ready, o.built]));
  ok('door, inside, desk, spawn and cell are points; spawn and cell have a yaw', o.pts && o.yaws);
  ok('cellDoor has open(bool) and isOpen; room is a Box3 holding inside, desk, spawn and cell; door is on the street', o.cd && o.room && o.inRoom && o.doorOutside, JSON.stringify([o.cd, o.room, o.inRoom, o.doorOutside]));
  ok('one light, six wanted posters, the story notice still on the front', o.light === 1 && o.posters === 6 && o.notice, JSON.stringify([o.light, o.posters, o.notice]));
  const walk = (sx, sz, yaw, ms, stopZ) => p.evaluate(async ([sx, sz, yaw, ms, stopZ]) => { const F = window.__frontier, P = F.player, wait = (t) => new Promise((r) => setTimeout(r, t));
    P.position.set(sx, -0.5, sz); P.state.vel.set(0, 0, 0); P.cam.yaw = yaw; await wait(300); P.input.fwd = 1; const f0 = F.S.frames, t0 = performance.now();
    while ((performance.now() - t0 < ms || F.S.frames - f0 < 60) && performance.now() - t0 < 150000 && P.position.z < stopZ) { P.cam.yaw = yaw; await wait(50); } /* (held each step, as the tour does: on GitHub's slower machine he drifted 6 m off line) */
    P.input.fwd = 0; await wait(200); return { x: +P.position.x.toFixed(2), y: +P.position.y.toFixed(2), z: +P.position.z.toFixed(2) }; }, [sx, sz, yaw, ms, stopZ]);
  const dx = o.O.door.x, sz = o.O.inside.z;
  const w = await walk(dx, 20.5, Math.PI, 7000, sz + 0.5);
  ok('from the street the player walks through the door into the room (up the porch step, standing on the floor)', w.z >= sz && Math.abs(w.x - dx) < 0.7 && w.y > -0.25, JSON.stringify(w));
  const side = await walk(dx + 2.5, 20.5, Math.PI, 6000, 26); /* (beside the door he is stopped by the wall) */
  ok('beside the door the wall stops him', side.z < 24.6, JSON.stringify(side));
  const cx = -10.05, shut = await walk(cx, 26.6, Math.PI, 5000, 29.5);
  ok('the cell door, shut, blocks him', shut.z < 28.4, JSON.stringify(shut));
  const st = await p.evaluate(async () => { const O = window.__frontier.world.office, S = window.__frontier.world.solid, a = O.cellDoor.isOpen, n0 = S.length; O.cellDoor.open(true); const open = O.cellDoor.isOpen, n1 = S.length;
    await new Promise((r) => setTimeout(r, 2500)); return { a, open, dn: n0 - n1, angle: +O.cellDoor.angle.toFixed(2) }; });
  ok('open(true) swings the door (about a quarter turn) and takes its box out of world.solid', st.a === false && st.open === true && st.dn === 1 && Math.abs(st.angle + 1.57) < 0.1, JSON.stringify(st));
  const open = await walk(cx, 26.6, Math.PI, 5000, 29.8);
  ok('with the door open he walks into the cell', open.z >= 29.7 && Math.abs(open.x - cx) < 0.6, JSON.stringify(open));
  const back = await p.evaluate(async () => { const O = window.__frontier.world.office, S = window.__frontier.world.solid, n0 = S.length; O.cellDoor.open(false); const n1 = S.length; await new Promise((r) => setTimeout(r, 2500)); return { dn: n1 - n0, angle: +O.cellDoor.angle.toFixed(2), isOpen: O.cellDoor.isOpen }; });
  ok('open(false) shuts it again and its box is back', back.dn === 1 && back.angle === 0 && back.isOpen === false, JSON.stringify(back));
  ok('no page or feature errors', errs.length === 0 && !Object.keys(o.errs).length, errs.join('|') + JSON.stringify(o.errs));
  await b.close(); server.close();
  console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
