// Plays Copper Creek through by pressing keys' worth of input (player.input), a picture at each stop, and reports.
//   node .claude/skills/run-copper-creek/driver.cjs [--quality low|medium|high|ultra] [--out folder] [--tour]
// A desktop browser with SOFTWARE graphics (SwiftShader): its speed ranks costs, it says nothing of a graphics card or a phone.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../..'), A = process.argv.slice(2);
const opt = (k, d) => { const i = A.indexOf(k); return i >= 0 && A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : d; };
const QUALITY = opt('--quality', 'low'), OUT = path.resolve(opt('--out', '/tmp/copper-creek-run')), TOUR = A.includes('--tour');
if (!['low', 'medium', 'high', 'ultra'].includes(QUALITY)) { console.error('--quality must be low, medium, high or ultra'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });

// The route. Each leg: walk through the waypoints [x,z] in order (the camera is turned towards the next one, forward held,
// run if asked) until `goal` says he has arrived; then a picture with the camera at (pitch, dist, yawOffset from his heading).
// yaw 0 looks towards -z; forward is (-sin yaw, -cos yaw). Only the first leg is placed; the rest start where the last ended.
// A waypoint is passed when he is within 0.5 m of it, or less than 0.5 m short of it along the line from the one before
// (or from where the leg began): at about 1 picture a second a run covers 2.5 m a picture and can step over a 0.5 m circle
// every time, back and forth, without ever landing in it (3 Dec 2026: 950 m run on the spot at (-2, 20)).
const LEGS = [
  { name: 'hall', start: [0.6, 0, 1], via: [[0.6, 2.8]], goal: 'p.z > 2.6', run: false, shot: { pitch: 0.15, dist: 4, yaw: 0.6 } },
  // (round the north side of the table at (2.8, 2.6): it and its chairs at (1.9, 2.9) and (3.1, 3.5) close the straight line, gaps under 0.6 m)
  { name: 'stairs-foot', via: [[1, 4.2], [4.5, 4.2], [6.6, 3.4]], goal: 'Math.hypot(p.x - 6.6, p.z - 3.4) < 0.5', run: false, shot: { pitch: 0.2, dist: 4, yaw: 3.0 } },
  { name: 'balcony', via: [[6.6, -5.5]], goal: 'p.y > 4.35 && p.z < -3.8', run: false, shot: { pitch: 0.3, dist: 3.5, yaw: 2.4 } },
  { name: 'balcony-along', via: [[1, -4.8]], goal: 'p.x < 2 && p.y > 4.3', run: true, shot: { pitch: 0.3, dist: 3.5, yaw: 2.4 } },
  { name: 'back-down', via: [[6.6, -4.8], [6.6, 3.6]], goal: 'p.y < 0.1 && p.z > 3', run: false, shot: { pitch: 0.15, dist: 4, yaw: 0.6 } },
  { name: 'half-doors', via: [[0.2, 4.5], [0.2, 9]], goal: 'p.z > 6', run: true, shot: { pitch: 0.1, dist: 3.4, yaw: 0.3 } },
  { name: 'street', nav: [2, 16], goal: 'p.z > 14.5 && Math.abs(p.y + 0.5) < 0.05', run: true, shot: { pitch: 0.12, dist: 4.5, yaw: 0.3 } },
];
// The crash site: past the lamp and the barrels at the assay office's corner (10.9, 11.1), out between the assay office and the
// cart, then up onto the crater's rim on the town side. Since 0.5.0 (crash.js) the ship is sunk in a crater whose deep middle
// is walled off: no standing place on the town side is much nearer (75, -75) than the rim, about 12.7 m out at (66, -66), so
// arriving is within 14 m.
// (nav: [x, z] plans its own way round what is in the way, and plans again when stuck; via: straight lines between points)
if (TOUR) LEGS.push(
  { name: 'street-west', nav: [-22, 16], goal: 'Math.hypot(p.x + 22, p.z - 16) < 1.2', run: true, shot: { pitch: 0.12, dist: 4.5, yaw: 0.3 } },
  { name: 'street-east', nav: [31, 16], goal: 'Math.hypot(p.x - 31, p.z - 16) < 1.2', run: true, shot: { pitch: 0.12, dist: 4.5, yaw: 0.3 } });
if (TOUR) LEGS.push({ name: 'crash-site', nav: [66, -66], goal: 'Math.hypot(p.x - 75, p.z + 75) < 14', run: true, maxMs: 150000, shot: { pitch: 0.12, dist: 5, yaw: 0.4 } });

server.listen(0, '127.0.0.1', async () => {
  const report = { version: null, quality: QUALITY, mode: process.env.CC_GPU ? 'desktop Chromium on the graphics card of this computer (CC_GPU=' + process.env.CC_GPU + ', full screen); not a phone' : 'desktop Chromium, software graphics (SwiftShader); not a graphics card, not a phone', tour: TOUR, features: [], featureErrors: {}, pageErrors: [], legs: [], pictures: [], ok: false };
  const b = await chromium.launch({ headless: !process.env.CC_GPU, args: [...(process.env.CC_GPU === 'win' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : process.env.CC_GPU === 'mac' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ ...(process.env.CC_GPU ? { viewport: null } : { viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }) })).newPage();
  if (process.env.CC_GPU) { const c = await p.context().newCDPSession(p); const { windowId } = await c.send('Browser.getWindowForTarget'); await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } }); await p.waitForTimeout(500); } /* (on the graphics card the window fills the screen; Playwright ignores --start-fullscreen) */
  // A feature module not yet written (js/features/<name>.js) is a 404 the game skips by design: it shows in featureErrors
  // and missingFiles, not as a page error. Any other missing file (a model, a texture, a script) fails the run.
  report.missingFiles = [];
  // The renderer killed for lack of memory (several browsers on one machine) is the machine, not the game: say so, exit 3.
  p.on('crash', () => { report.browserCrashed = 'The browser page was killed, most likely for lack of memory on a busy machine (see dmesg for oom-kill). Not a fault of the game: run again when fewer browsers are running.'; });
  p.on('pageerror', (e) => report.pageErrors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) report.pageErrors.push(m.text().slice(0, 200)); });
  p.on('response', (r) => { if (r.status() >= 400) { const u = new URL(r.url()).pathname; report.missingFiles.push(u); if (!/\/apps\/frontier\/js\/features\/[a-z]+\.js$/.test(u)) report.pageErrors.push('missing file (' + r.status() + '): ' + u); } });
  await p.addInitScript((q) => { try { localStorage.clear(); localStorage.setItem('copperCreek:quality', JSON.stringify(q)); } catch (e) {} }, QUALITY);
  const t00 = Date.now();
  try {
    await p.goto('http://127.0.0.1:' + server.address().port + '/?cycle=0', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__frontier && window.__frontier.S.frames > 5, null, { timeout: 180000 });
    await p.evaluate(() => window.__frontier.featuresReady);
    await p.evaluate((q) => { const F = window.__frontier; F.auto = false; F.setQuality(q); }, QUALITY);
    await p.click('#play').catch(() => {}); await p.waitForTimeout(500);
    await p.evaluate(() => { const h = document.getElementById('hint'); if (h) h.hidden = true; });
    Object.assign(report, await p.evaluate(() => { const F = window.__frontier; return { version: F.VERSION, quality: F.quality, features: F.feats.map((f) => f.name), featureErrors: F.featureErrors, featuresReady: true }; }));
    const shot = async (name) => { const f = path.join(OUT, name + '.png'); await p.screenshot({ path: f, timeout: 240000 }); report.pictures.push(f); };
    await shot('00-start'); /* (first, with the cowboy where the game puts him) */
    for (let i = 0; i < LEGS.length; i++) {
      const L = LEGS[i];
      const r = await p.evaluate(async ([L, MAXMS]) => {
        const F = window.__frontier, P = F.player, wait = (t) => new Promise((r) => setTimeout(r, t)), done = new Function('p', 'return ' + L.goal);
        if (L.start) { P.position.set(L.start[0], L.start[1], L.start[2]); P.state.vel.set(0, 0, 0); }
        P.cam.pitch = 0.15; P.cam.dist = 3.4; P.cam.cur = 3.4;
        // ---- route planning (legs with nav: [x, z]): a grid of what blocks him, a shortest route round it, straightened ----
        // Blocked: any box in world.solid between his knee and his head, widened by his radius and a margin. Cells he found
        // himself stuck in front of are added as blocked too, and the route planned again.
        const CELL = 0.5, KNEE = 0.45, TALL = 1.75, PAD = 0.3 + 0.2, learned = [];
        const plan = (from, to) => {
          const y = P.position.y, boxes = F.world.solid.filter((b) => b.max.y > y + KNEE && b.min.y < y + TALL);
          const x0 = Math.min(from[0], to[0]) - 14, z0 = Math.min(from[1], to[1]) - 14, W = Math.ceil((Math.max(from[0], to[0]) + 14 - x0) / CELL), H = Math.ceil((Math.max(from[1], to[1]) + 14 - z0) / CELL);
          const block = new Uint8Array(W * H), cx = (i) => x0 + (i + 0.5) * CELL, cz = (j) => z0 + (j + 0.5) * CELL;
          for (const b of boxes) { const i0 = Math.max(0, Math.floor((b.min.x - PAD - x0) / CELL)), i1 = Math.min(W - 1, Math.floor((b.max.x + PAD - x0) / CELL)), j0 = Math.max(0, Math.floor((b.min.z - PAD - z0) / CELL)), j1 = Math.min(H - 1, Math.floor((b.max.z + PAD - z0) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) block[j * W + i] = 1; }
          for (const [lx, lz] of learned) { const i = Math.floor((lx - x0) / CELL), j = Math.floor((lz - z0) / CELL); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, c = j + dj; if (a >= 0 && c >= 0 && a < W && c < H) block[c * W + a] = 1; } }
          const at = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor((x - x0) / CELL))), Math.min(H - 1, Math.max(0, Math.floor((z - z0) / CELL)))];
          const free = (c) => { if (!block[c[1] * W + c[0]]) return c; const seen = new Uint8Array(W * H), q = [c]; seen[c[1] * W + c[0]] = 1; while (q.length) { const [i, j] = q.shift(); if (!block[j * W + i]) return [i, j]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nj = j + b; if (ni >= 0 && nj >= 0 && ni < W && nj < H && !seen[nj * W + ni]) { seen[nj * W + ni] = 1; q.push([ni, nj]); } } } return c; };
          const s = free(at(from[0], from[1])), g = free(at(to[0], to[1])), S = s[1] * W + s[0], G = g[1] * W + g[0];
          const cost = new Float32Array(W * H).fill(Infinity), came = new Int32Array(W * H).fill(-1), open = [[0, S]]; cost[S] = 0;
          const hh = (k) => Math.hypot(k % W - g[0], Math.floor(k / W) - g[1]);
          while (open.length) { // a small binary heap on [estimate, cell]
            const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === k) break; [open[k], open[m]] = [open[m], open[k]]; k = m; } }
            const k = top[1]; if (k === G) break; const i = k % W, j = Math.floor(k / W);
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
              if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = nj * W + ni; if (block[n]) continue;
              if (di && dj && (block[j * W + ni] || block[nj * W + i])) continue; /* (no cutting a corner) */
              const c = cost[k] + (di && dj ? 1.4142 : 1); if (c >= cost[n]) continue; cost[n] = c; came[n] = k;
              open.push([c + hh(n), n]); let m = open.length - 1; while (m > 0) { const pa = (m - 1) >> 1; if (open[pa][0] <= open[m][0]) break; [open[pa], open[m]] = [open[m], open[pa]]; m = pa; }
            }
          }
          if (came[G] < 0 && G !== S) return null;
          const cells = []; for (let k = G; k !== -1; k = came[k]) cells.unshift([cx(k % W), cz(Math.floor(k / W))]);
          const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2)); for (let t = 0; t <= n; t++) { const c = at(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n); if (block[c[1] * W + c[0]]) return false; } return true; };
          const out = []; let a = [from[0], from[1]], k = 0; /* (straightened: from each corner, the farthest cell still in plain sight) */
          while (k < cells.length - 1) { let far = k + 1; for (let m = cells.length - 1; m > k + 1; m--) if (clear(a, cells[m])) { far = m; break; } out.push(cells[far]); a = cells[far]; k = far; }
          if (!out.length) out.push(cells[cells.length - 1] || to);
          return out;
        };
        const maxMs = L.maxMs || MAXMS, minFrames = Math.ceil(maxMs / 50), f0 = F.S.frames, t0 = performance.now(); let arrived = false, dist = 0, heading = P.cam.yaw, replans = 0, unstuck = 0, noRoute = false;
        let via = L.nav ? (plan([P.position.x, P.position.z], L.nav) || (noRoute = true, [L.nav])) : L.via.slice(), wp = 0;
        P.input.run = !!L.run; let prev = P.position.clone(), anchor = P.position.clone(), anchorT = t0; const from = [P.position.x, P.position.z];
        while (true) {
          const p = P.position; if (done(p)) { arrived = true; break; }
          const now = performance.now(), el = now - t0; if ((el > maxMs && F.S.frames - f0 >= minFrames) || el > maxMs * 3) break;
          while (wp < via.length - 1) { const w = via[wp], f = wp ? via[wp - 1] : from, sx = w[0] - f[0], sz = w[1] - f[1], sl = Math.hypot(sx, sz) || 1;
            if (Math.hypot(w[0] - p.x, w[1] - p.z) < 0.6 || ((w[0] - p.x) * sx + (w[1] - p.z) * sz) / sl < 0.5) wp++; else break; } /* (passed it, or close enough) */
          // stuck: under 0.4 m in 1.5 s. Back off and step aside, mark the spot ahead as blocked, plan again
          if (now - anchorT > 1500) {
            if (Math.hypot(p.x - anchor.x, p.z - anchor.z) < 0.4) {
              unstuck++; const fx = -Math.sin(heading), fz = -Math.cos(heading); learned.push([p.x + fx * 0.8, p.z + fz * 0.8]);
              P.input.fwd = 0; P.cam.yaw = heading + Math.PI + (unstuck % 2 ? 0.9 : -0.9); P.input.fwd = 1; await wait(500); P.input.fwd = 0;
              if (L.nav) { const np = plan([p.x, p.z], L.nav); if (np) { via = np; wp = 0; replans++; } }
            }
            anchor.copy(P.position); anchorT = performance.now();
          }
          const w = via[wp]; heading = Math.atan2(-(w[0] - p.x), -(w[1] - p.z)); P.cam.yaw = heading; P.input.fwd = 1;
          dist += Math.hypot(p.x - prev.x, p.z - prev.z); prev.copy(p); await wait(50);
        }
        P.input.fwd = 0; P.input.run = false; const frames = F.S.frames - f0, ms = performance.now() - t0;
        const p = P.position; return { arrived, ms: Math.round(ms), frames, fps: +(frames / (ms / 1000)).toFixed(2), metres: +dist.toFixed(1), at: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], heading, replans, unstuck, noRoute };
      }, [L, 90000]);
      // the picture: camera behind him, turned a little off his heading, and a plain render to read the cost of one picture
      await p.evaluate(([s, h]) => { const P = window.__frontier.player; P.cam.yaw = h + s.yaw; P.cam.pitch = s.pitch; P.cam.dist = s.dist; P.cam.cur = s.dist; }, [L.shot, r.heading]);
      await p.waitForTimeout(1200);
      const cost = await p.evaluate(() => { const F = window.__frontier; F.renderer.render(F.scene, F.camera); const i = F.renderer.info; return { triangles: i.render.triangles, drawCalls: i.render.calls }; });
      await shot(String(i + 1).padStart(2, '0') + '-' + L.name);
      report.legs.push({ name: L.name, arrived: r.arrived, goal: L.goal, at: r.at, metres: r.metres, seconds: +(r.ms / 1000).toFixed(1), frames: r.frames, fps: r.fps, replans: r.replans, unstuck: r.unstuck, noRoute: r.noRoute || undefined, triangles: cost.triangles, drawCalls: cost.drawCalls });
      console.error('leg ' + L.name + ': ' + (r.arrived ? 'arrived' : 'DID NOT ARRIVE') + ' at ' + r.at + ', ' + r.fps + ' fps' + (r.unstuck ? ', unstuck ' + r.unstuck + 'x' : '') + (r.noRoute ? ', no route found' : ''));
    }
  } catch (e) { report.pageErrors.push('driver: ' + String(e && e.message || e).slice(0, 300)); }
  report.totalSeconds = Math.round((Date.now() - t00) / 1000);
  report.note = process.env.CC_GPU ? 'Speeds are the graphics card of this computer at full screen: they rank costs between versions and say nothing of a phone. Nothing here was tried on a phone.' : 'Speeds are software graphics on a busy machine: they rank costs between versions and say nothing of a graphics card or a phone. Nothing here was tried on a phone.';
  if (report.browserCrashed) report.pageErrors = report.pageErrors.filter((e) => !/Target crashed|Target page, context or browser has been closed/.test(e));
  report.ok = !report.browserCrashed && report.pageErrors.length === 0 && report.legs.length === LEGS.length && report.legs.every((l) => l.arrived);
  console.log(JSON.stringify(report, null, 1));
  await b.close().catch(() => {}); server.close(); process.exit(report.ok ? 0 : report.browserCrashed ? 3 : 1);
});
