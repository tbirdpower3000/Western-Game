// Copper Creek: the small on-screen readouts (feature "hud"). Three things, all quiet, all hidden behind the start card:
//   bottom right: the six chambers of the revolver as dots that empty with each shot and fill on a reload ("Reloading" while it turns);
//   top right (the grit is top left): the time of day ("5:12 pm") and the way he faces (N, NE, E ...; north is the far end of the town street, -z);
//   at the centre: a small X for 0.15 s when a shot lands: white on a person or a prop, red-orange on an alien.
// Nothing flashes or moves the view; the X is the only thing in the middle and it fades by itself.
export async function setup(ctx) {
  const { player } = ctx;
  const mk = (css, parent) => { const d = document.createElement('div'); d.style.cssText = css; (parent || document.body).appendChild(d); return d; };
  const LOOK = 'position:fixed;pointer-events:none;z-index:5;background:rgba(30,18,8,.72);color:#f3dcae;font:600 15px Georgia,serif;border-radius:6px;padding:5px 10px;transition:opacity .2s;opacity:0;';
  const ammo = mk(LOOK + 'right:16px;bottom:16px;display:flex;align-items:center;gap:6px;');
  const word = mk('font:600 13px Georgia,serif;margin-right:4px;display:none;', ammo); word.textContent = 'Reloading';
  const dots = []; for (let i = 0; i < 6; i++) dots.push(mk('width:11px;height:11px;border-radius:50%;box-sizing:border-box;border:2px solid #c9a15a;background:#e9b44c;', ammo));
  const clock = mk(LOOK + 'right:16px;top:16px;') /* (top right: the grit is top left, the story's line top centre) */; clock.textContent = ' ';
  // (the X is drawn larger than the crosshair's + and leaves its middle clear, so the two never read as one mark)
  const mark = mk('position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;z-index:6;opacity:0;transition:opacity .08s;filter:drop-shadow(0 0 2px rgba(0,0,0,.8));');
  mark.innerHTML = '<svg width="34" height="34" viewBox="0 0 34 34"><path d="M5 5L12 12M29 5L22 12M5 29L12 22M29 29L22 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>';
  const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], TAU = Math.PI * 2;
  let markT = 0, lastAmmo = -1, lastReload = null, lastText = '', shown = null, wpn = null, dn = null;
  const feat = (n) => window.__frontier && window.__frontier.feats && window.__frontier.feats.find((f) => f.name === n);
  const alienOf = (obj) => { const al = ctx.world.crash && ctx.world.crash.aliens; if (!al || !obj) return false; for (let o = obj; o; o = o.parent) for (let i = 0; i < al.length; i++) if (al[i].root === o) return true; return false; };
  addEventListener('cc-shot', (e) => {
    const d = e.detail || {}; if (!d.object) return;
    mark.style.color = alienOf(d.object) ? '#ff5a2a' : '#ffffff'; mark.style.opacity = '1'; markT = 0.15;
  });
  const show = (on) => { if (shown === on) return; shown = on; ammo.style.opacity = clock.style.opacity = on ? '1' : '0'; if (!on) { mark.style.opacity = '0'; markT = 0; } };
  return {
    update(dt, t, playing) {
      show(!!playing); if (!playing) return;
      if (!wpn) wpn = feat('weapon'); if (!dn) dn = feat('daynight');
      const S = wpn && wpn.state;
      if (S) {
        if (S.ammo !== lastAmmo) { lastAmmo = S.ammo; for (let i = 0; i < 6; i++) dots[i].style.background = i < S.ammo ? '#e9b44c' : 'transparent'; }
        if (!!S.reloading !== lastReload) { lastReload = !!S.reloading; word.style.display = lastReload ? 'inline' : 'none'; }
      }
      const h = dn ? dn.hour : null;
      const hd = Math.round(((-player.cam.yaw % TAU) + TAU) % TAU / (TAU / 8)) % 8;
      let txt = DIRS[hd];
      if (h != null) { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); txt = (((hh + 11) % 12) + 1) + ':' + (mm < 10 ? '0' : '') + mm + (hh < 12 ? ' am' : ' pm') + '   ' + txt; }
      if (txt !== lastText) { lastText = txt; clock.textContent = txt; }
      if (markT > 0) { markT -= dt; if (markT <= 0) mark.style.opacity = '0'; }
    },
  };
}
