// Copper Creek: dust at his feet (js/features/dust.js). While he runs on the dirt a small tan puff leaves a foot about every
// 0.3 s; when he lands from a jump a ring of dust spreads out from his feet. Soft, short (0.5 to 0.9 s), drifting up and
// fading. Not on wooden floors (anything above y = -0.4). One Points object with 48 puffs in a pool (the oldest reused),
// one draw call; the dirt's tan, dimmed at night with world.daylight. Nothing is made per picture.
export function setup(ctx) {
  const { THREE, scene, camera, renderer, world, player } = ctx, P = player.state, J = player.jump, N = 48, DIRT = -0.5;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uScale: { value: 600 }, uLight: { value: 1 }, uCol: { value: new THREE.Color(0x8f7a5c) } }, /* (0.6.0: the dirt's own tan, darker: drawn unlit and outside the tone mapping, the cream it was read as a glowing disc on the street) */
    vertexShader: 'attribute float aSize; attribute float aAlpha; uniform float uScale; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 160.0); vA = aAlpha; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uLight; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = vA * 0.7 * smoothstep(1.0, 0.15, d); if (a < 0.004) discard; gl_FragColor = vec4(uCol * uLight, a); }' });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.userData.noHit = true; pts.name = 'dust'; scene.add(pts);
  const pool = []; for (let i = 0; i < N; i++) pool.push({ age: 9, life: 1, vx: 0, vy: 0, vz: 0, s0: 0.3, s1: 0.6, a0: 0.3 });
  let next = 0, foot = 0, step = 0, lands = J ? J.lands : 0, side = 1; const state = { puffs: 0, rings: 0 }, sz = new THREE.Vector2();
  function emit(x, y, z, vx, vy, vz, life, s0, s1, a0) { const i = next; next = (next + 1) % N; const q = pool[i]; q.age = 0; q.life = life; q.vx = vx; q.vy = vy; q.vz = vz; q.s0 = s0; q.s1 = s1; q.a0 = a0; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; state.puffs++; }
  const onDirt = () => P.ground !== false && !P.air && P.stepY < 0.5 && player.position.y < -0.4 && player.position.y > -0.7;
  return {
    state,
    update(dt, t, playing) {
      dt = Math.min(dt, 0.1);
      if (J && J.lands !== lands) { lands = J.lands; if (onDirt()) { state.rings++; const p = player.position; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + Math.random() * 0.4, sp = 1.3 + Math.random() * 0.5; emit(p.x + Math.cos(a) * 0.25, DIRT + 0.08, p.z + Math.sin(a) * 0.25, Math.cos(a) * sp, 0.25 + Math.random() * 0.2, Math.sin(a) * sp, 0.7 + Math.random() * 0.2, 0.7, 2.0, 0.9); } } }
      foot -= dt; if (playing !== false && P.speed > 3.2 && onDirt() && foot <= 0) { foot = 0.3; side = -side; const p = player.position, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); emit(p.x - fx * 0.12 + fz * 0.1 * side, DIRT + 0.05, p.z - fz * 0.12 - fx * 0.1 * side, -fx * 0.5 + (Math.random() - 0.5) * 0.3, 0.45 + Math.random() * 0.2, -fz * 0.5 + (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.3, 0.5, 1.3, 0.8); }
      for (let i = 0; i < N; i++) { const q = pool[i]; if (q.age >= q.life) { size[i] = 0; alpha[i] = 0; continue; } q.age += dt; const f = Math.min(1, q.age / q.life), drag = Math.exp(-dt * 2.5);
        q.vx *= drag; q.vz *= drag; q.vy *= Math.exp(-dt * 1.5); pos[i * 3] += q.vx * dt; pos[i * 3 + 1] += q.vy * dt; pos[i * 3 + 2] += q.vz * dt; size[i] = q.s0 + (q.s1 - q.s0) * Math.sqrt(f); alpha[i] = q.a0 * (1 - f) * Math.min(1, q.age * 12); }
      geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
      renderer.getDrawingBufferSize(sz); mat.uniforms.uScale.value = sz.y / (2 * Math.tan(camera.fov * Math.PI / 360)); mat.uniforms.uLight.value = 0.3 + 0.7 * (world.daylight == null ? 1 : world.daylight);
    },
  };
}
