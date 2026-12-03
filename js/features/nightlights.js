// Copper Creek: the town lights up after dusk (0.4.0). A feature of its own (js/features/nightlights.js). As world.daylight
// falls below about 0.4 (world.daylight comes from the day and night part) three things fade in, and by day they are off:
//   - the street lanterns (town.js's 'lamp' props): a small glowing glass in each and a soft halo round it (the bloom
//     makes them glow). The failing lantern across from the saloon's door gutters with the town's own flicker.
//   - the windows facing the street: a warm lamp-lit pane, with its cross bars, on each of the shops' and hotel's
//     windows (the town's wall boxes give the front of each building; a ray through each pane finds the glass where
//     there is some). One mesh, one draw call; a few panes are dim and one in six is dark, so the street is not a grid.
//   - two warm lights (no shadows) at the two lanterns by the saloon, so the dirt in front of the door reads at night.
// The saloon's own lamps (world.lights) are left alone. Cost: 3 draw calls and 2 lights, nothing made per picture.
// ctx.world.daylight is read each picture; state (read only) says how far on the glow is.
export function setup(ctx) {
  const { THREE, scene, world } = ctx;
  const S = { level: 0, lanterns: 0, windows: 0 };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- the street lanterns: the inner 'prop-lamp' (the lantern itself) of each 'prop-lamp' post ----
  let lamps = [], N = 0, glow = null, glass = null, halo = null, gCol = null, hCol = null, panes = null, built = false;
  const bb = new THREE.Box3(), c = new THREE.Vector3();
  function build() { /* (the town's buildings and lamps load after this part starts: built on the first picture they are there) */
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o.name !== 'prop-lamp' || !o.parent || o.parent.name !== 'prop-lamp') return;
    let mat = null; o.traverse((m) => { if (!mat && m.isMesh && m.material && m.material.emissive && m.material.emissiveIntensity > 0) mat = m.material; });
    bb.setFromObject(o); bb.getCenter(c); lamps.push({ x: c.x, y: c.y, z: c.z, mat });
  });
  S.lanterns = lamps.length;
  N = lamps.length; glow = new THREE.Group(); glow.name = 'night-lanterns'; glow.userData.noHit = true; scene.add(glow);
  if (N) {
    // glass: one mesh of N small stretched spheres (vertex colours carry each one's brightness), halos: N points
    const sph = new THREE.SphereGeometry(0.09, 10, 8).scale(1, 1.5, 1), per = sph.attributes.position.count, pos = new Float32Array(N * per * 3), idx = [];
    gCol = new Float32Array(N * per * 3);
    lamps.forEach((l, i) => {
      for (let v = 0; v < per; v++) { pos[(i * per + v) * 3] = sph.attributes.position.getX(v) + l.x; pos[(i * per + v) * 3 + 1] = sph.attributes.position.getY(v) + l.y; pos[(i * per + v) * 3 + 2] = sph.attributes.position.getZ(v) + l.z; }
      sph.index.array.forEach((k) => idx.push(k + i * per));
    });
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gCol, 3)); gg.setIndex(idx);
    glass = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 1.45, 0.55), toneMapped: false, fog: false })); glass.name = 'night-lantern-glass'; glass.userData.noHit = true; glass.frustumCulled = false; glow.add(glass);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), rg = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 64, 64);
    const hp = new Float32Array(N * 3); hCol = new Float32Array(N * 3); lamps.forEach((l, i) => { hp[i * 3] = l.x; hp[i * 3 + 1] = l.y; hp[i * 3 + 2] = l.z; });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    halo = new THREE.Points(hg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: true, map: new THREE.CanvasTexture(cv), vertexColors: true, color: new THREE.Color(1, 0.62, 0.28), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    halo.name = 'night-lantern-halo'; halo.userData.noHit = true; halo.frustumCulled = false; glow.add(halo);
  }

  // ---- the windows: [building, x, y of the pane's middle]; the panes measured from the buildings (1.1 m wide, 1.45 high) ----
  const WINDOWS = [['store', -20.1, 4.225], ['store', -23.1, 4.225], ['store', -23.1, 1.35], ['sheriff', -4.4, 4.475], ['sheriff', -6.175, 4.475],
    ['bank', 5.025, 4.475], ['bank', 1.775, 4.475], ['bank', 5.025, 1.425], ['barber', 15.425, 4.475], ['barber', 12.175, 4.475], ['barber', 15.425, 1.425],
    ['hotel', -15.3, 4.225], ['hotel', -12.3, 4.225], ['hotel', -12.3, 1.35], ['assay', 11.2, 4.475], ['assay', 12.975, 4.475]];
  const info = (scene.userData.townInfo && scene.userData.townInfo.buildings) || [], ray = new THREE.Raycaster(), PW = 1.1, PH = 1.45;
  const wp = [], wu = [], wc = [], wi = [];
  WINDOWS.forEach(([name, x, y], k) => {
    const b = info.find((q) => q.name === name), root = scene.getObjectByName('bld-' + name); if (!b || !root) return;
    const face = b.face, front = face < 0 ? b.wall[0][2] : b.wall[1][2]; let z = front;
    ray.set(new THREE.Vector3(x, y, front + face * 3), new THREE.Vector3(0, 0, -face)); ray.far = 8;
    const hit = ray.intersectObject(root, true)[0]; if (hit && Math.abs(hit.point.z - front) < 0.5) z = hit.point.z;
    z += face * 0.025;
    const o = wp.length / 12, dark = k % 6 === 4, lvl = dark ? 0 : [1, 0.7, 0.85, 0.55][k % 4];
    for (const [dx, dy, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { wp.push(x + dx * PW / 2 * (face < 0 ? -1 : 1), y + dy * PH / 2, z); wu.push(u, v); wc.push(lvl, lvl, lvl); }
    wi.push(o * 4, o * 4 + 1, o * 4 + 2, o * 4, o * 4 + 2, o * 4 + 3);
  });
  S.windows = wp.length / 12;
  if (S.windows) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), rg = g.createRadialGradient(32, 36, 2, 32, 32, 42);
    rg.addColorStop(0, '#fff2c8'); rg.addColorStop(0.6, '#ffc874'); rg.addColorStop(1, '#c27a2c'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#2a1a0c'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); g.fillRect(30, 0, 4, 64); g.fillRect(0, 30, 64, 4); /* (frame and cross bars) */
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wp), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(wu), 2)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(wc), 3)); geo.setIndex(wi);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    panes = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, vertexColors: true, color: new THREE.Color(1.5, 1.2, 0.8), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    panes.name = 'night-windows'; panes.userData.noHit = true; /* (a shot goes through the glow to the building behind) */ panes.frustumCulled = false; panes.visible = false; scene.add(panes);
  }
  built = true;
  }

  // ---- two warm lights by the saloon's street, no shadows (always in the scene, off by day: adding one later would rebuild every material) ----
  const lights = [[-9.8, 2.0, 11.4], [9.8, 2.0, 11.8]].map(([x, y, z]) => { const pl = new THREE.PointLight(0xffa854, 0, 17, 2); pl.name = 'night-lantern-light'; pl.castShadow = false; pl.position.set(x, y, z); scene.add(pl); return pl; });

  let lookIn = 0;
  function update() {
    if (!built && --lookIn <= 0) { lookIn = 60; if (scene.userData.townInfo && scene.getObjectByName('prop-lamp')) build(); } /* (looked for about once a second, never every picture) */
    const night = 1 - smooth(0.3, 0.5, world.daylight == null ? 1 : world.daylight); S.level = night;
    const on = night > 0.003; if (glow) glow.visible = on; if (panes) { panes.visible = on; panes.material.opacity = night * 0.85; }
    lights.forEach((l) => { l.intensity = night * 22; });
    if (!on || !N) return;
    lamps.forEach((l, i) => { /* (each lantern's brightness: the failing one follows the town's own flicker) */
      const k = night * (l.mat ? Math.min(1, l.mat.emissiveIntensity / 0.9) : 1);
      for (let v = 0; v < gCol.length / N / 3; v++) { const j = (i * (gCol.length / N / 3) + v) * 3; gCol[j] = gCol[j + 1] = gCol[j + 2] = k; }
      hCol[i * 3] = hCol[i * 3 + 1] = hCol[i * 3 + 2] = k * 0.9;
    });
    glass.geometry.attributes.color.needsUpdate = true; halo.geometry.attributes.color.needsUpdate = true;
  }
  return { update, state: S };
}
