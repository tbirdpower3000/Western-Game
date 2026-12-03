// Copper Creek: tumbleweeds (js/features/tumbleweed.js). Four balls of dry twigs roll down the street and out across the
// desert edge on the wind, mostly east (+x), faster in a gust: they bounce a little, spin as they roll, turn back off any
// wall or crate (world.solid) and, if one is held for a few seconds, start again. Past the east end of town one reappears
// at the far west end. Made in code: about thirty thin curved twigs in one geometry, drawn four times by one InstancedMesh
// (one draw call, about 3,500 triangles). Nothing is made per picture.
export function setup(ctx) {
  const { THREE, scene, world } = ctx, N = 4, GROUND = -0.5, X_WEST = -62, X_EAST = 90, TWIGS = 30, SEG = 6;
  // ---- one ball: great-circle arcs of random planes, a little wobbly in radius, each a 3-sided thin tube ----
  const pos = [], idx = [], col = [], tw = new THREE.Vector3(), ax = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < TWIGS; t++) {
    ax.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(ax).normalize(); v.crossVectors(ax, u);
    const a0 = rnd() * 6.28, span = 1.6 + rnd() * 2.6, wob = rnd() * 6, r0 = 0.42 + rnd() * 0.12, shade = 0.65 + rnd() * 0.35, base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const a = a0 + span * i / SEG, r = r0 + 0.07 * Math.sin(a * 2 + wob), c = Math.cos(a), s = Math.sin(a);
      q.copy(u).multiplyScalar(c * r).addScaledVector(v, s * r); /* (the point on the arc) */
      tw.copy(u).multiplyScalar(-s).addScaledVector(v, c); /* (along the arc) */
      for (let k = 0; k < 3; k++) { const b = k * 2.094, ch = Math.cos(b) * 0.013, sh = Math.sin(b) * 0.013; pos.push(q.x + (q.x / r) * ch + ax.x * sh, q.y + (q.y / r) * ch + ax.y * sh, q.z + (q.z / r) * ch + ax.z * sh); col.push(0.6 * shade, 0.44 * shade, 0.22 * shade); }
      if (i > 0) { const p = base + (i - 1) * 3, n = base + i * 3; for (let k = 0; k < 3; k++) { const k2 = (k + 1) % 3; idx.push(p + k, n + k, n + k2, p + k, n + k2, p + k2); } }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.7);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), light = new THREE.Color();
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.castShadow = false; mesh.userData.noHit = true; mesh.name = 'tumbleweeds'; scene.add(mesh);
  // ---- the weeds: place, size (0.7 to 1.0), velocity, bounce phase, roll angle and a fixed tilt ----
  const W = []; for (let i = 0; i < N; i++) W.push({ x: 0, z: 0, y: 0, vx: 0, vz: 0, s: 1, ph: 0, roll: 0, tx: 0, ty: 0, stuck: 0, hz: 0 });
  function start(w, west) { w.s = 0.7 + Math.random() * 0.3; w.x = west ? X_WEST + Math.random() * 14 : -50 + Math.random() * 110; w.z = 10 + Math.random() * 14; w.vx = 2 + Math.random(); w.vz = 0; w.ph = Math.random() * 6; w.roll = Math.random() * 6; w.tx = (Math.random() - 0.5) * 0.8; w.ty = Math.random() * 6; w.stuck = 0; w.hz = Math.random() * 6; w.y = GROUND + 0.5 * w.s; }
  W.forEach((w, i) => start(w, false) || (w.x = -45 + i * 30));
  const dm = new THREE.Object3D(), E = new THREE.Euler(), state = { hits: 0, resets: 0 };
  function draw() { for (let i = 0; i < N; i++) { const w = W[i]; E.set(w.tx, w.ty, w.roll, 'YXZ'); dm.rotation.copy(E); dm.position.set(w.x, w.y, w.z); dm.scale.setScalar(w.s); dm.updateMatrix(); mesh.setMatrixAt(i, dm.matrix); } mesh.instanceMatrix.needsUpdate = true; }
  draw();
  let gust = 0, T = 0;
  return {
    state,
    update(dt, t) {
      dt = Math.min(dt, 0.1); T += dt; gust = 0.5 + 0.5 * Math.sin(T * 0.37) * Math.sin(T * 0.11 + 1); /* (swells and drops, 0..1) */
      const dl = world.daylight == null ? 1 : world.daylight, k = 0.3 + 0.7 * dl; mat.color.setRGB(k, k * 0.98, k * 0.95);
      for (let i = 0; i < N; i++) {
        const w = W[i], R = 0.5 * w.s, want = 1.8 + gust * 4.5 + Math.sin(T * 0.7 + w.hz) * 0.5;
        w.vx += (want - w.vx) * Math.min(1, dt * 0.8); w.vz += (Math.sin(T * 0.23 + w.hz * 2) * 0.9 * gust - w.vz) * Math.min(1, dt * 0.6);
        let nx = w.x + w.vx * dt, nz = w.z + w.vz * dt; w.ph += dt * (3 + w.vx * 0.8); const hop = Math.abs(Math.sin(w.ph)) * (0.1 + 0.08 * gust) * w.s, ny = GROUND + R + hop;
        let hit = false;
        for (const b of world.solid) {
          if (b.max.y < GROUND + 0.3 || b.min.y > ny + R || b.max.y - b.min.y > 60) continue; /* (only what stands in the way) */
          if (nx > b.min.x - R && nx < b.max.x + R && nz > b.min.z - R && nz < b.max.z + R) {
            const ox = Math.min(nx - (b.min.x - R), b.max.x + R - nx), oz = Math.min(nz - (b.min.z - R), b.max.z + R - nz);
            if (ox < oz) { nx = nx < (b.min.x + b.max.x) / 2 ? b.min.x - R : b.max.x + R; w.vx = -w.vx * 0.5; } else { nz = nz < (b.min.z + b.max.z) / 2 ? b.min.z - R : b.max.z + R; w.vz = -w.vz * 0.6; }
            hit = true; w.ph = 0; /* (a hop off the wall) */
          }
        }
        if (hit) { state.hits++; w.stuck += dt; if (w.stuck > 2) { start(w, true); state.resets++; continue; } else if (w.stuck > 0.6) { w.vx = Math.abs(w.vx) + 1; w.vz += (16 - w.z) * 0.3; } } else w.stuck = Math.max(0, w.stuck - dt * 0.3);
        w.x = nx; w.z = nz; w.y = ny; w.roll -= (w.vx * dt) / R; w.ty += w.vz * dt / R * 0.3;
        if (w.x > X_EAST || w.z < -90 || w.z > 80 || w.x < X_WEST - 30) { start(w, true); state.resets++; }
      }
      draw();
    },
  };
}
