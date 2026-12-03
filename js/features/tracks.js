// Copper Creek: footprints in the dirt (js/features/tracks.js). Walking or running on the dirt he leaves a small boot print
// every stride (0.75 m), left and right in turn, turned to the way he faces, a darker tan than the ground. Sixty prints in a
// pool, the oldest reused; each fades out over about 20 s. None on wooden floors (anything above y = -0.4) or in the air.
// One InstancedMesh (one draw call, 120 triangles); the print is drawn on a small canvas here. Nothing is made per picture.
export function setup(ctx) {
  const { THREE, scene, world, player } = ctx, P = player.state, N = 60, LIFE = 20, STRIDE = 0.75, Y = -0.495;
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(16, 40, 10, 20, 0, 0, 6.283); g.fill(); /* (sole: toe at the bottom of the canvas) */
  g.clearRect(0, 9, 32, 5); g.beginPath(); g.ellipse(16, 9, 8, 6, 0, 0, 6.283); g.fill(); /* (a gap, then the heel) */
  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.PlaneGeometry(0.2, 0.44); geo.rotateX(-Math.PI / 2); const aA = new Float32Array(N); geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { map: { value: tex }, uCol: { value: new THREE.Color(0x45341f) }, uLight: { value: 1 } },
    vertexShader: 'attribute float aA; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aA; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 uCol; uniform float uLight; varying vec2 vUv; varying float vA; void main(){ float a = texture2D(map, vUv).a * vA * 0.8; if (a < 0.01) discard; gl_FragColor = vec4(uCol * uLight, a); }' });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.userData.noHit = true; mesh.name = 'footprints'; mesh.count = N; scene.add(mesh);
  const age = new Float32Array(N).fill(LIFE), dm = new THREE.Object3D(); dm.scale.setScalar(0); dm.updateMatrix(); for (let i = 0; i < N; i++) mesh.setMatrixAt(i, dm.matrix);
  let next = 0, dist = 0, side = 1, lx = NaN, lz = NaN; const state = { prints: 0 };
  return {
    state,
    update(dt) {
      dt = Math.min(dt, 0.1); const p = player.position, dirt = P.ground !== false && !P.air && p.y < -0.4 && p.y > -0.7;
      if (isNaN(lx)) { lx = p.x; lz = p.z; }
      if (dirt && P.speed > 0.5) { dist += Math.hypot(p.x - lx, p.z - lz); if (dist >= STRIDE) { dist = 0; side = -side; const i = next, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); next = (next + 1) % N;
        dm.position.set(p.x + fz * 0.09 * side, Y, p.z - fx * 0.09 * side); dm.rotation.set(0, P.yaw, 0); dm.scale.setScalar(1); dm.updateMatrix(); mesh.setMatrixAt(i, dm.matrix); mesh.instanceMatrix.needsUpdate = true; age[i] = 0; state.prints++; } } else if (!dirt) dist = 0;
      lx = p.x; lz = p.z;
      for (let i = 0; i < N; i++) { if (age[i] < LIFE) age[i] += dt; const f = age[i] / LIFE; aA[i] = f >= 1 ? 0 : (1 - f) * Math.min(1, age[i] * 8); }
      geo.attributes.aA.needsUpdate = true; mat.uniforms.uLight.value = 0.3 + 0.7 * (world.daylight == null ? 1 : world.daylight);
    },
  };
}
