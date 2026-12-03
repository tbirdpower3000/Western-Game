// Copper Creek: night sounds (0.4.0). A feature of its own (js/features/crickets.js). After dusk the street fills with
// crickets: three of them, each its own pitch, rhythm and place left or right, chirping in short trains. Now and then
// (about three times a game hour at most) a coyote calls far off, or an owl hoots, quietly. All of it fades in as the
// light fails (world.daylight under about 0.3) and out again by dawn, and is quieter indoors (inside the saloon).
// Every sound is made in code with the Web Audio API; there are no sound files. It starts with the first click or key
// press (the Play click), wakes the sound if the browser put it to sleep, and follows the master volume and mute that
// sound.js keeps in the store ('volume', 'mute'; M mutes). It reads the state from the returned part: state.level is
// how loud the night is now (0 by day), state.chirps how many chirps have been made.
export function setup(ctx) {
  const { world, player, store } = ctx;
  const S = { started: false, ctxState: 'none', level: 0, gain: 0, chirps: 0, calls: 0, indoors: false };
  let A = null, out = null, nextCall = 0;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // three crickets: pitch (Hz), chirps in a train, gap inside a train, rest between trains (seconds), pan, loudness
  const CR = [
    { f: 4300, n: 3, gap: 0.075, rest: 1.1, pan: -0.7, g: 0.5, next: 0 },
    { f: 5100, n: 4, gap: 0.062, rest: 1.6, pan: 0.6, g: 0.4, next: 0 },
    { f: 3700, n: 2, gap: 0.1, rest: 2.3, pan: 0.1, g: 0.35, next: 0 },
  ];
  const AHEAD = 0.25; /* (sounds are put on the clock this far ahead) */

  function start() {
    if (A) { if (A.state === 'suspended') A.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    A = new AC(); S.started = true;
    out = A.createGain(); out.gain.value = 0; out.connect(A.destination);
    CR.forEach((c) => { c.next = A.currentTime + 0.5 + Math.random() * c.rest; });
    nextCall = A.currentTime + 20;
  }
  addEventListener('click', start); addEventListener('keydown', start);

  const panner = (p) => { if (A.createStereoPanner) { const n = A.createStereoPanner(); n.pan.value = p; n.connect(out); return n; } return out; };
  // one chirp: a short high tone, a band-passed square-ish buzz with a soft edge
  function chirp(t, f, g, dest) {
    const o = A.createOscillator(), b = A.createBiquadFilter(), e = A.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.02, t + 0.03);
    b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 14;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
    o.connect(b); b.connect(e); e.connect(dest); o.start(t); o.stop(t + 0.05); S.chirps++;
  }
  // a coyote: a rising wail, a few short yips falling away (pitch glides), far off and low in the mix
  function coyote(t, dest) {
    const f0 = 520 + Math.random() * 120, notes = [[0, 0.9, f0, f0 * 1.9, 0.9], [1.05, 0.25, f0 * 1.7, f0 * 1.3, 0.5], [1.4, 0.22, f0 * 1.8, f0 * 1.2, 0.5], [1.75, 0.3, f0 * 1.6, f0 * 1.0, 0.45]];
    for (const [at, len, a, b, g] of notes) {
      const o = A.createOscillator(), lp = A.createBiquadFilter(), e = A.createGain(), v = A.createOscillator(), vg = A.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t + at); o.frequency.linearRampToValueAtTime(b, t + at + len);
      v.frequency.value = 6; vg.gain.value = 14; v.connect(vg); vg.connect(o.frequency); /* (a little waver) */
      lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 2;
      e.gain.setValueAtTime(0, t + at); e.gain.linearRampToValueAtTime(g * 0.5, t + at + len * 0.25); e.gain.linearRampToValueAtTime(0, t + at + len);
      o.connect(lp); lp.connect(e); e.connect(dest); o.start(t + at); v.start(t + at); o.stop(t + at + len + 0.05); v.stop(t + at + len + 0.05);
    }
  }
  // an owl: two or three soft low hoots
  function owl(t, dest) {
    const f = 330 + Math.random() * 50, hoots = [[0, 0.32], [0.5, 0.32], [1.0, 0.55]].slice(0, Math.random() < 0.5 ? 2 : 3);
    for (const [at, len] of hoots) {
      const o = A.createOscillator(), e = A.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.05, t + at); o.frequency.linearRampToValueAtTime(f * 0.92, t + at + len);
      e.gain.setValueAtTime(0, t + at); e.gain.linearRampToValueAtTime(0.5, t + at + 0.08); e.gain.linearRampToValueAtTime(0, t + at + len);
      o.connect(e); e.connect(dest); o.start(t + at); o.stop(t + at + len + 0.05);
    }
  }
  let farB = null; /* (one far-off bus, made at the first call and kept) */
  const farBus = () => { const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; const g = A.createGain(); g.gain.value = 0.12; lp.connect(g); g.connect(panner((Math.random() - 0.5) * 1.4)); return lp; };

  function update(dt, t, playing) {
    const dl = world.daylight == null ? 1 : world.daylight, night = 1 - smooth(0.15, 0.3, dl);
    const p = player && player.position, indoors = !!p && Math.abs(p.x) < 8 && Math.abs(p.z) < 7;
    S.indoors = indoors;
    const muted = !!store.get('mute', false), vol = clamp(+store.get('volume', 0.8), 0, 1);
    S.level = night * (indoors ? 0.25 : 1); /* (the night's loudness: 0 by day) */
    if (!A) return;
    S.ctxState = A.state; if (A.state === 'suspended' && playing) A.resume();
    S.gain = playing && !muted ? S.level * vol * 0.5 : 0;
    out.gain.setTargetAtTime(S.gain, A.currentTime, 0.6);
    if (night < 0.02 || A.state !== 'running') return;
    const now = A.currentTime;
    for (const c of CR) if (c.next < now + AHEAD) { /* the next train of chirps, put on the clock a little ahead */
      const pan = c.node || (c.node = panner(c.pan)); let at = Math.max(c.next, now); /* (each cricket keeps one panner: none made per train) */
      for (let i = 0; i < c.n; i++) { chirp(at, c.f * (1 + (Math.random() - 0.5) * 0.01), c.g * (0.8 + Math.random() * 0.2), pan); at += c.gap; }
      c.next = at + c.rest * (0.7 + Math.random() * 0.6);
    }
    if (nextCall < now) { /* one call about every 20 game minutes at most: a game hour is about a minute of real time */
      if (night > 0.6 && S.gain > 0) { const bus = farB || (farB = farBus()); if (Math.random() < 0.5) coyote(now + 0.1, bus); else owl(now + 0.1, bus); S.calls++; }
      nextCall = now + 25 + Math.random() * 35;
    }
  }
  return { update, state: S };
}
