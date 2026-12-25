/* How the computer plays: with the ball, away from it, on defense, and when it uses a power. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp } = BP.U, K = BP.K, { dirOf, valueAt } = BP;
const AI = BP.AI = {};

function go(p, x, z, run = 1, stop = .3) {
  const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz);
  if (d < stop) { p.run = 0; p.wx = p.wz = 0; return d; }
  p.wx = dx / d; p.wz = dz / d; p.run = Math.min(run, clamp(d / 1.1 + .12, 0, 1.13));
  return d;
}
AI.think = function (G, p, dt, assist) {
  const b = G.B, k = p.st.k;
  p.wx = p.wz = p.run = 0;
  if (p.ai.up && !assist) hands(G, p);
  if (k !== 'free' && k !== 'catch' && k !== 'pass') return;
  if (G.ph === 'dead') return dead(G, p);
  if (p.oop) { const o = p.oop, hx = G.hoop(p.t); go(p, hx + Math.cos(o.a) * o.r0 * .92, Math.sin(o.a) * o.r0 * .92, 1.08, .12); return; }
  if (!assist) usePower(G, p, dt); if (!assist && p.on && BP.useIt && BP.useIt(G, p, dt)) return;
  if (b.k === 'loose') return loose(G, p, assist);
  if (b.k === 'shot') return crash(G, p, assist);
  if (G.poss === p.t) { if (G.holds(p)) { if (!assist) handle(G, p, dt); } else offBall(G, p, dt); }
  else defend(G, p, dt, assist);
};
function hands(G, p) {
  const u = p.ai.up; if (G.t < u.at) return;
  p.ai.up = null; const s = u.p.st;
  if ((s.k === 'shoot' && G.t - u.at < .3 || s.k === 'fin' && !s.done) && hyp(u.p.x - p.x, u.p.z - p.z) < 3.4 + p.M.blkR) G.jump(p);
}
/* between plays: one man takes it out, one gets open for him, and everybody else runs */
function dead(G, p) {
  const t = G.inb, io = G.why === 'score' ? G.io : null;
  if (io && p === io.n) return void go(p, io.got ? io.x : G.B.x, io.got ? io.z : G.B.z, 1.12, .08);
  if (io && p === io.near) { const w = io.at ? G.pt - io.at : 0, z = w > .8 ? Math.sin((w - .8) * 1.25) * 4.6 * Math.sign(io.z) : io.z * 1.7; return void go(p, G.hoop(1 - t) + dirOf(t) * (2.2 + Math.min(2.6, w * .8)), w > .8 ? io.z * 1.7 + (z - io.z * 1.7) * Math.min(1, (w - .8) * .8) : z, w > .8 ? .8 : 1, .3); }          // comes to get it, and keeps moving till he does
  if (p.t === t) { const L = io ? G.S[t].filter(q => q !== io.n && q !== io.near).indexOf(p) : 0, s = io && io.me ? G.spot(t, [6.6, 13.2, 9.5][L] || 9, ([-1, 1, -.6][L] || 1) * Math.sign(io.z) * -5.2) : G.spot(t, 9 + p.i, (p.ai.spot || [0, 0])[1] * .8); go(p, s.x, s.z, io ? 1 : .62, .6); }
  else if (io && G.hug && G.t < G.hug.t && (p === G.hug.a || p === G.hug.b)) { const q = p === G.hug.a ? G.hug.b : G.hug.a; go(p, lerp(q.x, q.x - dirOf(p.t) * .4, .5), q.z, 1.05, 1.05); }
  else { const m = G.P[p.man], hx = G.hoop(1 - p.t); go(p, lerp(hx, 0, .55), clamp(m.z * .5, -4, 4), io ? .95 : .7, .5); }
}
/* where a loose ball comes down */
function drop(b) {
  const y = 1.7, disc = b.vy * b.vy + 2 * K.G * Math.max(0, b.y - y), t = b.y > y ? (b.vy + Math.sqrt(disc)) / K.G : 0;
  return { x: clamp(b.x + b.vx * t, -K.L, K.L), z: clamp(b.z + b.vz * t, -K.W, K.W), t };
}
/* leave the ground so he meets it at the top of his jump */
function climb(G, p, b) {
  if (p.y > 0 || p.st.k !== 'free' || b.y < p.ht * 1.33 + .12) return false;
  const jh = (.4 + .52 * G.q(p, 'ver')) * p.M.jump, h = p.ht * 1.33 + jh * .8, up = Math.sqrt(2 * jh / K.G), disc = b.vy * b.vy + 2 * K.G * (b.y - h); if (disc < 0) return false;
  const t = (b.vy + Math.sqrt(disc)) / K.G; if (Math.abs(t - up) > .035) return false;
  return hyp(b.x + b.vx * t - p.x - p.vx * t * .5, b.z + b.vz * t - p.z - p.vz * t * .5) < .72 && G.r.chance(.16 + .3 * G.q(p, 'ver'));
}
/* a miss near him: go up and put it straight back in */
function second(G, p) {
  const b = G.B, t = b.k === 'shot' ? b.by.t : b.reb && b.last ? b.last.t : -1; if (t !== p.t || b.k === 'shot' && !b.hit) return false;
  const A = p.ai, mate = p.t === G.user;
  if (A.sid !== b.sid) { A.sid = b.sid; A.put = G.r.chance((.12 + .42 * G.q(p, 'oop') + .22 * G.q(p, 'dnk')) * (mate ? .4 : G.cpu(p) ? [.3, .6, .9, 1.1][G.lv.def] : .85)) ? G.t + (mate ? .26 : .06) + G.r.r(0, .16) : 1e9; }   // teammates leave you the first crack at it
  if (G.t < A.put || G.S[p.t].some(q => q !== p && q.st.kind === 'put' && !q.st.done)) return false; const L = G.putPlan(p); if (!L) return false; G.putback(p, L); return true;
}
function loose(G, p, assist) {
  const b = G.B; if (!assist && second(G, p)) return;
  if (climb(G, p, b)) return void G.jump(p);
  const L = drop(b), d = hyp(p.x - L.x, p.z - L.z), rank = G.S[p.t].filter(q => q !== p && !G.down(q) && hyp(q.x - L.x, q.z - L.z) < d).length;
  if (rank < 2) return void go(p, L.x, L.z, 1.08, .15);
  const s = G.spot(p.t, 7 + p.i * .8, (p.i % 2 ? 1 : -1) * 3); go(p, s.x, s.z, .7, .5);
}
/* a shot is up: box out, crash the glass, or go get it before it drops. There's no goaltending out here */
function crash(G, p, assist) {
  const b = G.B, hx = G.hoop(b.by.t), off = b.by.t === p.t, m = G.P[p.man], big = p.n.str + p.n.ver, A = p.ai;
  if (b.by === p && b.t < .5) return;
  if (b.hit) { if (!assist && second(G, p)) return; if (climb(G, p, b)) return void G.jump(p); }
  if (!off && !assist && p.st.k === 'free') {
    if (A.gsid !== b.sid) { A.gsid = b.sid; const jh = (.4 + .52 * G.q(p, 'ver')) * p.M.jump; A.gt = p.ht * 1.33 + jh > 3.22 && G.r.chance((G.cpu(p) ? [.03, .09, .17, .26][G.lv.def] : .13) * (.3 + G.q(p, 'blk'))) ? b.T - Math.sqrt(2 * jh / K.G) * .92 + G.r.n(.035) : 1e9; }
    if (b.t > A.gt && hyp(p.x - hx, p.z) < 1.15) { A.gt = 1e9; return void G.jump(p); }
  }
  if (off && big < .9 && G.mode === 5) { const s = G.spot(p.t, 8, p.z * dirOf(p.t) * .6); go(p, s.x, s.z, .7, .5); return; }
  const a = off ? Math.atan2(p.z, p.x - hx) : Math.atan2(m.z, m.x - hx), r = off ? 1.5 : A.gt < 9 ? .6 : Math.min(1.7, Math.max(.7, hyp(m.x - hx, m.z) - .9));
  go(p, hx + Math.cos(a) * r, Math.sin(a) * r, 1, .2);
}

/* ---------- with the ball ---------- */
/* how open the road to the rim is, 0 to 1 */
function lane(G, p) {
  const hx = G.hoop(p.t), dx = hx - p.x, dz = -p.z, l = dx * dx + dz * dz; let v = 1;
  for (const q of G.S[1 - p.t]) {
    if (G.down(q)) continue;
    const u = ((q.x - p.x) * dx + (q.z - p.z) * dz) / l; if (u < .06 || u > 1.02) continue;
    const g = hyp(p.x + dx * u - q.x, dz * u + p.z - q.z); if (g < 1.5) v *= clamp(.15 + g / 1.6);
  }
  return v;
}
const erf = x => { const t = 1 / (1 + .3275911 * x), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return y; };
/* chance a jumper goes in, for somebody pressing the button like the computer does */
function odds(G, p, c, x = p.x, z = p.z) {
  const d = hyp(x - G.hoop(p.t), z), S = G.skill(p, d), M = p.M, val = valueAt(p.t, x, z);
  const g = clamp(BP.GREEN(S) * (1 - BP.CON * c * M.con) * M.grn * (val > 1 ? M.arc : M.mid) * (p.fire > 0 ? 1.6 : 1), .0085, .14), pg = erf(g / (.058 * Math.SQRT2));
  if (p.fire > 0) return G.cpu(p) ? clamp([.70, .86, .94, .97][G.lv.sho] - Math.max(0, d - 9) * .035 - .2 * c, .15, .97) : .97; if (M.brick) return pg;
  return pg + (1 - pg) * (.03 + .29 * S * (1 - .75 * c));
}
AI.odds = odds;
/* somebody close enough to swat it, and how likely he is to */
const roof = (G, p) => { let w = 0; for (const q of G.S[1 - p.t]) { if (G.down(q)) continue; const d = hyp(q.x - p.x, q.z - p.z), R = 2.1 + Math.max(0, BP.tall(q)) + (q.M.blkR || 0); if (d < R) w = Math.max(w, (.35 + .4 * G.q(q, 'blk') + .5 * Math.max(0, BP.tall(q))) * (1 - .7 * d / R)); } return w; };
/* how good he likes his chances at a Gamebreaker */
const nerve = G => G.user < 0 ? .6 : .56;
function handle(G, p, dt) {
  const A = p.ai, t = p.t, hx = G.hoop(t), s = dirOf(t), d = G.hd(p), r = G.r, n = p.n;
  A.hold += dt; A.th -= dt;
  const N = G.near(p.x, p.z, 1 - t), D = N.p, dd = N.d, ux = (hx - p.x) / d, uz = -p.z / d;
  const front = ((D.x - p.x) * ux + (D.z - p.z) * uz) / (dd || 1), back = p.x * s < .3, id = p.on && p.on.id;
  if (p.st.k === 'pass') return;
  if (G.need) {                                                                // one on one: it has to go back behind the arc before anybody can score
    const z = clamp(p.z * 1.15, -5.2, 5.2), x = hx - s * Math.sqrt(66 - z * z), a = Math.hypot(x - p.x, z - p.z) || 1, fr = ((D.x - p.x) * (x - p.x) + (D.z - p.z) * (z - p.z)) / a / (dd || 1);
    if (A.th <= 0 && dd < 1.7 && fr > .3 && p.stam > .2) { A.th = .5; const side = Math.abs(p.z) > K.W - 2 ? -Math.sign(p.z) : r.chance(.5) ? 1 : -1; return G.trick(p, 0, side, 1, r.chance(.4) ? 'spin' : 'cross'); }
    go(p, x, z, p.stam > .25 ? 1.1 : 1, .1); return;
  }
  if (A.th <= 0) {
    const iq = G.q(p, 'oiq'); A.th = .15 + .2 * (1 - iq) + r.r(0, .12) + (G.cpu(p) ? [.2, .09, .03, 0][G.lv.sho] : 0);
    const pat = clamp((A.hold - 1) / 8), road = lane(G, p), c = G.contest(p), W = G.pickShot(p), fin = W.k === 'shot' ? null : W.k, val = valueAt(t, p.x, p.z);
    let best = -1, act = null; const opt = (v, k, q) => { v += r.r(0, .16 * (1.35 - iq)); if (v > best) { best = v; act = { k, q }; } };
    opt(1.06 - pat * 1.05 + (back ? .5 : 0), 'hold');
    if (!back || p.c.look.range && A.hold > .5 || p.fire > 0) { const o = G.wins(t, val) ? nerve(G) * (1 - .3 * c) : odds(G, p, c); opt(o * (val === 1 ? d > 2.4 ? 1.45 : 1.1 : val) * (.5 + .55 * n.sho) * (back && !p.c.look.range ? .3 : back ? .62 : 1) + pat * .22 - (c > .3 && pat < .55 ? .3 : 0) - (p.on || p.fire > 0 ? .4 : 1) * .85 * roof(G, p) * (1 - .4 * pat) + (id === 'tall' || id === 'hook' || id === 'hood' || id === 'slow' ? .5 : 0) + (id === 'pop' && G.t - p.caught < 1.2 ? .9 : 0), 'shoot'); }
    if (!fin && W.ty && W.ty !== 'fade') opt(.68 + .50 * G.touch(p, W.ty, d) - .25 * c + pat * .2 - (G.wins(t, 1) ? .25 : 0), 'finish');                 // a floater or a hook
    if (!back && d > 2.6 && d < 6.9 && c > .22 && n.sho > .5 && !G.wins(t, 1)) opt(odds(G, p, c * .45) * 1.62 * (.5 + .55 * n.sho) + pat * .22, 'fade');
    if (fin) opt((fin === 'dunk' ? 1.2 : .86) + (road > .5 ? .25 : 0) - (G.near(hx, 0, 1 - t).d < 1.4 && !p.M.nb ? .12 : 0) - (G.wins(t, 1) ? .25 : 0), 'finish');
    if (id === 'bolt' && d < 12.8) opt(1.6, 'finish');
    if (d > 1.6 && !(back && road < .8)) opt((.5 + .66 * road) * (.62 + .54 * (n.dnk + n.spd + n.str) / 3) + (front < .1 && dd < 3 ? .16 : 0) + (['big', 'red', 'twist', 'quake', 'fly', 'crown'].includes(id) ? .5 : 0) + (G.since < 4 ? .12 * road : 0) + .10, 'drive');
    if (dd < 1.95 && front > .15 && p.stam > .18 && !back) opt(.7 + .46 * n.drb - p.combo * .1 + (id === 'cross' || id === 'blink' ? .6 : 0), 'move');
    for (const q of G.S[t]) if (q !== p && G.isUp(q)) opt((G.cpu(p) ? [.5, .9, 1.3, 1.6][G.lv.sho] : 1.25) + .5 * n.pas, 'lob', q);                                   // he's already up there, throw it
    if (G.t > (G.lobAt[t] || 0) && r.chance(.35 + .5 * iq)) for (const q of G.S[t]) {
      const L = G.lobPlan(p, q); if (!L || L.v < .6) continue;
      opt(L.v * (d >= K.HX - .7 ? 1.3 : 1.12) * (.72 + .42 * n.pas) + (id === 'portal' ? .4 : 0) - (A.hold < .5 ? .15 : 0) - .1, 'lob', q);
    }
    for (const q of G.S[t]) {
      if (q === p || G.down(q) || q.st.k !== 'free' && q.st.k !== 'scr' || q.oop) continue;
      const o = G.open(q), dq = G.hd(q), l = hyp(q.x - p.x, q.z - p.z), qv = valueAt(t, q.x, q.z), ahead = (q.x - p.x) * s;
      let v = Math.max(odds(G, q, 1 - o) * qv * (.5 + .55 * q.n.sho), dq < 3 ? 1.15 * (.35 + .65 * o) * (.5 + .5 * q.n.dnk) : 0) * .96 - .12 - (l < 2.4 ? .25 : 0) - (l > 12 ? .2 : 0);
      if (back && ahead > 3 && o > .5) v += .34 + .2 * n.pas; if (qv === 3 && !q.c.look.range) v = .05;
      if (back && G.handler(t) === q && n.drb < q.n.drb - .2) v += .55;
      if (q.on && q.on.id === 'pop') v += .5;
      let safe = 1 - G.risk(p, q);
      opt(v * (.75 + .25 * n.pas) - (1 - Math.max(0, safe)) * .75 - (q === p.from && G.t - p.caught < 1.4 ? .2 : 0), 'pass', q);
    }
    if (A.hold > 1.1 && d < 11 && G.t > (A.scr || 0)) opt(.36 + .1 * pat + (id === 'stone' ? 1.2 : 0), 'screen');
    if (act.k === 'shoot') return G.startShot(p);
    if (act.k === 'fade') { const q = r.chance(.35) ? r.chance(.5) ? .9 : -.9 : 0, m = q ? .45 : 1; return G.startShot(p, { ty: 'fade', dir: [-ux * m - uz * q, -uz * m + ux * q] }); }
    if (act.k === 'finish') return fin === 'lay' && G.euroOK(p) && r.chance(.65) ? G.finish(p, 'lay', { euro: r.chance(.5) ? 1 : -1 }) : G.shootKey(p);
    if (act.k === 'pass') { A.plan = null; return G.passTo(p, act.q); }
    if (act.k === 'lob') { A.plan = null; G.lobAt[t] = G.t + (id === 'portal' ? 2 : r.r(9, 20)); return G.lob(p, act.q); }
    if (act.k === 'screen') { A.scr = G.t + (id === 'stone' ? 3.6 : 6); G.callScreen(p); act.k = 'hold'; }
    if (act.k === 'move') {
      const side = Math.abs(p.z) > K.W - 1.9 ? (ux * -p.z > 0 ? 1 : -1) : (D.x - p.x) * -uz + (D.z - p.z) * ux > 0 ? -1 : 1, f = r.f(), use = k => G.trick(p, -uz * side, ux * side, 1, k);
      if (id === 'blink') return G.trick(p, ux * .9 - uz * side * .45, uz * .9 + ux * side * .45, 1);
      const t = G.tapMove(p); if ((t === 'dome' || t === 'nutmeg') && r.chance(.7)) return G.trick(p, 0, 0, 0, t);
      const bag = p.c.bag.filter(k => k === 'yoyo' || k === 'dspin' || k === 'snatch' && n.sho > .5); if (bag.length && f < .32) return use(r.pick(bag));
      if (f < .44 && n.sho > .55) return use('step'); if (f < .57) return use('spin'); if (f < .68) return G.trick(p, 0, 0, 0, 'tween');
      return use(side === p.hand ? 'inout' : 'cross');
    }
    A.plan = act.k === 'drive' ? { k: 'drive' } : A.plan && A.plan.k === 'probe' && r.chance(.7) ? A.plan : { k: 'probe', w: clamp(p.z * s + r.r(-2.6, 2.6), -4.6, 4.6), d: clamp(8.9 - pat * 1.6 + r.r(-.8, .7), 6, 9.8) };
  }
  const L = A.plan;
  if (!L || back && L.k !== 'drive') { const q = G.spot(t, 8.9, clamp(p.z * s * .6, -3, 3)); go(p, q.x, q.z, G.since < 5 || dd < 2 ? 1 : .85, .4); return; }
  if (L.k === 'drive') {
    let x = hx - s * .3, z = 0;
    if (dd < 2.1 && front > .25) { const side = (D.x - p.x) * -uz + (D.z - p.z) * ux > 0 ? -1 : 1; x = p.x + ux * 2 - uz * side * 1.7; z = p.z + uz * 2 + ux * side * 1.7; }   // around him
    go(p, x, z, p.stam > .3 ? 1.1 : 1, .1);
  } else { const q = G.spot(t, L.d, L.w); go(p, q.x, q.z, .72, .4); }
}

/* ---------- without the ball ---------- */
const N0 = (G, p) => G.near(p.x, p.z, 1 - p.t).d;
function offBall(G, p, dt) {
  const A = p.ai, T = A.task, h = G.B.p || G.B.to, t = p.t; if (!h) return;
  if (T) {
    T.t += dt;
    if (T.k === 'screen') {
      const D = G.P[T.on], a = Math.atan2(D.z - h.z, D.x - h.x), sx = -Math.sin(a), sz = Math.cos(a), w = (p.x - D.x) * sx + (p.z - D.z) * sz > 0 ? 1 : -1;
      const l = go(p, D.x + sx * w * .78, D.z + sz * w * .78, 1, .12);
      if (l < .42 || T.t > 2.6 && l < 1.1) { G.set(p, 'scr', 1.7); p.f = Math.atan2(D.z - p.z, D.x - p.x); A.task = { k: 'roll', t: 0 }; G.e('setscreen', { p }); } else if (T.t > 3.4) A.task = null;
      return;
    }
    if (T.k === 'stone') {
      const N = G.near(p.x, p.z, 1 - t), H = G.near(h.x, h.z, 1 - t).p, D = G.S[t].indexOf(p) % 2 ? H : N.p, l = go(p, D.x, D.z, 1.1, .2);
      if (l < 1.05 || T.t > .8) { G.set(p, 'stone', 3.6); A.task = null; G.e('stoned', { p }); }
      return;
    }
    if (T.k === 'roll') { if (p.n.dnk > .6 || p.n.sho < .55) A.task = { k: 'cut', t: 0, w: p.z > 0 ? 1 : -1 }; else A.task = null; return; }
    if (T.k === 'cut') { const s = G.spot(t, 1.5, T.w * dirOf(t) * .9); if (go(p, s.x, s.z, 1, .4) < .5 || T.t > 2.4) { A.task = null; } return; }
  }
  /* near the rim with a step on his man: up he goes, calling for it */
  if (G.t > G.callAt[t] && G.B.p === h && p.st.k === 'free' && p.y <= 0 && G.hd(p) < 3.6 && G.hd(p) > .8 && G.hd(h) > 2.4 && G.hd(h) < 12.5 && h.x * dirOf(t) > 0 && G.since > 1 && !p.M.ghost && p.stuck <= 0) {
    if (G.r.chance(dt * (.2 + 1.1 * G.q(p, 'oop')) * (N0(G, p) > 1 ? 1.5 : .7))) { G.callAt[t] = G.t + G.r.r(8, 14); return void G.callOop(p); }
  }
  /* somebody cuts every couple of seconds */
  if (G.t > (G.cutAt || 0) && h.x * dirOf(t) > 0) {
    G.cutAt = G.t + G.r.r(1.7, 3.6); const L = G.S[t].filter(q => q !== h && !q.ai.task && q.st.k === 'free' && G.hd(q) > 3.4);
    if (L.length) { const q = G.r.pick(L); if (G.r.chance(.35 + .5 * Math.max(q.n.dnk, q.n.oop))) q.ai.task = { k: 'cut', t: 0, w: q.z > 0 ? 1 : -1 }; }
  }
  const S = A.spot || [6, 0], far = h.x * dirOf(t) < 0 && G.hd(h) > 14.5 ? 1 : .8;
  /* drift away from the man guarding you, and give the ball room */
  let w = S[1], d = S[0]; const hw = h.z * dirOf(t);
  if (Math.abs(hw - w) < 2.6 && Math.abs(G.hd(h) - d) < 3 && G.B.p === h) w = clamp(w + (w > hw ? 1 : -1) * 1.7, -6.3, 6.3);
  const N = G.near(p.x, p.z, 1 - t); if (N.d < 1.4) { w += Math.sin(G.t * 1.3 + p.id * 2) * 1.1; d += Math.cos(G.t * 1.1 + p.id) * .7; }
  const s = G.spot(t, d, clamp(w, -6.5, 6.5)); go(p, s.x, s.z, far, .45);
}

/* ---------- defense ---------- */
function defend(G, p, dt, assist) {
  const b = G.B, A = p.ai, H = b.p || b.to || null; let m = G.P[p.man];
  if (!H) return;
  const t = H.t, hx = G.hoop(t), iq = G.q(p, 'diq'), s = dirOf(t);
  if (p.M.long && m !== H && !assist && b.k === 'held') pokes(G, p, H, dt);                                       // from over there, too
  /* trade men when the ball gets away */
  if (m === H && !assist && G.t > (G.swapAt || 0) && hyp(p.x - H.x, p.z - H.z) > 2.9) {
    const o = G.S[p.t].find(q => q !== p && !G.down(q) && hyp(q.x - H.x, q.z - H.z) < 2 && G.hd(q, t) < G.hd(H) + .3);
    if (o) { const x = o.man; o.man = p.man; p.man = x; G.swapAt = G.t + .8; m = G.P[p.man]; }
  }
  /* his eyes are a beat behind his man */
  const k = Math.min(1, dt * lerp(5.5, 15, iq)); if (A.tx === undefined || Math.abs(A.tx - m.x) > 5) { A.tx = m.x; A.tz = m.z; }
  if (!m.M.ghost) { A.tx += (m.x - A.tx) * k; A.tz += (m.z - A.tz) * k; } else { A.tx += Math.sin(G.t * 2 + p.id) * dt * 2; A.tz += Math.cos(G.t * 1.7) * dt * 2; }
  const d = hyp(hx - A.tx, A.tz) || 1, ux = (hx - A.tx) / d, uz = -A.tz / d; let x, z, run = 1;
  if (m === H) {
    const deep = m.c.look.range ? 1 : clamp((m.n.sho - .5) * 2), gap = d < 3 ? .75 : d < K.ARC + 1 ? .95 : d < 12 ? lerp(1.7, 1.05, deep) : lerp(3.2, 1.3, m.c.look.range ? 1 : 0);
    x = A.tx + ux * gap + m.vx * .16; z = A.tz + uz * gap + m.vz * .16;
    if (!assist) pokes(G, p, m, dt);
  } else {
    const bd = hyp(H.x - A.tx, H.z - A.tz), sag = clamp(.16 + bd * .028 + (d > 8 ? .15 : 0), .15, .5) * (m.n.sho > .85 && d < 9 ? .55 : 1);
    x = lerp(A.tx, hx, sag); z = lerp(A.tz, 0, sag); x += (H.x - x) * .07; z += (H.z - z) * .09; run = .82;
    if (helper(G, H, t) === p) { const hd = G.hd(H), u = clamp(1.25 / (hd || 1), 0, .8); x = lerp(hx, H.x, u); z = lerp(0, H.z, u); run = 1; if (!assist && hyp(p.x - H.x, p.z - H.z) < 1.4) pokes(G, p, H, dt * .5); }
    if (b.k === 'lob' && b.to === m) { x = lerp(hx, m.x, .35); z = m.z * .35; run = 1; }
  }
  go(p, clamp(x, -K.L, K.L), clamp(z, -K.W, K.W), run, .14);
}
/* who leaves his man to stop a drive */
function helper(G, H, t) {
  if (G.helpT === G.t) return G.help;
  G.helpT = G.t; G.help = null;
  const d = G.hd(H); if (d > 8.2 || H.M.ghost) return null;
  const hx = G.hoop(t), stop = G.S[1 - t].some(q => !G.down(q) && q.stuck <= 0 && hyp(q.x - H.x, q.z - H.z) < 1.9 && G.hd(q, t) < d - .1);
  if (stop && H.st.k !== 'fin') return null;
  let m = 1e9; for (const q of G.S[1 - t]) { if (G.down(q) || G.P[q.man] === H) continue; const l = hyp(q.x - hx, q.z); if (l < m && l < 7) { m = l; G.help = q; } }
  return G.help;
}
function pokes(G, p, h, dt) {
  const d = hyp(h.x - p.x, h.z - p.z); if (!G.holds(h) || p.sc > 0 || d > 1.35 + p.M.reach || G.grace > 0) return;
  const hard = G.cpu(p) ? [.35, .7, 1, 1.35][G.lv.def] : 1, k = p.M.reach ? G.cpu(p) ? 1.1 : 2.4 : 1;
  if (h.M.shield || G.has(h, 'big')) return;
  if (G.r.chance(dt * k * hard * (.1 + .62 * p.n.stl) * (h.st.k === 'move' ? 1.7 : 1) * (h.stam < .2 ? 1.4 : 1))) G.steal(p);
}

/* ---------- powers ---------- */
function usePower(G, p, dt) {
  if (p.ch < 100 || p.on || G.ph !== 'live') return;
  const mine = p.t === G.user, id = p.c.pw, w = BP.POWERS[id].when;
  if (mine && G.user >= 0 && (p.ready || 0) < 11) return;                    // your teammates wait for you to call it, for a while
  if (!G.r.chance(dt * (G.cpu(p) ? [.35, .8, 1.3, 2.2][G.lv.pow] : 1))) return;
  const off = G.poss === p.t, has = G.holds(p), d = G.hd(p), front = p.x * dirOf(p.t) > 0, H = G.B.p, foe = G.near(p.x, p.z, 1 - p.t);
  let ok = false;
  switch (id) {
    case 'arms': ok = has && d < 9 || !off && H && G.B.k === 'held' && hyp(H.x - p.x, H.z - p.z) < 6; break;
    case 'fly': ok = has && d < 11 || !off && H && G.hd(H) < 9; break;
    case 'glass': ok = G.B.k === 'shot' || !off || has && d < 7; break;
    case 'big': ok = has && d < 9 || off && d < 5 || !off && G.hd(p, 1 - p.t) < 5; break;
    case 'trash': ok = true; break;
    case 'cent': case 'crown': ok = off && front || !off; break;
    case 'flop': ok = foe.d < 2.2; break;
    case 'timber': ok = !off && H && hyp(H.x - p.x, H.z - p.z) < 4 || G.S[1 - p.t].filter(q => hyp(q.x - p.x, q.z - p.z) < 4.4).length > 1; break;
    case 'guard': ok = !off && H && G.hd(H) < 10; break;
    case 'bolt': ok = has && d < 12.6; break;
    case 'stone': case 'portal': case 'blink': case 'red': ok = has && G.B.k === 'held'; break;
    default: ok = w === 'def' ? !off && G.B.k === 'held' && G.hd(H) < 12 : w === 'ball' ? has && front && d < 10 : off && front;
  }
  if (BP.WHEN && BP.WHEN[id]) ok = BP.WHEN[id](G, p, { off, has, d, front, H, foe });
  if (ok) G.power(p);
}
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
