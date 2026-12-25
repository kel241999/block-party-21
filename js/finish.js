/* Close to the basket. The shoot button turns into whatever fits where he is, how fast he's coming, which way he's pushing and who's in the way:
   toward the rim is a dunk, a layup or a floater, away from it is a fadeaway, sideways is a hook for the big men and a fade for everybody else.
   Then how he gets there: a step to gather, off the floor, and up to the iron. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, ease, wrap } = BP.U, K = BP.K, { dirOf, valueAt } = BP, S = BP.Sim.prototype;

/* g: size of the green window. c: how much a hand in his face bothers it. b: how easy it is to block. T: seconds up to the release */
const TY = BP.SHOTS = { fade: { n: 'Fadeaway', g: .88, c: .5, b: .32 }, float: { n: 'Floater', g: 1.2, c: .5, b: .25, T: .42, arc: .95 }, hk: { n: 'Hook', g: 1.2, c: .4, b: .25, T: .54, arc: .4 } };
/* need: dunk rating it takes, 0 to 1. air: seconds off the floor it takes. pts: how much power it's worth. hang: time on the rim. two: both hands.
   up: extra seconds he floats, so there's time to see it. lift: how much higher he goes. pull: he pulls himself up on the rim after, in metres */
const DK = BP.DUNKS = {
  one:      { n: 'One-hand slam',    need: .28, air: 0,   pts: 0, hang: .22, w: 3 },
  power:    { n: 'Two-hand slam',    need: .28, air: 0,   pts: 0, hang: .58, w: 3, two: 1, pull: .20 },
  tomahawk: { n: 'Tomahawk',         need: .45, air: .40, pts: 3, hang: .34, w: 4, up: .10, lift: .16 },
  clutch:   { n: 'Double clutch',    need: .66, air: .44, pts: 6, hang: .46, w: 2, two: 1, up: .16, lift: .22 },
  cradle:   { n: 'Rock the cradle',  need: .70, air: .44, pts: 6, hang: .30, w: 2, up: .18, lift: .24 },
  reverse:  { n: 'Reverse slam',     need: .62, air: .44, pts: 5, hang: .46, w: 2, two: 1, up: .10, lift: .16 },
  windmill: { n: 'Windmill',         need: .76, air: .46, pts: 7, hang: .30, w: 3, up: .20, lift: .28 },
  spin360:  { n: '360',              need: .84, air: .50, pts: 9, hang: .32, w: 2, up: .20, lift: .30 },
  legs:     { n: 'Between the legs', need: .90, air: .52, pts: 11, hang: .32, w: 2, up: .26, lift: .34 },
  statue:   { n: 'The Statue',       need: .72, air: .46, pts: 6, hang: .30, w: 2, up: .16, lift: .24 },
  eagle:    { n: 'Spread eagle',     need: .74, air: .44, pts: 6, hang: .66, w: 2, two: 1, up: .16, lift: .26, pull: .24 },
  kick:     { n: 'Flying kick',      need: .64, air: .44, pts: 6, hang: .32, w: 3, up: .18, lift: .28 },
  scorpion: { n: 'The Scorpion',     need: .72, air: .46, pts: 7, hang: .70, w: 2, two: 1, up: .20, lift: .32, pull: .26 },
  blind:    { n: 'No look',          need: .74, air: .46, pts: 7, hang: .28, w: 2, up: .18, lift: .26 },
  around:   { n: 'Around the back',  need: .80, air: .48, pts: 9, hang: .30, w: 2, up: .26, lift: .34 },
  mill2:    { n: 'Double windmill',  need: .84, air: .48, pts: 10, hang: .32, w: 2, up: .32, lift: .42 },
  spin720:  { n: '720',              need: .92, air: .50, pts: 13, hang: .34, w: 1.2, up: .36, lift: .48 },
  eastbay:  { n: '360 between the legs', need: .92, air: .52, pts: 14, hang: .34, w: 1.2, up: .34, lift: .46 },
  flip:     { n: 'Front flip',       need: .90, air: .50, pts: 14, hang: .74, w: 1, two: 1, up: .34, lift: .50, pull: .28 },
  lean:     { n: 'From way out',     need: .74, air: .56, pts: 8, hang: .34, w: 0, up: .10, lift: .14 },
  soar:     { n: 'Take Flight',      need: 0,   air: 0,   pts: 0, hang: .30, w: 0 },
  stretch:  { n: 'Rubber Arms',      need: 0,   air: 0,   pts: 0, hang: .16, w: 0 }
};
const NAME = { roll: 'Finger roll', scoop: 'Up and under', rev: 'Reverse layup', lay: 'Layup', euro: 'Euro step' };
BP.LAYS = NAME;

/* ---------- which one ---------- */
/* how high his hand gets when he jumps */
const upTo = (G, p) => p.ht * 1.33 * p.M.size + p.M.leg + (.46 + .52 * G.q(p, 'ver')) * p.M.jump;
/* what the shoot button would do this instant. k: dunk, lay or shot. s: which layup. ty: which shot. n: what the button says */
S.pickShot = function (p) {
  if (this.pkT === this.t && this.pkP === p && this.pkM === this.inp.m) return this.pk; this.pkT = this.t; this.pkP = p; this.pkM = this.inp.m; return this.pk = this.picks(p);
};
S.picks = function (p) {
  const s = dirOf(p.t), hx = this.hoop(p.t), dx = (hx - p.x) * s, d = this.hd(p) || .01, ux = (hx - p.x) / d, uz = -p.z / d, to = ux * p.vx + uz * p.vz, M = p.M, me = p.id === this.ctrl, I = this.inp;
  const jumper = { k: 'shot', ty: null, n: 'Shoot ' + valueAt(p.t, p.x, p.z) }, dunk = (st, n = 'Dunk') => ({ k: 'dunk', s: st, n }), lay = q => ({ k: 'lay', s: q, n: q === 'rev' ? 'Reverse' : 'Layup' }), shot = (ty, x, z) => ({ k: 'shot', ty, x, z, n: TY[ty].n });
  if (M.fly && d < 13.2) return dunk('soar');
  if (M.long && d < 7.1) return dunk('stretch', 'Long dunk');
  if (M.mag && d < 6.4) return dunk('soar', 'Magnet dunk');
  if (M.tear && d > 1.7 && BP.valueAt(p.t, p.x, p.z) === 1) return shot('float');
  if (M.fade && d > 2) return jumper;
  if (d > K.ARC) return jumper;
  /* which way he's pushing: the stick for you, his feet for the computer */
  const wx = me ? I.x * I.m : p.wx * Math.min(1, p.run), wz = me ? I.z * I.m : p.wz * Math.min(1, p.run), in_ = ux * wx + uz * wz, side = -uz * wx + ux * wz, turbo = me ? I.sprint && I.m > .3 : p.run > .95;
  const dk = this.q(p, 'dnk'), ver = this.q(p, 'ver'), big = p.ht > 2.04, strong = this.has(p, 'big') || this.has(p, 'quake'), ang = Math.atan2(Math.abs(p.z), dx);          // 0 is straight on, a right angle is along the baseline
  /* who's between him and the rim, and who's on him */
  let q = null, bd = 9, on = 9;
  for (const o of this.S[1 - p.t]) {
    if (this.down(o)) continue; const x = o.x - p.x, z = o.z - p.z, l = hyp(x, z), f = x * ux + z * uz; if (l < on) on = l;
    if (f > .15 && f < d + .5 && Math.abs(-uz * x + ux * z) < 1.05 && l < bd) { bd = l; q = o; }
  }
  const coming = to > 1 || in_ > .34, still = hyp(wx, wz) < .3 && to < 1.6;
  /* pulling away from it */
  if (d > 1.2 && in_ < -.34 && !strong) { const l = hyp(wx, wz); return shot('fade', wx / l, wz / l); }
  if (Math.abs(side) > .5 && in_ < .5 && to < 3 && on < 2.6 && !strong) { if (big && d < 4.4) return shot('hk'); if (d > 2.7) { const l = hyp(wx, wz); return shot('fade', wx / l, wz / l); } }
  /* flat-footed. Only in the paint: the giant from anywhere in it, big men from a couple of steps, real leapers from right under the rim. A wall in front of him still says no */
  if ((still || coming) && Math.abs(p.z) < K.KEY && dx > -.3 && dx < K.HX - K.L + K.FT && dk > .45) {
    const tl = Math.max(0, BP.tall(p)), far = tl > .8 ? 9 : big && upTo(this, p) > K.HY + .3 ? 1.9 + .8 * dk : dk > .78 && ver > .8 ? 1.9 : 0;
    if (d < far) { const wall = q ? clamp(1.5 - bd * .55) * (.55 + .45 * this.q(q, 'blk') + .5 * Math.max(0, BP.tall(q)) - .4 * this.push(p, q)) : 0; if (.55 * dk + .2 * ver + .35 * tl - wall * .8 > .42) return Object.assign(dunk(null), { stand: to < 2.2 ? 1 : 0 }); }
  }
  /* throwing it down: he has to be able to get up there, and somebody big in the way changes his mind unless he's a real dunker with a head of steam */
  const R = 1.25 + 1.9 * dk + (to > 3 ? .3 + 1.15 * dk * ver : 0) + M.dnkR, high = upTo(this, p) > K.HY + .2 && (dk > .27 || M.tall);
  if (high && d <= R && (coming || d < 1.6)) {
    const wall = q ? clamp(1.5 - bd * .55) * (.55 + .45 * this.q(q, 'blk') + .5 * Math.max(0, BP.tall(q)) - .4 * this.push(p, q)) : 0, nerve = dk * .62 + ver * .16 + clamp(to / 7) * .3 + (turbo ? .12 : -.18) + (big && d < 2 ? .16 : 0) - (ang > 1.2 ? .14 : 0);
    if (strong || (turbo || big && d < 2.1) && nerve - wall * (me && turbo ? .45 : .8) > (d < 1.6 && big ? .30 : .42)) return dunk(null);
    if (me && !turbo && !q && dk > .55 && to > 3.4 && in_ > .5) return dunk(null);                                         // nobody home and he can fly: no need to hold Turbo
  }
  /* pressed a step or two early at full speed: he keeps coming and goes up when he gets there */
  if (high && me && turbo && dk > .45 && d > R && d < R + 2.3 && to > 3 && in_ > .6 && !(q && bd < 1.5 && clamp(1.5 - bd * .55) * (.55 + .45 * this.q(q, 'blk') + .5 * Math.max(0, BP.tall(q)) - .4 * this.push(p, q)) > .9)) return Object.assign(dunk(null), { run: Math.min(3.1, R * .86) });
  /* nobody in the way: take it all the way in instead of throwing it up from out here */
  if (me && !q && d >= 3.3 && d < 4.9 && to > 2 && in_ > .5) return Object.assign(lay(to > 3.6 ? 'roll' : 'lay'), { run: 2.4 });
  /* laying it in */
  if (d < 1.6 || coming && d < 3.3) {
    if (q && bd < 1.9 && d > 1.9 && big && p.n.drb < .7) return shot('hk');
    if (q && bd < 2.1 && d > 2.1) return shot('float');
    if (big && still && q && bd < 1.2) return shot('hk');
    return lay(ang > 1.12 || dx < .4 ? 'rev' : q && bd < 1.7 ? 'scoop' : to > 3.6 ? 'roll' : 'lay');
  }
  if (to > 1.6 && in_ > -.1 && d < 5.2) return big && p.n.drb < .7 ? d < 4.6 ? shot('hk') : jumper : shot('float');
  return jumper;
};
/* the two that can't be missed by timing them */
S.canFinish = function (p) { const k = this.pickShot(p).k; return k === 'shot' ? null : k; };
S.shootKey = function (p) {
  if (this.has(p, 'bolt') && this.hd(p) < 13) return this.finish(p, 'bolt'); const w = this.pickShot(p);
  if (w.k === 'shot') return this.startShot(p, w.ty ? { ty: w.ty, dir: [w.x || 0, w.z || 0] } : {}); this.finish(p, w.k, { s: w.s, stand: w.stand, run: w.run });
};
/* how good he is at each of them */
S.touch = function (p, ty, d) {
  if (ty === 'float') return p.M.tear ? .95 : clamp(.42 * this.q(p, 'sho') + .25 * this.q(p, 'drb') + .33 * this.q(p, 'oiq') - Math.max(0, d - 4.4) * .12, .08, 1.05);
  if (ty === 'hk') return clamp(.30 * this.q(p, 'sho') + .34 * this.q(p, 'oiq') + .26 * this.q(p, 'str') + .3 * Math.max(0, BP.tall(p)) - Math.max(0, d - 3.6) * .12, .12, 1.05);
  return this.skill(p, d);
};

/* ---------- getting there ---------- */
/* the best dunk he has for the time he'll be up there, a different one each time */
S.pickDunk = function (p, air, base, open, two) {
  const dk = this.q(p, 'dnk') + (p.fire > 0 ? .08 : 0), L = []; if (this.has(p, 'big')) return 'power';
  if (base) return dk > .55 ? 'reverse' : 'power';
  for (const k in DK) { const o = DK[k]; if (!o.w || dk < o.need || air < o.air || o.pts > 7 && !open || two && o.pts > 5 && k !== 'clutch' && k !== 'eagle' && k !== 'scorpion') continue; const w = o.w * (k === p.lastDk ? .12 : 1) * (o.pts > 4 ? (.5 + 1.4 * dk) * (open && p.run > .95 ? 1.7 : 1) : 1) * (p.fav.includes(k) ? 4 : 1); L.push([k, w]); }
  let n = this.r.f() * L.reduce((a, b) => a + b[1], 0); for (const [k, w] of L) if ((n -= w) <= 0) return k; return 'power';
};
S.finish = function (p, kind, o = {}) {
  if (kind !== 'oop' && !o.gb && !o.dud && this.breaker(p, 1, kind, o)) return;
  const s = dirOf(p.t), hx = this.hoop(p.t), d = this.hd(p), M = p.M, v0 = hyp(p.vx, p.vz), lay = kind === 'lay', oop = kind === 'oop', flying = M.fly && !lay, long = o.s === 'stretch' && M.long, reach = p.ht * 1.33 * M.size + M.leg;
  const phi = Math.atan2(p.z, (hx - p.x) * s), ux = (hx - p.x) / (d || 1), uz = -p.z / (d || 1), to = ux * p.vx + uz * p.vz, walk = o.run && d > o.run ? clamp((d - o.run) / Math.max(5.6, v0), .08, .5) : o.stand && d > 2.1 ? .10 + .13 * (d - 1.6) : 0, two = !walk && (to < 2.6 || M.size > 1.2), low = reach > K.HY + .15 && M.size < 1.2 ? .4 : 1, back = !oop && !long && kind !== 'bolt' && !flying && Math.abs(phi) > 1.12;         // coming along the baseline
  const under = (p.x - hx) * s > .3 && Math.abs(p.z) < 1.1, g = oop ? (o.y0 > .1 ? 0 : .11) : kind === 'bolt' ? 0 : flying || M.mag && o.s === 'soar' ? .1 : under ? .27 : o.run && walk ? walk + .06 : walk ? walk + .2 : o.stand ? .28 : two ? .20 : .15;       // the gather
  let F = oop ? o.J + .11 - g : kind === 'bolt' ? .3 : clamp(.37 + .058 * (o.run && walk ? o.run : d), .42, .67) + (lay ? 0 : .06) + (flying ? .047 * d : 0) - (lay ? .03 : 0);                  // and the flight
  const open = !this.S[1 - p.t].some(q => !this.down(q) && (hyp(q.x - p.x, q.z - p.z) < 1.5 || hyp(q.x - hx, q.z) < 1.3));
  let st = o.s; if (o.euro) st = 'euro'; else if (lay) st = back ? 'rev' : st || 'lay'; else if (kind === 'bolt') st = this.r.pick(['tomahawk', 'power', 'windmill']); else if (flying) st = 'soar'; else if (long) st = 'stretch';
  else if (M.mag && o.s === 'soar') st = 'soar'; else if (o.stand) st = this.r.pick(['power', 'power', 'one']);
  else if (oop) st = this.q(p, 'dnk') > .6 && this.r.chance(.24) ? 'reverse' : this.r.chance(.5) ? 'power' : 'one'; else if (d > 4.1 && to > 5 && this.q(p, 'dnk') > .74 && this.r.chance(.7)) st = 'lean'; else st = this.pickDunk(p, F, back, open, two);
  p.lastDk = st; const turn = st === 'reverse' || st === 'rev', B = DK[st], trick = B && B.up && !oop && !long && !flying && kind !== 'bolt' && !(o.stand && !walk) ? open ? 1 : .55 : 0; if (trick) F += B.up * trick;                                  // a real trick needs room: he stays up there longer, and goes higher
  /* where his body is when it gets there. In front of the glass, and out the far side if he's going under */
  let e = clamp(phi, -1.75, 1.75); if (turn && back) e = -Math.sign(phi) * 1.3; const off = (lay ? turn ? .60 : .62 : .43) * (M.size > 1.2 ? 1.25 : 1), x1 = hx - s * Math.cos(e) * off, z1 = Math.sin(e) * off, a = Math.atan2(z1, x1 - hx);
  const D = long ? .40 + .02 * d : g + F, yh = long ? .05 : Math.max(low < 1 ? .12 : .24, K.HY + (lay ? -.15 : .17) - reach), y1 = long || lay ? yh : yh + (.20 + .44 * this.q(p, 'ver')) * (.55 + .5 * this.q(p, 'dnk')) * (low < 1 ? .75 : 1) * (o.stand && !walk ? .6 : 1);          // yh: how high he hangs. y1: how far over the rim he is when he throws it down
  const q = this.set(p, 'fin', D + .62, { kind, style: st, D, g: long ? D : g, F, x0: p.x, z0: p.z, yh, vx: long ? p.vx * .3 : p.vx, vz: long ? p.vz * .3 : p.vz, x1, z1, a, y1, y0: o.y0 || 0, A: long ? 0 : flying ? Math.min(1, K.G * F * F / 8) : (Math.min(.62, K.G * F * F / 8 * (lay ? .92 : 1)) + (trick ? B.lift * trick * (.6 + .5 * this.q(p, 'ver')) : 0)) * low, hw: trick ? 2 + 1.5 * B.lift : 2, pull: B && B.pull && low === 1 ? B.pull : 0,
    walk, stand: o.stand ? 1 : 0, f0: p.f, f1: turn ? a : Math.atan2(-z1, hx - x1), two: two ? 1 : 0, both: B && B.two ? 1 : 0, hang: B ? B.hang * (p.kg > 118 ? 1.25 : 1) : 0, pts: B ? B.pts : 0, lh: (Math.abs(p.z) > .45 ? p.z * s < 0 : p.hand < 0) ? 1 : 0, gb: o.gb, dud: o.dud, d0: d, val: o.val || 1, half: o.half, by: o.by, euro: o.euro });
  if (o.euro) { q.D = .72 + .035 * d; q.g = q.D * .46; q.F = q.D - q.g; q.d = q.D + .62; }
  if (!long) {                                                                                     // a push off the floor that ends up going exactly where the jump needs to go
    const k = q.g / (2 * q.F), vm = 7.6 / Math.max(7.6, v0); q.vx *= vm; q.vz *= vm; q.tx = (q.x0 + q.g / 2 * q.vx + k * x1) / (1 + k); q.tz = (q.z0 + q.g / 2 * q.vz + k * z1) / (1 + k); if (walk) { const r = o.run || 1.3; q.tx = hx - ux * r; q.tz = -uz * r; }                          // a stride or two first, on the floor
    q.ax = (x1 - q.tx) / q.F; q.az = (z1 - q.tz) / q.F;
  }
  p.vx = p.vz = p.vy = 0; p.stam = Math.max(0, p.stam - .04); this.e(kind === 'bolt' ? 'bolt' : 'takeoff', { p, kind, style: st, d, pts: q.pts });
  if (kind === 'bolt') for (const n of this.S[1 - p.t]) {
    const u = clamp(((n.x - p.x) * (hx - p.x) - (n.z - p.z) * p.z) / (d * d || 1)), l = hyp(p.x + (hx - p.x) * u - n.x, p.z - p.z * u - n.z); if (l < 1.3 && !this.down(n)) this.knock(n, this.r.r(-1, 1), this.r.r(-1, 1), 3, 'fall');
  }
  for (const n of this.S[1 - p.t]) {
    if (n.id === this.ctrl || n.st.k !== 'free') continue;
    if (Math.min(hyp(n.x - hx, n.z), hyp(n.x - p.x, n.z - p.z)) < 1.9 + .5 * this.q(n, 'blk') + n.M.blkR && this.r.chance(.3 + .6 * this.q(n, 'diq'))) n.ai.up = { p, at: this.t + Math.max(0, q.D * .74 - .3) + this.r.r(-.03, .16) * (1.3 - this.q(n, 'diq')) };
  }
};
/* ---------- in the air ---------- */
S.tickFinish = function (p, dt) {
  const s = p.st; if (this.holds(p)) s.had = 1; else if (s.had && !s.done) { s.done = 1; s.land = s.t; p.vy = Math.min(p.vy, 0); }                      // lost it on the way up: no dunk to finish
  if (s.t < s.D && !s.done) {
    if (s.kind === 'put') { this.rise(p); return; }
    const w = clamp((s.t - s.g) / (s.D - s.g)), t = s.t;
    if (s.style === 'stretch') { const k = clamp(t / .22), u = 1 - k / 2; p.x = clamp(s.x0 + s.vx * t * u, -K.L, K.L); p.z = clamp(s.z0 + s.vz * t * u, -K.W, K.W); p.y = 0; }
    else if (t < s.g && s.walk) { const u = t / s.g, a = u * u * (3 - 2 * u), b = s.g * u * (1 - u) * (1 - u), c = s.g * u * u * (u - 1), X = p.x, Z = p.z; p.x = lerp(s.x0, s.tx, a) + b * s.vx + c * s.ax; p.z = lerp(s.z0, s.tz, a) + b * s.vz + c * s.az; p.vx = (p.x - X) / (dt || 1); p.vz = (p.z - Z) / (dt || 1); }
    else if (t < s.g) { const k = t * t / (2 * s.g); p.x = s.x0 + s.vx * t + (s.ax - s.vx) * k; p.z = s.z0 + s.vz * t + (s.az - s.vz) * k; }
    else { p.x = lerp(s.tx, s.x1, w); p.z = lerp(s.tz, s.z1, w); if (s.walk) p.vx = p.vz = 0; }
    if (s.euro) { const l = hyp(s.x1 - s.x0, s.z1 - s.z0) || 1, u = t / s.D, o = s.euro * .95 * Math.sin(u * 6.283) * (1 - .35 * u); p.x = clamp(p.x - (s.z1 - s.z0) / l * o, -K.L + .1, K.L - .1); p.z = clamp(p.z + (s.x1 - s.x0) / l * o, -K.W + .1, K.W - .1); }
    if (s.style !== 'stretch') p.y = t < s.g ? 0 : Math.max(0, lerp(s.y0, s.y1, w) + s.A * (1 - Math.abs(2 * w - 1) ** (s.hw || 2)));
    /* he turns the way he's going, and then the way he finishes */
    const go = s.style === 'stretch' ? s.f1 : Math.atan2(s.az, s.ax), turn = Math.abs(wrap(s.f1 - go)) > 1.2, h = s.f0 + wrap(go - s.f0) * ease(clamp(t / (s.g + .06))); p.f = wrap(h + wrap(s.f1 - h) * ease(turn ? clamp((w - .12) / .62) : clamp(w * 1.6)));
    const c = s.kind === 'lay' ? .56 : .64; if (s.kind !== 'oop' && !s.gb && !s.con && (s.style === 'stretch' ? t > s.D * .7 : w > c)) { s.con = 1; this.rimFight(p); }
    if (s.kind === 'lay' && w > .84 && !s.done) this.layupGo(p);
    return;
  }
  if (!s.done) { s.done = 1; s.land = s.t; if (s.kind !== 'lay') { p.vy = 0; this.slam(p); } }
  /* a moment on the rim, then he lets go */
  if (s.land === undefined) s.land = s.t; const hang = s.slam ? s.hang : 0, free = s.t - s.land > hang;
  if (!free && s.slam && s.yh !== undefined && s.style !== 'stretch') { const q = s.t - s.land, k = clamp((q - .20) / Math.max(.1, hang - .24)); p.y = lerp(s.y1, s.yh, ease(clamp(q / .17))) + (s.pull || 0) * Math.sin(k * Math.PI) ** 2; }                      // down onto the rim
  if (free) { if (!s.let) { s.let = 1; if (s.slam) { p.vx = -Math.cos(p.f) * .5; p.vz = -Math.sin(p.f) * .5; } } p.vy -= K.G * dt; p.y += p.vy * dt; if (p.y > 0) { p.x += p.vx * dt; p.z += p.vz * dt; } }
  if (p.y <= 0 && (s.style !== 'stretch' || s.t - s.land > hang + .2)) { p.y = 0; p.vy = 0; this.set(p, 'free', 0); if (s.slam && this.ph === 'dead' && (s.pts > 4 || s.kind === 'oop' || s.kind === 'put')) p.stuck = Math.max(p.stuck, .5); if (Math.abs(p.x) > K.HX - .2) p.x -= Math.sign(p.x) * .1; }
  else if (p.y <= 0) { p.y = p.vy = 0; }
};
/* somebody meets him at the rim */
const SLIP = { scoop: .48, rev: .5, roll: .85, euro: .34 };                    // what a change of hands or the rim itself does for him
S.rimFight = function (p) {
  const s = p.st, hx = this.hoop(p.t), dk = s.kind !== 'lay', safe = s.style === 'stretch' ? .45 : p.M.nb || s.kind === 'bolt' || this.has(p, 'big') || this.has(p, 'quake') && dk ? .2 : SLIP[s.style] || 1;     // some powers make it hard. None make it impossible
  const off = (dk ? .5 * this.q(p, 'dnk') : .3 * this.q(p, 'sho')) + .25 * this.q(p, 'str') + .25 * this.q(p, 'ver');
  s.c = 0;
  for (const q of this.S[1 - p.t]) {
    if (this.down(q)) continue;
    const d = Math.min(hyp(q.x - hx, q.z) * .8, hyp(q.x - p.x, q.z - p.z)), R = 1.25 + .5 * this.q(q, 'blk') + .6 * Math.max(0, BP.tall(q)) + q.M.blkR, blk = this.q(q, 'blk'), up = q.st.k === 'jump' && q.y > .15;
    if (d > R) continue;
    const h = BP.tall(q), def = .55 * blk + .2 * this.q(q, 'ver') + .25 * this.q(q, 'str') + .4 * h;
    if (up && this.r.chance(clamp((dk ? .33 : .32) + (def - off) * .95 + (q.id === this.ctrl ? .08 : 0) + (q.M.fly ? .3 : 0) - (p.fire > 0 ? .08 : 0), .05, .93) * (1 - .3 * d / R) * safe * (s.stand ? 1.2 : 1) * this.bk(q) * this.back(q, p))) return this.blocked(q, p);
    s.c = Math.max(s.c, (up ? .8 : .4) * (1 - d / R * .6));
    if (up && !s.foul && d < .9 && this.once(q, p, 'rf', 2)) s.foul = this.ref.see('shot', q, p, clamp(.24 + .35 * (1 - this.q(q, 'diq')) + this.r.r(0, .25)), true);
    if (dk && s.style !== 'stretch' && d < 1.15) s.post = q;
  }
};
S.layupGo = function (p) {
  const s = p.st; s.done = 1; s.land = s.t; p.vy = .5;
  if (!this.holds(p)) return;
  const ease_ = SLIP[s.style] || 1, v = .64 + .2 * this.q(p, 'sho') + .14 * this.q(p, 'oiq') + (s.euro ? .10 : 0) - (s.c || 0) * (.14 + .28 * ease_);
  p.ss.fga++;
  this.launch(p, { gb: s.gb, made: s.gb ? true : p.M.brick || s.dud ? false : p.fire > 0 || this.r.chance(clamp(v, .12, .97)), grade: 'lay', val: 1, lay: 1, foul: s.foul, brick: p.M.brick || s.dud });
};
S.slam = function (p) {
  const s = p.st; if (!this.holds(p)) return;
  const far = s.style === 'stretch', v = far ? clamp(1.02 - .075 * Math.max(0, s.d0 - 2) - .24 * (s.c || 0) - .12 * clamp((1.9 - this.near(p.x, p.z, 1 - p.t).d) / 1), .35, .97) : s.kind === 'put' ? 1 - Math.max(0, (s.c || 0) - .45) * .3 : 1 - Math.max(0, .24 - .24 * this.q(p, 'dnk')) - (s.c || 0) * (.3 * (1.2 - this.q(p, 'str')) + (s.stand ? .32 : 0));                 // no run up, so a body on him matters more
  p.ss.fga++; s.slam = 1; p.vy = 0;
  if (!s.gb && (s.dud || p.M.brick && !p.M.nb || !(p.fire > 0 || p.M.fly || s.kind === 'bolt' || this.r.chance(v)))) {
    s.hang = .08; this.B = { k: 'loose', p: null, x: this.hoop(p.t), y: K.HY + .34, z: 0, vx: -dirOf(p.t) * this.r.r(.4, 4.6), vy: this.r.r(2.4, 5.4), vz: this.r.r(-2.4, 2.4), t: 0, last: p, reb: 1, sid: this.sid = (this.sid || 0) + 1 };
    this.e('clank', { p }); this.missed(p, s.foul); return;
  }
  p.ss.dnk++; if (s.pts) { this.charge(p, s.pts); this.heat(p, s.pts); }
  this.e('dunk', { p, style: s.style, val: s.val, d: s.d0, kind: s.kind, half: s.half, pts: s.pts });
  if (s.post && !this.down(s.post) && this.r.chance(.65 + .5 * this.push(p, s.post))) { const q = s.post, a = Math.atan2(q.z - p.z, q.x - p.x); this.knock(q, Math.cos(a), Math.sin(a), 3, 'fall'); this.charge(p, 10); this.e('poster', { p, q }); this.ref.show(p, 'poster'); }
  if (this.has(p, 'quake')) { for (const q of this.S[1 - p.t]) { if (!q.M.root) this.knock(q, this.r.r(-1, 1), this.r.r(-1, 1), 1.6, 'fall', 3); q.ch = 0; this.douse(q); } this.e('quake', { p }); this.powerOff(p); }
  if (s.kind === 'bolt') this.powerOff(p);
  this.B = { k: 'net', p: null, by: p, t: 0, x: this.hoop(p.t), y: K.HY, z: 0, vx: 0, vy: -4, vz: 0 };
  this.scored(p, s.val, s.kind === 'oop' ? 'oop' : s.kind === 'put' ? 'put' : 'dunk', s.foul, s.by, { gb: s.gb });
};

/* ---------- putbacks ---------- */
S.putback = function (p, L, o = {}) {
  if (!o.gb && !o.dud && this.breaker(p, 1, 'put', { L })) return;
  const hx = this.hoop(p.t), sd = dirOf(p.t), dk = this.q(p, 'dnk'), reach = p.ht * 1.33 * p.M.size + p.M.leg, y1 = Math.max(p.ht > 2.4 ? .12 : .24, K.HY + .17 - reach), yc = clamp(L.y - reach - .04, .06, 1.6), phi = clamp(Math.atan2(L.z, (hx - L.x) * sd), -1.6, 1.6);
  const x1 = hx - sd * Math.cos(phi) * .43, z1 = Math.sin(phi) * .43, a = Math.atan2(z1, x1 - hx), f = Math.atan2(L.z - p.z, L.x - p.x), far = hyp(L.x - p.x, L.z - p.z), k = Math.min(.28, far * .5), tip = dk < .2 && !p.M.tall && !p.M.fly, both = this.r.chance(p.kg > 112 ? .7 : .4) ? 1 : 0;
  const s = this.set(p, 'fin', L.D + .62, { kind: 'put', D: L.D, tc: L.t, x0: p.x, z0: p.z, mx: L.x, my: L.y, mz: L.z, cx: L.x - (far > .05 ? (L.x - p.x) / far : 0) * k, cz: L.z - (far > .05 ? (L.z - p.z) / far : 0) * k, x1, z1, a, y1, y0: 0, g: 0, f0: p.f, fc: far > .3 ? f : p.f, f1: Math.atan2(-z1, hx - x1), style: both ? 'put2' : 'put1', two: 1, both, hang: both ? .44 : .26, pts: 5, lh: !both && p.hand < 0 ? 1 : 0, d0: L.r, val: 1, tip, gb: o.gb, dud: o.dud });
  s.b = (y1 / L.D - yc / L.t) / (L.D - L.t); s.A = yc / L.t - s.b * L.t; p.vx = p.vz = 0; p.stam = Math.max(0, p.stam - .05); this.want = null; this.e('takeoff', { p, kind: 'put', d: L.r });
};
/* up to where the ball is going to be, then down on the rim with it */
S.rise = function (p) {
  const s = p.st, u = clamp(s.t / s.tc), m = ease(u) * .6 + u * .4, w = clamp((s.t - s.tc) / (s.D - s.tc)); p.x = lerp(lerp(s.x0, s.cx, m), s.x1, w); p.z = lerp(lerp(s.z0, s.cz, m), s.z1, w); p.y = Math.max(0, s.A * s.t + s.b * s.t * s.t);
  const h = s.f0 + wrap(s.fc - s.f0) * ease(clamp(u * 2)); p.f = wrap(h + wrap(s.f1 - h) * ease(clamp(u * 1.5 - .5)));
  if (s.t >= s.tc && !s.tried) { s.tried = 1; this.putCatch(p); } else if (s.tried && !s.con && w > .4 && this.holds(p)) { s.con = 1; if (!s.gb) this.rimFight(p); }
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
