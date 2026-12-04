// Copper Creek: the start. The renderer is set up to put as much on the graphics chip as it can carry: physically
// based light and materials, film-like tone mapping, soft shadows (up to 4096 pixels square), multisampled edges, ground
// contact shading (GTAO), a glow round the flames (bloom), at full-HD or above. Quality: Auto (the default) starts at
// Ultra (a desktop game) and steps down if pictures come too slowly, or up if there is room; Ultra, High, Medium and Low by hand.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld } from './world.js?v=0.6.0';
import { createPlayer } from './player.js?v=0.6.0'; /* (versioned addresses: a new version is fetched fresh) */

const VERSION = '0.6.0';
const QUALITY = {
  ultra: { ratio: 2, fullHD: true, shadow: 4096, ao: true, bloom: true, samples: 4, lampShadow: true },
  high: { ratio: 1.5, fullHD: true, shadow: 2048, ao: true, bloom: true, samples: 4, lampShadow: true },
  medium: { ratio: 1, fullHD: false, shadow: 2048, ao: false, bloom: true, samples: 2, lampShadow: false },
  low: { ratio: 0.75, fullHD: false, shadow: 1024, ao: false, bloom: false, samples: 0, lampShadow: false },
};
const ORDER = ['low', 'medium', 'high', 'ultra'];
const $ = (id) => document.getElementById(id);
const store = { get: (k, d) => { try { const v = localStorage.getItem('copperCreek:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('copperCreek:' + k, JSON.stringify(v)); } catch (e) {} } };

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
// (0.4.1) three.js asks the graphics driver after every new shader whether it built: each question makes the page wait for
// the build to finish, which took about 7 s of loading on a desktop graphics card. Players skip the question, so shaders
// build in the background; ?debug=1 keeps it, for finding a broken shader.
renderer.debug.checkShaderErrors = new URLSearchParams(location.search).get('debug') === '1';
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.08, 6000);
const world = buildWorld(scene, renderer);
const player = createPlayer(scene, world, camera, renderer.domElement);

// ---- features (0.4.0): each in a module of its own, js/features/<name>.js, loaded after the start; each optional ----
// A feature exports setup(ctx) (it may return a promise) giving { update(dt, t), addPasses(composer, Q, W, H) }; either
// may be left out. One that is missing or fails is skipped and named in __frontier.featureErrors: it never stops the game.
//   ctx: THREE, scene, camera, renderer, world, player, store, quality() (the current quality settings), VERSION
const ALL_FEATURES = ['town', 'signs', 'saloon', 'saloon-front', 'scenery', 'crash', 'npcs', 'weapon', 'sound', 'cinema', 'grade', 'health', 'story', 'office', 'law', 'dressing', 'hud', 'tumbleweed', 'dust', 'tracks', 'nightlights', 'crickets', 'daynight'], feats = [], featureErrors = {};
// (?only=town,signs loads just those parts, ?only=none none of them: a check of one part need not wait for the rest)
const onlyArg = new URLSearchParams(location.search).get('only');
const FEATURES = onlyArg == null ? ALL_FEATURES : ALL_FEATURES.filter((n) => onlyArg.split(',').includes(n));
const ctx = { THREE, scene, camera, renderer, world, player, get store() { return store; }, quality: () => Q, get VERSION() { return VERSION; } };
// (0.4.1) shaders built side by side: each new one took the graphics driver about 0.15 s, and drawing asked for them one
// at a time (144 of them, about 21 s of the load). renderer.compile starts every shader the scene needs at once, without
// waiting; the next picture then waits only for the slowest. Done at the start and each time a part has added its things.
// (Built for where the scene is really drawn: with the effects on, into the effects' own picture, whose shaders differ
// from drawing straight to the screen; building the wrong ones doubled the work.)
const prebuild = () => { const rt = renderer.getRenderTarget(); try { if (composer) renderer.setRenderTarget(composer.readBuffer); renderer.compile(scene, camera); } catch (e) { /* drawing builds them as before */ } finally { renderer.setRenderTarget(rt); } };
const loadPart = (n) => import('./features/' + n + '.js?v=' + VERSION).then((m) => m.setup(ctx)).then((f) => { if (f) { f.name = n; feats.push(f); if (f.addPasses && Q) setQuality(qName); } prebuild(); }).catch((e) => { featureErrors[n] = String((e && e.message) || e).slice(0, 160); });
// (0.4.1) loading in two stages. The start area first (the saloon, the street, the townsfolk, the cowboy's things); the
// crash site, about 100 m out in the desert, second: 1.5 s after the start area is ready, or at once if the player heads
// out of town first. Its two lights are made now, switched off, and handed to it (world.spare), because in three.js a new
// light makes every lit material build its shader again, which would freeze the game partway through play.
const LATER = ['crash'], firstParts = FEATURES.filter((n) => !LATER.includes(n)), laterParts = FEATURES.filter((n) => LATER.includes(n));
world.spare = { crashLights: laterParts.length ? [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.position.set(75, 2, -75); scene.add(l); return l; }) : null };
const startReady = Promise.all(firstParts.map(loadPart));
let laterLoad = null; const loadLater = () => laterLoad || (laterLoad = Promise.all(laterParts.map(loadPart)));
startReady.then(() => setTimeout(loadLater, 1500));
const outOfTown = (p) => Math.abs(p.x) > 45 || p.z > 50 || p.z < -25; /* (the street runs x -28..36, z 8..25) */
const featuresReady = startReady.then(loadLater);

let composer = null, gtao = null, bloom = null, Q = null, qName = '';
function setQuality(name) {
  qName = name; Q = QUALITY[name]; const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1;
  let ratio = Math.min(dpr, Q.ratio); if (Q.fullHD) ratio = Math.max(ratio, Math.min(2.5, 1920 / Math.max(w, h * 16 / 9))); /* (never under 1920 across at High and Ultra) */
  renderer.setPixelRatio(ratio); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  world.setShadows(Q.shadow); world.lights.forEach((l, i) => { l.castShadow = i === 0 && Q.lampShadow; });
  if (composer) composer.dispose();
  if (!Q.bloom && !Q.ao) { composer = null; return; }
  const W = Math.round(w * ratio), H = Math.round(h * ratio);
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q.samples }));
  composer.addPass(new RenderPass(scene, camera));
  gtao = null; if (Q.ao) { gtao = new GTAOPass(scene, camera, W, H); gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1, scale: 1 }); gtao.blendIntensity = 0.85; composer.addPass(gtao); }
  bloom = null; if (Q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.38, 0.5, 0.92); composer.addPass(bloom); }
  feats.forEach((f) => { if (f.addPasses) try { f.addPasses(composer, Q, W, H); } catch (e) { featureErrors[f.name] = String(e.message || e); } });
  composer.addPass(new OutputPass());
  $('quality').value = auto ? 'auto' : name;
}
let auto = store.get('quality', 'auto') === 'auto';
setQuality(auto ? 'ultra' : store.get('quality', 'high')); /* (a desktop game: Auto starts at Ultra and steps down if it must) */
$('quality').addEventListener('change', (e) => { auto = e.target.value === 'auto'; store.set('quality', e.target.value); setQuality(auto ? 'ultra' : e.target.value); });
addEventListener('resize', () => setQuality(qName));

// ---- the start card ----
const S = { on: false, frames: 0, ms: 16, slow: 0, fast: 0, t: 0 };
$('ver').textContent = 'v' + VERSION;
$('play').addEventListener('click', () => { S.on = true; $('card').hidden = true; $('hint').hidden = false; setTimeout(() => { $('hint').hidden = true; }, 9000);
  /* full screen with Play (the browser's bars hidden), where the browser allows it; a phone without it plays as before */
  const de = document.documentElement, fs = de.requestFullscreen || de.webkitRequestFullscreen;
  if (fs && !(document.fullscreenElement || document.webkitFullscreenElement)) { try { const r = fs.call(de, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
  if (renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && S.on) { S.on = false; $('card').hidden = false; } });
/* Esc in full screen is taken by the browser to leave it and never reaches the page: leaving full screen brings the card back */
const fsOff = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && S.on) { S.on = false; $('card').hidden = false; } };
document.addEventListener('fullscreenchange', fsOff); document.addEventListener('webkitfullscreenchange', fsOff);

// ---- every picture ----
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.5, clock.getDelta()); S.t += dt; S.frames++;
  if (S.on) player.update(dt); else { player.cam.yaw += dt * 0.05; player.update(0.0001); } /* (behind the card, the camera drifts slowly round the hall) */
  world.update(dt, S.t, player);
  if (!laterLoad && outOfTown(player.position)) loadLater();
  for (const late of [false, true]) for (const f of feats) if (f.update && !!f.late === late) try { f.update(dt, S.t, S.on); } catch (e) { featureErrors[f.name] = String(e.message || e); } /* (late parts, like day and night, run after the rest: they scale what the others set) */
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  // Auto: step down after two seconds of pictures slower than 26 ms; up after six seconds faster than 13 ms
  S.ms += (dt * 1000 - S.ms) * 0.05;
  if (auto && S.frames > 120) { if (S.ms > 26) { if (++S.slow > 120 && ORDER.indexOf(qName) > 0) { setQuality(ORDER[ORDER.indexOf(qName) - 1]); S.slow = 0; } } else S.slow = 0; if (S.ms < 13) { if (++S.fast > 360 && ORDER.indexOf(qName) < 3) { setQuality(ORDER[ORDER.indexOf(qName) + 1]); S.fast = 0; } } else S.fast = 0; }
  requestAnimationFrame(frame);
}
prebuild(); /* (the world and the cowboy's shaders, started together before the first picture) */
requestAnimationFrame(frame);
window.__frontier = { feats, featureErrors, featuresReady, startReady, THREE, VERSION, S, player, world, scene, camera, renderer, setQuality, get quality() { return qName; }, get auto() { return auto; }, set auto(v) { auto = v; }, get composer() { return composer; } }; /* (for the checks) */
