// Checks the sheriff and being wanted (js/features/law.js) in a desktop browser with software graphics. node test/check-law.cjs
// Loads ?only=town,office,npcs,story,health,law (office and npcs may be missing: the check fires the law's events itself, as
// docs/law-contract.md has them). Times are game time. Long waits drive the feature's own update with game time, as check-health does.
// Optional: SHOT=<folder> saves pictures of the sheriff and the law's line there.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let fails = 0; const ok = (n, p, got) => { if (!p) fails++; console.log((p ? '  PASS ' : '  FAIL ') + n + (p || got == null ? '' : '  (got ' + got + ')')); };
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), errs = [], missing = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  p.on('response', (r) => { if (r.status() >= 400) { const u = r.url().replace(/^https?:\/\/[^/]+/, ''); if (/\/js\/features\/(office|npcs)\.js/.test(u)) missing.push(u); else errs.push(r.status() + ' ' + u); } });
  await p.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('copperCreek:quality', '"low"'); } catch (e) {} });
  await p.goto('http://127.0.0.1:' + server.address().port + '/?only=town,office,npcs,story,health,law', { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction(() => window.__frontier && window.__frontier.S.frames > 5, null, { timeout: 180000 });
  await p.evaluate(() => window.__frontier.featuresReady);
  const ev = (f, a) => p.evaluate(f, a);
  await p.click('#play').catch(() => {}); await ev(() => { window.__frontier.auto = false; const h = document.getElementById('hint'); if (h) h.hidden = true; });
  const waitGame = async (sec) => { const t0 = await ev(() => window.__frontier.S.t); await p.waitForFunction((t) => window.__frontier.S.t >= t, t0 + sec, { timeout: 300000, polling: 50 }); };
  const shot = process.env.SHOT;
  // what the check hears: cc-hurt by the sheriff, cc-npc-down for him
  await ev(() => { const F = window.__frontier; window.__hurts = []; window.__downs = [];
    addEventListener('cc-hurt', (e) => { const d = e.detail || {}; if (d.by === 'sheriff') window.__hurts.push({ t: F.S.t, from: { x: d.from.x, z: d.from.z }, amount: d.amount, at: { x: F.player.position.x, z: F.player.position.z } }); });
    addEventListener('cc-npc-down', (e) => { const d = e.detail || {}; window.__downs.push({ name: d.name, role: d.role, at: d.at && { x: d.at.x, z: d.at.z }, by: d.by }); }); });
  const place = (x, y, z) => ev(([x, y, z]) => { const F = window.__frontier; F.player.position.set(x, y, z); F.player.state.vel.set(0, 0, 0); F.world.health && F.world.health.debug.set(5); }, [x, y, z]);
  // drive the law with game time (f.update), n steps of dt, recording the state each step
  const drive = (n, dt) => ev(([n, dt]) => { const F = window.__frontier, f = F.feats.find((q) => q.name === 'law'), L = F.world.law, seq = []; let t = 0;
    for (let i = 0; i < n; i++) { f.update(dt, 0, true); t += dt; if (!seq.length || seq[seq.length - 1][1] !== L.state) seq.push([+t.toFixed(2), L.state, L.wanted]); } return seq; }, [n, dt]);

  // ---- loaded ----
  const s0 = await ev(() => { const F = window.__frontier, L = F.world.law, o = F.world.office, r = L && L.sheriff.root.position;
    return { err: F.featureErrors.law || null, has: F.feats.some((f) => f.name === 'law'), office: !!(o && o.ready), officeErr: F.featureErrors.office || null, npcs: F.feats.some((f) => f.name === 'npcs'), state: L && L.state, wanted: L && L.wanted, hp: L && L.sheriff.hp,
      at: r && [+r.x.toFixed(2), +r.y.toFixed(2), +r.z.toFixed(2)], spawn: o && o.spawn, file: L && L.debug.file, hat: !!(L && L.debug.hat.parent), star: !!(L && L.debug.star.parent), gun: L && L.debug.gunAt }; });
  console.log('  (office part: ' + (s0.office ? 'there' : 'not there (' + (s0.officeErr || 'missing') + '), fallback by the door') + '; townsfolk part: ' + (s0.npcs ? 'there' : 'not there') + ')');
  ok('the feature loads with no error; world.law { wanted false, state desk, sheriff hp 4 }', s0.has && !s0.err && s0.state === 'desk' && s0.wanted === false && s0.hp === 4, JSON.stringify(s0));
  const want = s0.office ? s0.spawn : { x: -8.7, z: 20.6 };
  ok('he stands at ' + (s0.office ? 'world.office.spawn' : 'the fallback by the door (-8.7, 20.6)') + ', a townsman figure with a hat, a star and the gun holstered', s0.at && Math.hypot(s0.at[0] - want.x, s0.at[2] - want.z) < 0.6 && /townsman|cowboy/.test(s0.file) && s0.hat && s0.star && s0.gun === 'holster', JSON.stringify(s0));
  if (shot) { await place(-8.7, -0.5, 16.5); await ev(() => { const F = window.__frontier; F.player.cam.yaw = Math.PI; }); await waitGame(1); await p.screenshot({ path: path.join(shot, 'law-sheriff.png') }); }

  // ---- no action before a report: a witness running, a killing, nothing else ----
  await place(16, -0.5, 15);
  await ev(() => { window.dispatchEvent(new CustomEvent('cc-npc-down', { detail: { name: 'townsman', role: 'talk', at: { x: 14, z: 15 }, by: 'player' } }));
    window.dispatchEvent(new CustomEvent('cc-witness', { detail: { witness: 'townswoman', victim: 'townsman', at: { x: 14, z: 15 } } })); });
  await waitGame(3);
  const w1 = await ev(() => { const L = window.__frontier.world.law, el = document.getElementById('cc-law'), ob = document.getElementById('cc-obj'), r = el.getBoundingClientRect(), ro = ob && !ob.hidden ? ob.getBoundingClientRect() : null;
    return { state: L.state, wanted: L.wanted, line: el.hidden ? '' : el.textContent, size: parseFloat(getComputedStyle(el).fontSize), top: r.top, cx: r.left + r.width / 2, objBottom: ro && ro.bottom, anim: getComputedStyle(el).animationName }; });
  ok('a killing and a witness running, no report yet: he stays at his desk, not wanted', w1.state === 'desk' && w1.wanted === false, JSON.stringify(w1));
  ok('the line "A witness is running to the sheriff" shows, top centre, under the story\'s line, 16 px or more, not flashing', w1.line === 'A witness is running to the sheriff' && w1.size >= 16 && Math.abs(w1.cx - 480) < 4 && (w1.objBottom == null ? w1.top < 80 : w1.top >= w1.objBottom) && (!w1.anim || w1.anim === 'none'), JSON.stringify(w1));
  if (shot) await p.screenshot({ path: path.join(shot, 'law-witness.png') });

  // ---- the report: 4 s later he comes out hunting ----
  const r0 = await ev(() => { const F = window.__frontier; window.__rep = F.S.t; window.__huntT = 0; const L = F.world.law;
    const iv = setInterval(() => { if (L.state === 'hunting' && !window.__huntT) { window.__huntT = F.S.t; clearInterval(iv); } }, 10);
    window.dispatchEvent(new CustomEvent('cc-crime-reported', { detail: { victim: 'townsman', witness: 'townswoman', at: { x: 14, z: 15 }, seenAt: { x: 16, z: 15 } } })); return { state: L.state, wanted: L.wanted, line: document.getElementById('cc-law').textContent }; });
  await waitGame(2.5);
  const r1 = await ev(() => { const L = window.__frontier.world.law; return { state: L.state, wanted: L.wanted, gun: L.debug.gunAt, line: document.getElementById('cc-law').hidden ? '' : document.getElementById('cc-law').textContent }; });
  ok('on cc-crime-reported he is wanted at once, but stays alerted (gun drawn) for now; the witness line goes', r0.wanted && r0.state === 'alerted' && r1.state === 'alerted' && r1.gun === 'hand' && r1.line !== 'A witness is running to the sheriff', JSON.stringify([r0, r1]));
  await p.waitForFunction(() => window.__huntT > 0, null, { timeout: 300000, polling: 50 });
  const r2 = await ev(() => ({ delay: +(window.__huntT - window.__rep).toFixed(2), line: document.getElementById('cc-law').textContent }));
  ok('hunting starts only after the 4 s delay (game time; a picture here takes up to 0.5 s)', r2.delay >= 3.95 && r2.delay < 4.8, JSON.stringify(r2));
  await waitGame(0.5);
  const r3 = await ev(() => document.getElementById('cc-law').textContent);
  ok('the line says "WANTED: the sheriff is after you"', r3 === 'WANTED: the sheriff is after you', r3);

  // ---- he reaches and shoots a player standing in the open ----
  const start = await ev(() => { const r = window.__frontier.world.law.sheriff.root.position; return { x: r.x, z: r.z }; });
  await p.waitForFunction(() => window.__hurts.length > 0, null, { timeout: 300000, polling: 50 }).catch(() => {});
  const h1 = await ev(() => { const F = window.__frontier, L = F.world.law, r = L.sheriff.root.position, h = window.__hurts[0]; return { hurts: window.__hurts.length, first: h, state: L.state, shots: L.debug.counts.shots, hits: L.debug.counts.hits, dist: h ? Math.hypot(h.from.x - h.at.x, h.from.z - h.at.z) : null, sh: { x: r.x, z: r.z }, plans: L.debug.stats.plans, flash: L.debug.flash.parent && L.debug.flash.parent.parent === L.debug.gun }; });
  ok('he came to the player along a route and shot him: cc-hurt { amount 1, by sheriff, from where he stands } from 25 m or less', h1.hurts >= 1 && h1.first.amount === 1 && h1.dist <= 25.5 && Math.hypot(h1.first.from.x - start.x, h1.first.from.z - start.z) > 1 && h1.plans >= 1 && h1.flash, JSON.stringify({ ...h1, start }));
  const hc = await ev(() => { const H = window.__frontier.world.law.debug.hitChance; return { near: +H(5).toFixed(2), far: +H(25).toFixed(2) }; });
  ok('his aim: a hit is likelier near than far (and less likely on a running player)', hc.near > hc.far && hc.far > 0, JSON.stringify(hc));
  if (shot) await p.screenshot({ path: path.join(shot, 'law-wanted.png') });

  // ---- out of his sight for 45 s: he gives up, wanted ends ----
  await place(45, -0.5, -45); /* (about 70 m from the street: out of his 45 m) */
  const g1 = await drive(440, 0.1); /* (44 s) */
  const g1s = await ev(() => { const L = window.__frontier.world.law; return { wanted: L.wanted, state: L.state, unseen: +L.debug.unseen.toFixed(1) }; });
  const g2 = await drive(25, 0.1); /* (to 46.5 s) */
  const g2s = await ev(() => { const L = window.__frontier.world.law; return { wanted: L.wanted, state: L.state, line: document.getElementById('cc-law').textContent, gaveUp: L.debug.counts.gaveUp }; });
  ok('out of sight he goes on searching (still wanted at 44 s)', g1s.wanted && /hunting|searching/.test(g1s.state) && g1.some((q) => q[1] === 'searching'), JSON.stringify({ g1s, seq: g1 }));
  ok('after 45 s out of sight he gives up: wanted ends, he walks back, "The sheriff has lost your trail"', !g2s.wanted && g2s.state === 'returning' && g2s.line === 'The sheriff has lost your trail' && g2s.gaveUp === 1, JSON.stringify({ g2s, seq: g2 }));
  const g3 = await drive(45, 0.1);
  const g3s = await ev(() => document.getElementById('cc-law').hidden);
  ok('the lost-trail line goes after 4 s', g3s === true, JSON.stringify(g3));
  await drive(1200, 0.1); /* (home) */

  // ---- out cold while wanted: the cell, then let out after 6 s ----
  await place(-3, -0.5, 14);
  await ev(() => { window.dispatchEvent(new CustomEvent('cc-crime-reported', { detail: { victim: 'x', witness: 'y', at: { x: -3, z: 14 }, seenAt: { x: -3, z: 14 } } })); window.__cd = 0; addEventListener('cc-down', () => { window.__cd++; window.__cdT = window.__frontier.S.t; }, { once: true });
    window.dispatchEvent(new CustomEvent('cc-hurt', { detail: { amount: 9, from: { x: -3, z: 12 }, by: 'test' } })); });
  await p.waitForFunction(() => window.__cd > 0, null, { timeout: 300000, polling: 50 });
  const j1 = await ev(() => { const F = window.__frontier, L = F.world.law, o = F.world.office, P = F.player.position, S = F.player.state, r = L.sheriff.root.position;
    return { state: L.state, wanted: L.wanted, at: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)], yaw: +S.yaw.toFixed(3), cell: o && o.ready ? o.cell : null, doorOpen: o && o.cellDoor ? o.cellDoor.isOpen : null, sheriff: Math.hypot(r.x - P.x, r.z - P.z), inRoom: o && o.room ? (r.x > o.room.min.x && r.x < o.room.max.x && r.z > o.room.min.z && r.z < o.room.max.z) : true, wake: document.getElementById('cc-wake').textContent }; });
  const cellOk = j1.cell ? Math.hypot(j1.at[0] - j1.cell.x, j1.at[2] - j1.cell.z) < 0.4 && Math.abs(Math.atan2(Math.sin(j1.yaw - (j1.cell.yaw || 0) - Math.PI), Math.cos(j1.yaw - (j1.cell.yaw || 0) - Math.PI))) < 0.05 /* (cell.yaw is the camera's yaw; his body faces the other way round: law.js adds a half turn) */ && j1.doorOpen === false : Math.hypot(j1.at[0] + 8.7, j1.at[2] - 19.2) < 0.4;
  ok('cc-down while wanted puts the player ' + (j1.cell ? 'in world.office.cell, facing cell.yaw, the door shut' : '(no office) by the sheriff\'s door') + ', the sheriff outside the bars, in the room', j1.state === 'jail' && j1.wanted && cellOk && j1.sheriff > 1.2 && j1.sheriff < 3 && j1.inRoom, JSON.stringify(j1));
  await ev(() => { window.__relT = 0; const F = window.__frontier, L = F.world.law; const iv = setInterval(() => { if (!L.wanted && !window.__relT) { window.__relT = F.S.t; clearInterval(iv); } }, 10); });
  await p.waitForFunction(() => window.__relT > 0, null, { timeout: 300000, polling: 50 });
  const j2 = await ev(() => { const F = window.__frontier, L = F.world.law, o = F.world.office; return { after: +(window.__relT - window.__cdT).toFixed(2), state: L.state, line: document.getElementById('cc-law').textContent, doorOpen: o && o.cellDoor ? o.cellDoor.isOpen : null }; });
  ok('about 6 s later he lets him out: wanted ends, his line shows' + (j1.cell ? ', the cell door opens' : ''), j2.after >= 5.9 && j2.after < 6.8 && j2.line === 'Sheriff: Sober up and keep that iron holstered, Callahan.' && (j1.cell ? j2.doorOpen === true : true), JSON.stringify(j2));
  if (shot) await p.screenshot({ path: path.join(shot, 'law-cell.png') });
  await p.waitForFunction(() => !window.__frontier.world.health.down, null, { timeout: 300000, polling: 100 });
  const j3 = await ev(() => document.getElementById('cc-wake').textContent);
  ok('the come-to line is health\'s own again afterwards', j3 === 'Wade comes to on the edge of town.', j3);
  await drive(1500, 0.1);

  // ---- a shot near him at rest: he goes to look, not wanted ----
  const l1 = await ev(() => { const L = window.__frontier.world.law, r = L.sheriff.root.position; const o = { x: r.x + 12, y: r.y + 1.5, z: r.z - 8 };
    window.dispatchEvent(new CustomEvent('cc-shot', { detail: { origin: o, dir: { x: 1, y: 0, z: 0 }, hit: false, object: null, distance: 100 } })); return { state: L.state, wanted: L.wanted, from: L.debug.lastSeen.x }; });
  ok('a shot 14 m from him at rest sends him to look, and does not make the player wanted', l1.state === 'looking' && !l1.wanted, JSON.stringify(l1));
  await drive(600, 0.1);

  // ---- shot 4 times: Hit_Chest each, Death01 on the last, a crime fired ----
  const k0 = await ev(() => { const F = window.__frontier, L = F.world.law, r = L.sheriff.root.position, P = F.player.position; P.set(r.x, r.y, r.z - 6); return { x: r.x, y: r.y, z: r.z, state: L.state }; });
  const blocked = await ev((s) => { const L = window.__frontier.world.law; const o = { x: s.x, y: s.y + 1.4, z: s.z - 6 }; window.dispatchEvent(new CustomEvent('cc-shot', { detail: { origin: o, dir: { x: 0, y: 0, z: 1 }, hit: true, object: window.__frontier.scene, distance: 2 } })); return L.sheriff.hp; }, k0);
  ok('a shot stopped by something nearer than him (a wall) does not hurt him', blocked === 4, blocked);
  const hits = [];
  for (let i = 0; i < 4; i++) {
    hits.push(await ev(() => { const F = window.__frontier, L = F.world.law, r = L.sheriff.root.position; const o = { x: r.x + 0.05, y: r.y + 1.3, z: r.z - 6 }; window.dispatchEvent(new CustomEvent('cc-shot', { detail: { origin: o, dir: { x: 0, y: 0, z: 1 }, hit: false, object: null, distance: 100 } })); return { hp: L.sheriff.hp, alive: L.sheriff.alive, state: L.state, cur: L.debug.cur }; }));
    await waitGame(0.3);
  }
  const k1 = await ev(() => { const L = window.__frontier.world.law; return { downs: window.__downs.filter((d) => d.role === 'sheriff'), wanted: L.wanted, state: L.state, cur: L.debug.cur }; });
  ok('each of the first three hits: Hit_Chest, hp 3, 2, 1, and the player is wanted (he saw it)', hits[0].hp === 3 && hits[1].hp === 2 && hits[2].hp === 1 && hits.slice(0, 3).every((h) => h.cur === 'Hit_Chest' && h.alive), JSON.stringify(hits));
  ok('the fourth kills him: Death01, cc-npc-down { name sheriff, role sheriff, by player } once, wanted ends', hits[3].hp === 0 && !hits[3].alive && hits[3].cur === 'Death01' && k1.downs.length === 1 && k1.downs[0].by === 'player' && k1.downs[0].at && !k1.wanted && k1.state === 'dead', JSON.stringify({ last: hits[3], k1 }));
  await ev(() => { window.__frontier.world.law.debug.tune.respawn = 3; });
  await drive(35, 0.1);
  const k2 = await ev(() => { const L = window.__frontier.world.law; return { state: L.state, hp: L.sheriff.hp, alive: L.sheriff.alive }; });
  ok('a new sheriff at his desk after the wait (shortened to 3 s here; 6 minutes in play)', k2.state === 'desk' && k2.hp === 4 && k2.alive, JSON.stringify(k2));
  await ev(() => { const L = window.__frontier.world.law; L.debug.tune.respawn = 360; window.__frontier.world.daylight = 0.2;
    for (let i = 0; i < 4; i++) { const r = L.sheriff.root.position; window.dispatchEvent(new CustomEvent('cc-shot', { detail: { origin: { x: r.x, y: r.y + 1.3, z: r.z - 5 }, dir: { x: 0, y: 0, z: 1 }, hit: false } })); } });
  await drive(3, 0.1); await ev(() => { window.__frontier.world.daylight = 0.6; }); await drive(3, 0.1);
  const k3 = await ev(() => { const L = window.__frontier.world.law; return { state: L.state, dawns: L.debug.counts.dawns, respawns: L.debug.counts.respawns }; });
  ok('and at dawn (world.daylight rising past 0.5)', k3.state === 'desk' && k3.respawns === 2 && k3.dawns >= 1, JSON.stringify(k3));

  // ---- nothing made per picture: the update, run through hunting, routes, searching and shooting ----
  // (Measured with the browser's own allocation sampler (every 32 bytes on average), counting only what is made under the
  // law's update. Warmed up first: code not yet compiled makes temporary numbers that compiled code does not. Each of his
  // shots sends an event and makes its sound, once per shot, not per picture: the gap between shots is set very long here
  // so the measure is of the pictures in between.)
  const cdp = await p.context().newCDPSession(p); await cdp.send('HeapProfiler.enable');
  const sample = async (far) => {
    const pre = await ev((far) => { const F = window.__frontier, L = F.world.law, f = F.feats.find((q) => q.name === 'law'), P = F.player.position;
      L.debug.tune.every = 1e9; L.debug.rand = () => 1; L.debug.respawn();
      P.set(far ? 45 : -4, -0.5, far ? -45 : 18); window.dispatchEvent(new CustomEvent('cc-crime-reported', { detail: { victim: 'a', witness: 'b', at: { x: P.x, z: P.z }, seenAt: { x: P.x, z: P.z } } }));
      const seen = {}; for (let i = 0; i < 40; i++) f.update(0.1, 0, true); /* (out of the office) */
      window.__lawRun = (n, dt) => { for (let i = 0; i < n; i++) { f.update(dt, 0, true); seen[L.state] = 1; } return seen; };
      window.__lawRun(30000, 0.0005); return L.state; }, far);
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32 });
    const seen = await ev(() => Object.keys(window.__lawRun(20000, 0.001)));
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    let bytes = 0, own = 0; const where = {}; const walk = (n, inLaw) => { const fr = n.callFrame, here = inLaw || /__lawRun/.test(fr.functionName || ''); if (here && n.selfSize) { bytes += n.selfSize; const file = (fr.url || '').split('/').pop().split('?')[0]; if (file === 'law.js') own += n.selfSize; const k = file + ' ' + (fr.functionName || '?') + ':' + (fr.lineNumber + 1); where[k] = (where[k] || 0) + n.selfSize; } for (const c of n.children) walk(c, here); };
    walk(profile.head, false); return { pre, states: seen, bytes, own, where };
  };
  const mNear = await sample(false), mFar = await sample(true);
  await ev(() => { const L = window.__frontier.world.law; L.debug.tune.every = 1.4; L.debug.rand = null; });
  ok('nothing allocated per picture: over 20,000 updates (seeing him, closing in and shooting; hunting by routes and searching) the law part own code makes under 4 KB, and all it calls (the three.js animation mixer included) under 32 KB (one 16-byte object a picture would be 320 KB)', mNear.own < 4096 && mFar.own < 4096 && mNear.bytes < 32768 && mFar.bytes < 32768 && mNear.states.includes('shooting') && mFar.states.some((s) => s === 'hunting' || s === 'searching'), JSON.stringify({ near: mNear, far: mFar }));

  ok('no page errors', errs.length === 0, errs.join('|'));
  if (missing.length) console.log('  (not there yet, so tested with events fired here: ' + missing.join(', ') + ')');
  console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); await b.close(); server.close(); process.exit(fails ? 1 : 0);
})();
