// Copper Creek: day and night (0.4.0). A feature of its own (js/features/daynight.js). The clock starts at five in the
// afternoon (the look the game had before) and turns: one game day is DAY_MIN real minutes. The sun climbs and sets
// along its path; after dusk the same light becomes the moon (cool and dim, still casting shadows: one light, no extra
// cost), the sky dome darkens, stars come out, the haze goes blue-grey and the lamps burn brighter.
// N moves the clock on three hours; a small word on the screen says the time. The start card's "Time of day" holds
// the clock at morning, noon, late afternoon, sunset or night, or lets it turn.
// Page options: ?time=21 starts at that hour; ?cycle=0 holds the clock still (for checks and pictures that must match).
// It sets world.daylight (0 night .. 1 day) for other parts to read (the grade's light shafts fade with it).
// It never fights the colour grade: the grade's sun, fill and haze are taken as the daytime values whenever they change.
export function setup(ctx) {
  const { THREE, scene, camera, renderer, world } = ctx;
  const DAY_MIN = 24;                                   /* real minutes for a whole game day */
  const qs = new URLSearchParams(location.search);
  let hour = qs.has('time') ? (((+qs.get('time') || 0) % 24) + 24) % 24 : 17;
  let running = qs.get('cycle') !== '0';
  // the start card's "Time of day" (remembered): turning, or held at one hour. A page option (?time, ?cycle) wins over it.
  const sel = document.getElementById('timeofday'), store = ctx.store;
  const choose = (v) => { if (v === 'cycle') running = true; else { running = false; hour = +v; } };
  if (sel) {
    const saved = store ? store.get('timeofday', 'cycle') : 'cycle';
    if ([...sel.options].some((o) => o.value === saved)) sel.value = saved;
    if (!qs.has('time') && !qs.has('cycle')) choose(sel.value);
    sel.addEventListener('change', () => { choose(sel.value); if (store) store.set('timeofday', sel.value); });
  }

  const sun = world.sun, hemi = scene.children.find((o) => o.isHemisphereLight), fog = scene.fog;
  const sunDir = world.sunDir; if (!sunDir) throw new Error('world.sunDir missing (an older world.js)'); /* (skipped cleanly, never a fault every picture) */                          /* world.update places the light along this each picture */
  const proc = scene.getObjectByName('sky'), pu = proc && proc.material.uniforms;
  const deg = THREE.MathUtils.degToRad;

  // ---- the daytime values: what is there now, and again whenever another part (the grade) changes them ----
  const day = { sunC: sun.color.clone(), sunI: sun.intensity, hemiC: hemi ? hemi.color.clone() : null, hemiI: hemi ? hemi.intensity : 0, fogC: fog ? fog.color.clone() : null,
    exp: renderer.toneMappingExposure };
  const wrote = { sunC: new THREE.Color(), sunI: NaN, hemiC: new THREE.Color(), hemiI: NaN, fogC: new THREE.Color() };
  const adopt = () => {
    if (!sun.color.equals(wrote.sunC)) day.sunC.copy(sun.color);
    if (sun.intensity !== wrote.sunI) day.sunI = sun.intensity;
    if (hemi && !hemi.color.equals(wrote.hemiC)) day.hemiC.copy(hemi.color);
    if (hemi && hemi.intensity !== wrote.hemiI) day.hemiI = hemi.intensity;
    if (fog && !fog.color.equals(wrote.fogC)) day.fogC.copy(fog.color);
  };

  const NOON = new THREE.Color(0xfff3e2), MOON = new THREE.Color(0x9db4e6), NIGHT_FILL = new THREE.Color(0x34435f), NIGHT_FOG = new THREE.Color(0x1b2233);
  const DUSK = new THREE.Color(0xff9a5a), DOME_DAY = new THREE.Color(0xffe6c8), DOME_NIGHT = new THREE.Color(0x101a30), DOME_DUSK = new THREE.Color(0xff9e72);

  // ---- stars and the moon: on a sphere that follows the camera, drawn behind everything ----
  const SN = 1600, sp = new Float32Array(SN * 3), sc = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) {
    const u = Math.random(), v = Math.random() * 0.92 + 0.08, th = u * Math.PI * 2, y = v, r = Math.sqrt(1 - y * y); /* (upper sky only) */
    sp[i * 3] = Math.cos(th) * r * 900; sp[i * 3 + 1] = y * 900; sp[i * 3 + 2] = Math.sin(th) * r * 900;
    const b = 0.45 + Math.pow(Math.random(), 3) * 1.6, tint = Math.random();
    sc[i * 3] = b * (tint < 0.15 ? 0.8 : 1); sc[i * 3 + 1] = b * 0.95; sc[i * 3 + 2] = b * (tint > 0.85 ? 0.8 : 1);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const starMat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
  const stars = new THREE.Points(sg, starMat); stars.name = 'stars'; stars.renderOrder = -9; stars.frustumCulled = false; scene.add(stars);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 32), moonMat); moon.name = 'moon'; moon.userData.noHit = true; moon.renderOrder = -8; moon.frustumCulled = false; scene.add(moon);

  // ---- the time on the screen ----
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);padding:6px 16px;border-radius:4px;background:rgba(30,18,8,.72);color:#f3dcae;font:600 15px Georgia,serif;letter-spacing:.06em;pointer-events:none;opacity:0;transition:opacity .4s;z-index:9';
  document.body.appendChild(note); let noteT = 0;
  const clockText = () => { const h = Math.floor(hour), m = Math.floor((hour - h) * 60), h12 = ((h + 11) % 12) + 1; return h12 + ':' + String(m).padStart(2, '0') + (h < 12 ? ' in the morning' : h < 18 ? ' in the afternoon' : ' in the evening'); };
  addEventListener('keydown', (e) => {
    if (!playingNow || e.code !== 'KeyN' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
    hour = (hour + 3) % 24; note.textContent = clockText(); note.style.opacity = '1'; noteT = 2;
  });

  // ---- the sky's reflection (scene.environment): this three.js (r160) has no scene.environmentIntensity, so each
  // surface's own envMapIntensity is scaled from what it had; surfaces added later are found on the next sweep ----
  let envK = 1, envSeen = 1, sweepT = 0; const mats = new Set();
  const sweep = () => { scene.traverse((o) => { if (!o.isMesh || !o.material) return; for (const m of [].concat(o.material)) if (m.envMapIntensity != null && !mats.has(m)) { m.userData.env0 = m.envMapIntensity; mats.add(m); } }); envSeen = NaN; };
  const envDim = (dt) => {
    if ((sweepT -= dt) <= 0) { sweepT = 2; sweep(); }
    if (Math.abs(envK - envSeen) < 0.002) return; envSeen = envK;
    mats.forEach((m) => { m.envMapIntensity = m.userData.env0 * envK; });
  };

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const tmpC = new THREE.Color(), moonDir = new THREE.Vector3();
  let first = true;

  let domeObj = null, domeLook = 0, playingNow = false;
  function place() {
    // the sun: up at six, down at six, 55 degrees at noon, in the west in the afternoon (as before: 13 degrees at five)
    const sunEl = 55 * Math.sin(Math.PI * (hour - 6) / 12), sunAz = -115 + (hour - 17) * 15;
    const nightH = ((hour - 18) % 24 + 24) % 24, moonEl = nightH < 12 ? 48 * Math.sin(Math.PI * nightH / 12) : -10, moonAz = sunAz + 180;
    const dayK = smooth(-5, 8, sunEl);                 /* 0 at night, 1 by day, the twilight between */
    const lowK = 1 - smooth(10, 35, sunEl);            /* how far towards sunrise or sunset colours */
    const moonK = (1 - dayK) * smooth(-2, 12, moonEl);
    world.daylight = dayK;

    if (dayK > 0.02 || moonK < 0.02) sunDir.setFromSphericalCoords(1, deg(90 - Math.max(sunEl, 2)), deg(sunAz));
    else sunDir.setFromSphericalCoords(1, deg(90 - Math.max(moonEl, 6)), deg(moonAz));
    if (pu) pu.sunPosition.value.setFromSphericalCoords(1, deg(90 - sunEl), deg(sunAz));

    // the key light: the sun's colour (whiter high, the grade's warm gold low), fading through twilight into the moon
    tmpC.copy(day.sunC).lerp(NOON, (1 - lowK) * 0.6); if (sunEl < 6) tmpC.lerp(DUSK, smooth(6, -2, sunEl) * 0.5);
    if (dayK > 0.02 || moonK < 0.02) { sun.color.copy(tmpC); sun.intensity = day.sunI * dayK; }
    else { sun.color.copy(MOON); sun.intensity = day.sunI * 0.11 * moonK; }
    wrote.sunC.copy(sun.color); wrote.sunI = sun.intensity;

    if (hemi) { hemi.color.copy(day.hemiC).lerp(NIGHT_FILL, 1 - dayK); hemi.intensity = day.hemiI * (0.32 + 0.68 * dayK); wrote.hemiC.copy(hemi.color); wrote.hemiI = hemi.intensity; }
    if (fog) { fog.color.copy(day.fogC).lerp(NIGHT_FOG, 1 - dayK); if (sunEl < 8 && sunEl > -6) fog.color.lerp(DUSK, 0.18 * smooth(-6, 2, sunEl) * smooth(8, 2, sunEl)); wrote.fogC.copy(fog.color); }
    envK = 0.12 + 0.88 * dayK; /* (the sky's reflection lights much of the town: it dims with the light; see envDim below) */
    renderer.toneMappingExposure = day.exp * (1 + 0.3 * (1 - dayK));

    if (!domeObj && --domeLook <= 0) { domeLook = 60; domeObj = scene.getObjectByName('skydome') || null; } const dome = domeObj; /* (looked for about once a second until the scenery part has made it, then kept) */
    if (dome) { dome.material.color.copy(DOME_DAY).lerp(DOME_DUSK, lowK * dayK * 0.35).lerp(DOME_NIGHT, 1 - dayK); }
    starMat.opacity = Math.pow(1 - dayK, 2);
    moonDir.setFromSphericalCoords(1, deg(90 - moonEl), deg(moonAz));
    moonMat.opacity = moonEl > -3 ? (0.25 + 0.75 * (1 - dayK)) * smooth(-3, 3, moonEl) : 0;
    return dayK;
  }

  return {
    late: true, /* (runs after the other parts: the grade sets the fill light every picture, and this scales it) */
    update(dt, t, playing) {
      playingNow = !!playing;
      if (first) { first = false; } else adopt();
      if (running) hour = (hour + dt * 24 / (DAY_MIN * 60)) % 24;
      const dayK = place(); envDim(dt);
      const lampK = 1 + 0.9 * (1 - dayK); world.lights.forEach((l) => { l.intensity *= lampK; }); /* (world.update has set this picture's flicker) */
      stars.position.copy(camera.position); moon.position.copy(camera.position).addScaledVector(moonDir, 850); moon.lookAt(camera.position);
      if (noteT > 0 && (noteT -= dt) <= 0) note.style.opacity = '0';
    },
    get hour() { return hour; }, set hour(h) { hour = ((h % 24) + 24) % 24; },
  };
}
