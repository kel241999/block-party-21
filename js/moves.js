/* The dribble stick. Everybody has the basics: left and right cross over, up hesitates and goes, down steps back, a circle spins,
   a tap goes between the legs. The real ball handlers carry a few more in their bag, listed in roster.js. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, ease } = BP.U, K = BP.K, { dirOf } = BP, S = BP.Sim.prototype;

S.can = function (p, k) { return p.c.bag.includes(k); };
/* dir: left right up down, the corners upL upR dnL dnR, spinL spinR, or tap */
S.flick = function (p, dir) {
  const s = dirOf(p.t), side = dir === 'left' || dir.endsWith('L') ? -1 : 1, go = k => this.trick(p, 0, side * s, 1, k);           // right on the screen is +z going up the floor
  if (dir === 'tap') return this.trick(p, 0, 0, 0, this.tapMove(p));
  if (dir.startsWith('spin')) return go(p.last2 === 'spin' && p.spun === side && this.can(p, 'dspin') ? 'dspin' : 'spin');
  if (dir === 'upL' || dir === 'upR') return this.can(p, 'yoyo') ? go('yoyo') : this.trick(p, s, 0, 1, 'hesi');
  if (dir === 'dnL' || dir === 'dnR') return this.can(p, 'snatch') ? go('snatch') : this.trick(p, -s, 0, 1, 'step');
  if (dir === 'up') return this.trick(p, s, 0, 1, 'hesi');
  if (dir === 'down') return this.trick(p, -s, 0, 1, 'step');
  if (this.euroOK(p)) return this.finish(p, 'lay', { euro: side });
  return go(side === p.hand ? 'inout' : 'cross');
};
/* a tap is whatever fits: embarrass him if he's wobbling, wrap it if he's on the run, or just between the legs */
S.tapMove = function (p) {
  const N = this.near(p.x, p.z, 1 - p.t), q = N.p, front = q ? ((q.x - p.x) * (this.hoop(p.t) - p.x) - (q.z - p.z) * p.z) / (N.d || 1) / (this.hd(p) || 1) : 0;
  if (q && !this.down(q) && !q.M.root && !q.M.over && front > .25) {
    if (N.d < 2.6 && q.shk >= .68 && this.can(p, 'dome')) return 'dome';
    if (N.d < 2.1 && q.shk >= .42 && this.can(p, 'nutmeg') && this.behind(p, q)) return 'nutmeg';
  }
  return this.can(p, 'wrap') && hyp(p.vx, p.vz) > 3.6 ? 'wrap' : 'tween';
};
/* the spot he'd come out at on the other side of his man, if there's room */
S.behind = function (p, q) { const d = hyp(q.x - p.x, q.z - p.z) || 1, x = q.x + (q.x - p.x) / d * 1.35, z = q.z + (q.z - p.z) / d * 1.35; return Math.abs(x) < K.L - .8 && Math.abs(z) < K.W - .5 ? { x, z } : null; };
S.euroOK = function (p) { const d = this.hd(p); return this.can(p, 'euro') && d > 1.5 && d < 4.8 && ((this.hoop(p.t) - p.x) * p.vx - p.z * p.vz) / d > 2; };

S.trick = function (p, x, z, m = 1, pick) {
  if (p.st.k !== 'free' && p.st.k !== 'catch' && p.st.k !== 'move') return;
  const hx = this.hoop(p.t) - p.x, hz = -p.z, hl = hyp(hx, hz) || 1, fx = hx / hl, fz = hz / hl, side = x * -fz + z * fx, dr = this.q(p, 'drb'), spd = this.top(p);
  if (this.has(p, 'blink')) return this.blinkTo(p, m < .2 ? fx : x, m < .2 ? fz : z, spd);
  const v0 = hyp(p.vx, p.vz), I = p.id === this.ctrl ? this.inp : null, lx = I && I.m > .2 ? I.x : 0, lz = I && I.m > .2 ? I.z : 0, fwd = lx * fx + lz * fz, w = side > 0 ? 1 : -1, run = clamp(v0 / 7), u = 6.6 + 2.4 * dr;
  const N = this.near(p.x, p.z, 1 - p.t), q = N.p, near = q && N.d < 2.7 && !this.down(q) && !q.M.root && !q.M.over;
  const slide = (k, g) => [(-fz * w * k + fx * g) * u, (fx * w * k + fz * g) * u];                            // k sideways, g toward the rim
  let name = pick || (m < .25 ? 'tween' : 'cross'), v, d, o = {};
  switch (name) {
    case 'tween': v = [p.vx * .55 + lx * 1.6, p.vz * .55 + lz * 1.6]; d = .27; p.hand = -p.hand; break;
    case 'wrap': { const l = hyp(p.vx, p.vz) || 1, k = Math.max(5.6, v0) / l; v = [p.vx * k * 1.12, p.vz * k * 1.12]; d = .36; break; }
    case 'hesi': { const gx = lx || fx, gz = lx || lz ? lz : fz, l = hyp(gx, gz) || 1; v = [gx / l * 2.4, gz / l * 2.4]; d = .23; p.burst = .85; break; }
    case 'step': v = [-fx * 8 + lx * 1.4, -fz * 8 + lz * 1.4]; d = .32; break;
    case 'snatch': v = slide(.55, -.72); d = .30; p.hand = w; p.space = this.t + 1.25; break;
    case 'yoyo': v = slide(-.28, .34); o.v2 = slide(.95, .55); o.cut = .5; d = .42; p.hand = w; break;
    case 'spin': case 'dspin': { const g = (name === 'spin' ? .58 : .82) + .3 * run; v = [(fx * g - fz * w * .72) * spd, (fz * g + fx * w * .72) * spd]; d = name === 'spin' ? .38 : .34; p.hand = w; p.spun = w; break; }
    case 'nutmeg': {                                                                                              // the ball goes through, he goes around
      const e = this.behind(p, q), a = Math.atan2(e.z - p.z, e.x - p.x), t = lx || lz ? (-Math.sin(a) * lx + Math.cos(a) * lz > 0 ? 1 : -1) : p.z * Math.cos(a) > 0 ? -1 : 1, sx = -Math.sin(a) * t, sz = Math.cos(a) * t;
      o.path = [p.x, p.z, q.x + sx * 1.5, q.z + sz * 1.5, e.x, e.z]; o.leg = [q.x, q.z]; v = [0, 0]; d = .54; p.hand = -p.hand; break;
    }
    case 'dome': v = [fx * .8, fz * .8]; d = .62; break;
    default: {                                                                                                    // side to side: keeps whatever speed he already had going forward
      if (name === 'cross' && (p.last2 === 'cross' || v0 > 6.2 && this.r.chance(.5))) name = 'btb';
      v = slide(1 - .25 * run, clamp(.22 + fwd * .45 + run * .35, -.2, 1)); d = name === 'inout' ? .28 : name === 'btb' ? .29 : .25; p.hand = w;
    }
  }
  p.combo++; p.comboT = 1.7; p.stam = Math.max(0, p.stam - .025);
  const s = this.set(p, 'move', d, Object.assign({ m: name, vx: v[0], vz: v[1], s: name === 'spin' || name === 'dspin' ? -w : p.hand, q: null }, o)); this.style(p, 2.5 + Math.min(4, p.combo));
  let got = 0;
  if (name === 'nutmeg' || name === 'dome') { s.q = q; got = 4; q.stuck = Math.max(q.stuck, name === 'dome' ? .3 : .2); }          // those two finish the job themselves
  else if (near) got = this.shake(p, q, N.d, name, v, dr);
  p.last2 = name; this.e('trick', { p, m: name, got, n: p.combo });
};
/* Breaking a man down. Every move knocks him further off balance: more if it's a new one, if he's leaning the wrong way, or if he just reached.
   It drains if you stop. Fill it and the move that fills it drops him */
const FLASH = { yoyo: .13, snatch: .07, wrap: .06, dspin: .12 };
S.shake = function (p, q, d, name, v, dr) {
  const off = .5 * dr + .3 * this.q(p, 'acc') + .2 * this.q(p, 'oiq'), def = .5 * this.q(q, 'diq') + .3 * this.q(q, 'acc') + .2 * this.q(q, 'stl'), wrong = q.vx * v[0] + q.vz * v[1] < -2.5; let got = 1;
  let k = .17 + .40 * off - .24 * def + (FLASH[name] || 0) + (name === p.last2 ? -.10 : .05) + (wrong ? .13 : 0) + (q.st.k === 'steal' ? .38 : 0) - Math.max(0, d - 1.6) * .12 + clamp((q.ht - p.ht) * .35, -.05, .16);          // big men have a hard time sliding with a little one
  if (this.cpu(p)) k *= [.4, .6, .85, 1][this.lv.def]; q.shk = Math.min(1, (q.shk || 0) + Math.max(.05, k)); q.shkT = this.t + .75;
  if (this.has(p, 'cross') || q.shk >= 1) got = 3; else if (q.shk > .6 && q.id !== this.ctrl && this.r.chance(.35)) got = 2;
  p.burst = Math.max(p.burst || 0, .55);
  if (got === 3) { q.shk = 0; this.knock(q, -Math.cos(p.f) * .3, -Math.sin(p.f) * .3, 1.4, 'fall'); p.ss.ank++; this.charge(p, 18); this.heat(p, 8); this.e('ankle', { p, q }); }
  else if (got === 2) { this.set(q, 'stum', .55, { a: q.f }); this.charge(p, 8); this.e('shook', { p, q }); }
  else q.stuck = Math.max(q.stuck, .16 + .26 * q.shk);
  return got;
};
/* moves where the ball leaves his hands: s.bw is where it is on the court. True if this took care of moving him too */
S.moveAlong = function (p, dt) {
  const s = p.st, q = s.q; if (!q) return false; const u = clamp(s.t / s.d), c = Math.cos(p.f), n = Math.sin(p.f);
  if (s.m === 'dome') {
    const a = Math.atan2(q.z - p.z, q.x - p.x), hit = .40, h = q.ht * .94 + q.y, x0 = p.x + c * .34, z0 = p.z + n * .34; p.f = a;
    if (u < .16) s.bw = [x0, 1.32, z0]; else if (u < hit) { const k = (u - .16) / (hit - .16); s.bw = [lerp(x0, q.x - Math.cos(a) * .2, k), lerp(1.42, h, k) + .10 * Math.sin(k * 3.14), lerp(z0, q.z - Math.sin(a) * .2, k)]; }
    else { const k = (u - hit) / (1 - hit); s.bw = [lerp(q.x - Math.cos(a) * .2, x0, k), lerp(h, 1.12, k) + .42 * 4 * k * (1 - k), lerp(q.z - Math.sin(a) * .2, z0, k)]; }
    if (u >= hit && !s.hit) { s.hit = 1; q.shk = 0; if (!this.down(q)) { this.set(q, 'stum', 1.15, { a, daze: 1 }); q.vx = Math.cos(a) * 1.6; q.vz = Math.sin(a) * 1.6; } p.burst = 1.1; this.charge(p, 20); this.heat(p, 12); this.e('dome', { p, q, x: s.bw[0], y: s.bw[1], z: s.bw[2] }); }
    return false;
  }
  const P = s.path, k = ease(u) * .55 + u * .45, a = 1 - k, x = a * a * P[0] + 2 * a * k * P[2] + k * k * P[4], z = a * a * P[1] + 2 * a * k * P[3] + k * k * P[5];
  p.vx = (x - p.x) / (dt || 1); p.vz = (z - p.z) / (dt || 1); p.x = x; p.z = z; p.f = Math.atan2(p.vz, p.vx);
  { const w = clamp(u / .34), y = clamp((u - .34) / .56); s.bw = u < .34 ? [lerp(P[0], s.leg[0], w), lerp(.86, .13, w ** 1.4), lerp(P[1], s.leg[1], w)] : [lerp(s.leg[0], P[4], y), lerp(.13, .92, 1 - (1 - y) ** 1.7), lerp(s.leg[1], P[5], y)]; }
  if (u > .30 && !s.hit) { s.hit = 1; q.shk = 0; if (!this.down(q)) this.set(q, 'stum', .95, { a: q.f }); p.burst = 1; this.charge(p, 18); this.heat(p, 10); this.e('nutmeg', { p, q }); }
  if (u >= 1) { p.vx = clamp(p.vx, -8, 8); p.vz = clamp(p.vz, -8, 8); }
  return true;
};
/* the Blink power turns every one of them into a jump through space */
S.blinkTo = function (p, x, z, spd) {
  const l = hyp(x, z) || 1, D = 3.3, x0 = p.x, z0 = p.z; x /= l; z /= l;
  p.x = clamp(p.x + x * D, -K.L + .3, K.L - .3); p.z = clamp(p.z + z * D, -K.W + .3, K.W - .3); p.vx = x * spd * .6; p.vz = z * spd * .6; p.f = Math.atan2(z, x);
  this.set(p, 'move', .16, { m: 'blink', vx: p.vx, vz: p.vz, s: 1 }); this.e('blink', { p, x0, z0 });
  for (const q of this.S[1 - p.t]) if (hyp(q.x - x0, q.z - z0) < 2.6) q.stuck = Math.max(q.stuck, .5);
  this.style(p, 6);
};
/* the euro step: a long step one way, a longer one back, then up */
const land = S.tickFinish;
S.tickFinish = function (p, dt) {
  const s = p.st; if (!s.euro || s.done || s.t >= s.D) return land.call(this, p, dt);
  const u = s.t / s.D, dx = s.x1 - s.x0, dz = s.z1 - s.z0, l = hyp(dx, dz) || 1, o = s.euro * .95 * Math.sin(u * 6.283) * (1 - .35 * u), g = clamp((u - .46) / .54);
  p.x = clamp(lerp(s.x0, s.x1, u) - dz / l * o, -K.L + .1, K.L - .1); p.z = clamp(lerp(s.z0, s.z1, u) + dx / l * o, -K.W + .1, K.W - .1); p.y = u < .46 ? 0 : Math.max(0, s.y1 * g + s.A * 5 * g * (1 - g));
  if (!s.con && u > .74) { s.con = 1; if (!s.gb) this.rimFight(p); }
  if (u > .87 && !s.done) this.layupGo(p);
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
