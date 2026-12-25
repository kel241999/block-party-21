/* The ball in the air. Iron and glass are solid, and nothing up there is protected: no goaltending, so a shot can be swatted
   or grabbed going up, coming down or sitting on the rim, and anything that doesn't drop is a live rebound. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, ease } = BP.U, K = BP.K, { dirOf } = BP, S = BP.Sim.prototype;
const RB = .12, RT = .012, GX = .381, GW = .915, GLO = -.15, GHI = .92;      // ball, iron, and the backboard as seen from the middle of the rim

/* ---------- iron and glass ---------- */
/* one step of a ball in flight. 1 it touched iron, 2 glass, 4 it dropped through the hoop. b.hard is how hard it hit */
const fly = BP.fly = (b, dt) => {
  const near = b.y > 2.3 && b.y < 5.6 && Math.abs(Math.abs(b.x) - K.HX) < 1.7 && Math.abs(b.z) < 2, n = near ? 6 : 1, h = dt / n; let got = 0; b.hard = 0;
  for (let i = 0; i < n; i++) {
    const y0 = b.y; b.x += b.vx * h; b.z += b.vz * h; b.y += b.vy * h - K.G * .5 * h * h; b.vy -= K.G * h;
    if (!near || b.k === 'shot' && !b.hit && b.vy > 0) continue;                                                     // a fresh shot is clear of the rim on its way up
    got |= touch(b, h);
    if (b.vy < 0 && y0 >= K.HY && b.y < K.HY && hyp(Math.abs(b.x) - K.HX, b.z) < K.RIM) return got | 4;
  }
  return got;
};
function touch(b, h) {
  const s = b.x > 0 ? 1 : -1; let X = b.x * s - K.HX, Y = b.y - K.HY, Z = b.z, vx = b.vx * s, vy = b.vy, vz = b.vz, got = 0;
  if (X * X + Z * Z > 3.4) return 0;
  const hit = (nx, ny, nz, d, R, e) => {
    const p = R - d; X += nx * p; Y += ny * p; Z += nz * p; const vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) return;
    const q = vn * (1 + e * clamp((-vn - .3) / .8)); vx -= nx * q; vy -= ny * q; vz -= nz * q; if (-vn > b.hard) b.hard = -vn;
  };
  const r = hyp(X, Z) || 1e-6; let dx = X - X / r * K.RIM, dy = Y, dz = Z - Z / r * K.RIM, d = hyp(dx, dy, dz);                   // the ring
  if (d < RB + RT && d > 1e-5) { hit(dx / d, dy / d, dz / d, d, RB + RT, b.soft || .5); got |= 1; }
  if (X > K.RIM) { dx = X - clamp(X, K.RIM, GX); dy = Y + .035; dz = Z - clamp(Z, -.07, .07); d = hyp(dx, dy, dz); if (d < RB + .04 && d > 1e-5) { hit(dx / d, dy / d, dz / d, d, RB + .04, .45); got |= 1; } }   // the plate behind it
  dx = X - clamp(X, GX, GX + .06); dy = Y - clamp(Y, GLO, GHI); dz = Z - clamp(Z, -GW, GW); d = hyp(dx, dy, dz);                  // the board
  if (d < RB) { if (d > 1e-5) hit(dx / d, dy / d, dz / d, d, RB, .62); else { X = GX - RB; vx = -Math.abs(vx) * .6; } got |= 2; }
  if (!got) return 0;
  b.hit = (b.hit || 0) + 1; if (hyp(vx, vy, vz) < .5) { vz += (b.side || 1) * 3.4 * h; vx -= 2.4 * h; }                             // nothing sits up there forever
  b.x = (X + K.HX) * s; b.y = Y + K.HY; b.z = Z; b.vx = vx * s; b.vy = vy; b.vz = vz; return got;
}
const off = b => hyp(Math.abs(b.x) - K.HX, b.z), gone = b => b.hit ? b.y < 2.72 && b.vy < 0 || off(b) > 1.3 : b.t > b.T && b.y < 2.72;
/* runs a shot ahead of time to see what the rim does with it */
const tryOut = a => {
  const b = Object.assign({}, a, { k: 'shot', t: 0, hit: 0 }); let on = -1;
  for (let i = 0; i < 300; i++) { b.t += K.DT; const g = fly(b, K.DT); if (g & 3 && on < 0) on = b.t; if (g & 4) return { in: 1, hit: b.hit, on: on < 0 ? 0 : b.t - on }; if (gone(b)) break; }
  return { in: 0, hit: b.hit, on: on < 0 ? 0 : b.t - on };
};

/* ---------- letting it go ---------- */
/* The meter has already said whether it drops. This picks how: clean, off the glass, a kiss off the iron, all the way round and in,
   or short, long, wide and in-and-out. Every one of them is a real bounce, tried in advance so it lands the way it should. */
S.launch = function (p, o) {
  const hx = this.hoop(p.t), s = dirOf(p.t), r = this.r, G = K.G, y0 = p.y + p.ht * 1.27 * p.M.size + p.M.leg, d = hyp(hx - p.x, p.z), f = Math.atan2(-p.z, hx - p.x), ux = Math.cos(f), uz = Math.sin(f), k0 = Math.min(.25, d * .4), x0 = p.x + ux * k0, z0 = p.z + uz * k0;
  const soft = .56 - .14 * this.q(p, 'sho'), base = Math.max(y0 + .5, o.lay ? 3.55 : 3.5 + .24 * d + (p.M.tall ? .6 : 0) + (o.arc || 0)), pm = () => r.chance(.5) ? 1 : -1;
  const to = (ax, az, up = 0) => { const ap = Math.max(base + up, y0 + .12, K.HY + .3), T = Math.sqrt(2 * (ap - y0) / G) + Math.sqrt(2 * (ap - K.HY) / G); return { x: x0, y: y0, z: z0, vx: (ax - x0) / T, vy: Math.sqrt(2 * G * (ap - y0)), vz: (az - z0) / T, T, soft, side: az < 0 ? -1 : 1 }; };
  const at = (l, w, up) => to(hx + ux * l - uz * w, uz * l + ux * w, up);                                                          // l metres long, w metres wide
  const how = {
    swish: () => at(r.r(-.03, .05), r.r(-.04, .04)), kiss: () => at(r.r(-.17, .21), r.r(-.15, .15), r.r(-.15, .2)), roll: () => at(r.r(-.1, .12), pm() * r.r(.09, .2), r.r(-.35, .05)), bank: () => to(s * (K.HX + .645 + r.r(-.09, .1)), r.r(-.08, .08), r.r(0, .4)),
    short: () => at(-r.r(.16, .33), r.r(-.12, .12)), long: () => at(r.r(.16, .42), r.r(-.13, .13)), wide: () => at(r.r(-.1, .15), pm() * r.r(.17, .35)), out: () => at(r.r(-.22, .24), r.r(-.2, .2), r.r(-.25, .2)),
    glass: () => at(r.r(.3, .8), pm() * r.r(.2, .75)), air: () => r.chance(.6) ? at(-r.r(.5, .95), r.r(-.3, .3)) : at(r.r(-.3, .1), pm() * r.r(.5, .85)), brick: () => at(r.r(.28, .7), r.r(-.35, .35), -.3)
  };
  const one = w => { let n = r.f() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((n -= w[k]) <= 0) return k; return Object.keys(w)[0]; };
  const g = o.grade, wing = d < 7 && Math.abs(p.z) > 1 ? 1 : 0; let B = null, q = null, roll = null;
  if (o.made) {
    const w = one(o.gb ? { swish: 1 } : p.M.bank && o.val === 1 && !o.ft && !o.lay ? { bank: 1 } : o.lay ? { bank: 5, kiss: 2.5, roll: 1.6, swish: 1.5 } : g === 'green' ? { swish: 8, kiss: 1.2, bank: wing } : { swish: 2, kiss: 4, roll: 2.6, bank: wing * 1.6 });
    for (let i = 0; i < 16 && !B; i++) { const c = how[w](), t = tryOut(c); if (!t.in || (w === 'swish' ? t.hit : !t.hit || t.on > 1.6)) continue; if (w !== 'roll') { B = c; q = t; } else if (!q || t.on > q.on) { roll = c; q = t; } }
    if (!B && roll) B = roll;
    for (let u = 0; !B; u += .25) { const c = at(0, 0, u); q = tryOut(c); if (q.in || u > 3) B = c; }
  } else {
    const w = one(o.brick ? { brick: 1 } : o.lay ? { out: 4, long: 2, wide: 2 } : g === 'early' ? { short: 4, out: 4, wide: 1.5 } : g === 'late' ? { long: 4, out: 4, wide: 1.5 } : g === 'vearly' ? { short: 5, wide: 2, air: 1 } : { long: 4, glass: 2, wide: 2, air: .7 });
    let long = -1; for (let i = 0; i < 16; i++) { const c = how[w](), t = tryOut(c); if (t.in || (w === 'air' ? t.hit : !t.hit) || t.on > 1.9) continue; if (w !== 'out') { B = c; q = t; break; } if (t.on > long) { long = t.on; B = c; q = t; } if (long > .3 && i > 5) break; }
    for (let u = .36; !B; u += .06) { const c = at(-u, 0), t = tryOut(c); if (!t.in) { B = c; q = t; } }
  }
  this.B = Object.assign({ k: 'shot', p: null, by: p, t: 0, hit: 0, sid: this.sid = (this.sid || 0) + 1, x0, y0, z0, fire: p.fire > 0 }, B, o);
};

/* ---------- the ball ---------- */
S.ball = function (dt) {
  const b = this.B; b.t += dt;
  if (this.ph === 'live' && (b.k === 'loose' || b.k === 'shot' && b.hit) && this.rubber(b)) return;
  if (b.k === 'held') { const p = b.p; b.x = p.x + Math.cos(p.f) * .3; b.z = p.z + Math.sin(p.f) * .3; b.y = p.y + 1; return; }
  if (b.k === 'pass') return this.passBall(b);
  if (b.k === 'lob') return this.lobBall(b);
  if (b.k === 'shot') return this.shotBall(b, dt);
  if (b.k === 'net') { if (b.t < .22) { b.y -= dt * 4; b.x += (this.hoop(b.by.t) - b.x) * .3; b.z *= .7; return; } b.k = 'fall'; b.vy = -2; b.vx = dirOf(b.by.t) * -.4; b.vz = .2; }
  /* loose, or dead after a basket */
  const pull = b.k === 'loose' && this.ph === 'live' ? this.P.find(p => this.has(p, 'glass') && !this.down(p)) : null;
  if (pull && b.t > .12) {
    const dx = pull.x - b.x, dz = pull.z - b.z, dy = pull.y + 1.6 - b.y, d = hyp(dx, dz, dy) || 1, v = 15; b.vx = lerp(b.vx, dx / d * v, .2); b.vz = lerp(b.vz, dz / d * v, .2); b.vy = lerp(b.vy, dy / d * v, .2);
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  } else {
    const got = fly(b, dt); if (got & 3) this.clang(b, got);
    if (got & 4 && b.k === 'loose' && this.ph === 'live') { const t = b.x > 0 ? 0 : 1, q = b.last && b.last.t === t ? b.last : this.near(b.x, b.z, t).p; this.inNet(q); return this.scored(q, 1, 'tip', null, null, b); }
  }
  if (b.y < RB) { b.y = RB; if (b.k === 'loose' && this.ph === 'live' && this.isOut(b.x, b.z, .02)) this.out(1 - (b.tt ?? (b.last ? b.last.t : this.poss)), b.last); if (b.vy < -1) { this.e('floor', { v: -b.vy, x: b.x, z: b.z }); b.vy *= -.68; b.vx *= .8; b.vz *= .8; } else { b.vy = 0; b.vx *= .985; b.vz *= .985; } }
  if (Math.abs(b.x) > K.L + 1.6 && b.x * b.vx > 0) { b.vx *= -.55; this.e('fence', { x: b.x, z: b.z }); }
  if (Math.abs(b.z) > K.W + 1.3 && b.z * b.vz > 0) { b.vz *= -.55; this.e('fence', { x: b.x, z: b.z }); }
  if (b.k === 'loose' && this.ph === 'live') this.grab(b);
};
S.inNet = function (p) { this.B = { k: 'net', p: null, by: p, t: 0, x: this.B.x, y: K.HY, z: this.B.z, vx: 0, vy: 0, vz: 0 }; };
S.clang = function (b, got) { if (b.hard > .55 && b.t - (b.rang ?? -9) > .05) { b.rang = b.t; this.e(got & 1 ? 'iron' : 'glass', { v: b.hard, s: b.x > 0 ? 1 : -1, x: b.x, y: b.y, z: b.z, made: b.made }); } };
S.passBall = function (b) {
  const s = clamp(b.t / b.T), q = b.to, ox = b.ox || 0, oz = b.oz || 0; b.x = lerp(b.x0, q.x + ox, s); b.z = lerp(b.z0, q.z + oz, s); b.y = lerp(b.y0, 1.35, s) + b.arc * 4 * s * (1 - s);
  if (b.cut && this.ph === 'live' && s >= b.cut.u && !this.down(b.cut.o)) { this.e('picked', { p: b.cut.o }); return this.take(b.cut.o, b.by); }
  if (s < 1) return;
  if (this.down(q) || q.st.k === 'stone') { this.B = { k: 'loose', p: null, x: q.x, y: 1.2, z: q.z, vx: (q.x - b.x0) * .4, vy: 2, vz: (q.z - b.z0) * .4, t: 0, last: b.by }; return; }
  const off = hyp(ox, oz);
  if (off > .78 + .12 * this.q(q, 'oiq')) {                                        // that wasn't close
    const v = clamp(hyp(q.x - b.x0, q.z - b.z0) / b.T * .5, 3, 7), l = hyp(b.x - b.x0, b.z - b.z0) || 1; this.B = { k: 'loose', p: null, x: b.x, y: 1.2, z: b.z, vx: (b.x - b.x0) / l * v, vy: 1.4, vz: (b.z - b.z0) / l * v, t: .1, last: b.by }; this.heat(b.by, -10); this.e('badpass', { p: b.by, q }); return;
  }
  q.from = b.by; q.fromT = this.t; this.gain(q, 'pass'); this.set(q, 'catch', off > .42 ? .34 : .13, off > .42 ? { reach: [b.x, b.y, b.z] } : 0); if (off > .42) q.stuck = Math.max(q.stuck, .24); this.e('catch', { p: q, off });
};
/* a shot on its way, or rattling around up there */
S.shotBall = function (b, dt) {
  const got = fly(b, dt), p = b.by; if (got & 3) this.clang(b, got);
  if (got & 4) {
    this.inNet(p); if (!b.ft) return this.scored(p, b.val, b.tip ? 'tip' : b.lay ? 'lay' : 'jump', b.foul, null, b);
    const cap = this.wins(p.t, 1); if (!cap) { this.score[p.t]++; p.ss.pts++; } else this.e('cap', { p, ft: 1 }); this.e('score', { p, val: cap ? 0 : 1, ft: 1, how: 'ft', green: b.grade === 'green' }); return this.ftDone(true);
  }
  if (gone(b)) return this.comeOff(b);
  if (this.ph === 'live') this.reachUp(b);
};
/* it didn't drop, and now it's anybody's */
S.comeOff = function (b) {
  const p = b.by; this.B = { k: 'loose', p: null, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, t: b.hit ? 1 : .2, last: p, reb: 1, sid: b.sid };
  if (!b.hit) this.e('air', { p }); else if (b.brick) this.e('brick', { p }); this.e('miss', { p, grade: b.grade, hit: b.hit });
  if (b.ft) return this.ftDone(false); this.missed(p, b.foul);
};
S.missed = function (p, foul) { this.heat(p, -34); if (foul) this.ref.blow(foul, () => this.startFT(p, 1, () => 'live')); };

/* ---------- hands in the air ---------- */
const reachOf = q => q.y + q.ht * 1.33 * q.M.size + q.M.leg;
/* how much his height is worth going after a shot. 0 at 6'6", a third at 7'1", everything at 8 feet */
const tall = BP.tall = q => clamp((q.ht + q.M.leg - 1.98) * 1.9, -.15, 1);
/* anybody off the ground who can touch it can have it */
S.reachUp = function (b) {
  if (b.gb) return;
  for (const q of this.P) {
    const s = q.st; if (s.k !== 'jump' || q.y < .05 || s.had === b.sid) continue;
    const foe = q.t !== b.by.t; if (!foe && !b.hit || q === b.by && b.t < .45) continue;                                         // your own team waits for it to touch something
    const blk = this.q(q, 'blk'), d = hyp(q.x - b.x, q.z - b.z), R = .42 + .28 * (foe ? blk : this.q(q, 'oop')) + .38 * Math.max(0, tall(q)) + Math.min(1.2, q.M.blkR * .5) + q.M.reach * .3 + (foe && q.id === this.ctrl ? .2 : 0), late = foe && b.t < .34, me = foe && q.id === this.ctrl;
    if (late && s.tried) continue;                                                                                             // he had his chance at the release
    if (d > R || b.y > reachOf(q) + (me && late ? .5 : .14) || b.y < q.y + 1.3) continue;
    s.had = b.sid; const c = foe ? .40 + .48 * blk + .1 * this.q(q, 'diq') + .4 * tall(q) + (me ? .25 : 0) + (q.M.fly || q.M.blkR > 1 ? .3 : 0) : .5 + .45 * this.q(q, 'oop') + .2 * tall(q);
    const Y = b.ty && BP.SHOTS[b.ty], slip = foe && !me && b.t < .5 ? Y ? Y.b * 1.3 : b.lay ? .5 : 1 : 1;
    if (!this.r.chance(clamp(c, .1, .96) * slip * (foe ? this.bk(q) * (late && !me ? .45 : 1) * (b.t < .5 ? this.back(q, b.by) : 1) : 1))) continue;                                                 // the hand in his face already had its say
    if (!foe || b.hit || hyp(b.vx, b.vy, b.vz) < 6 && this.r.chance(.2 + .35 * this.q(q, 'str'))) return this.snatch(q, b);
    return this.blocked(q, b.by, b);
  }
};
/* pulls it right out of the air */
S.snatch = function (q, b) {
  const p = b.by, foe = q.t !== p.t, stop = foe && (!b.hit || b.made);
  if (stop) { q.ss.blk++; this.charge(q, 20); this.heat(q, 12); this.heat(p, -30); this.douse(p); } else { q.ss.reb++; this.charge(q, foe ? 8 : 12); this.heat(p, -34); }
  this.e(stop ? 'snatch' : 'rebound', { p: q, q: p, reb: 1, off: !foe, up: 1 }); this.gain(q, 'reb'); if (b.foul) this.ref.blow(b.foul, () => this.startFT(p, 1, () => 'live'));
};
/* how well the computer's shot blockers do at each difficulty. Yours always go all out */
S.bk = function (q) { return this.cpu(q) ? [.4, .6, .82, 1][this.lv.def] : this.user < 0 ? .8 : 1; };
/* coming at a shot from behind him: his whole body is in the way. 1 in front or beside, next to nothing from right behind. It goes by where he was when he left the floor */
S.back = function (q, p) {
  const f = p.st.k === 'fin' && p.st.x1 !== undefined ? p.st : null; if (q.st.bk !== undefined && q.st.on === p.id) return q.st.bk;
  const hx = f ? f.x1 - f.x0 : this.hoop(p.t) - p.x, hz = f ? f.z1 - f.z0 : -p.z, qx = q.x - p.x, qz = q.z - p.z, c = (hx * qx + hz * qz) / ((hyp(hx, hz) || 1) * (hyp(qx, qz) || 1)), low = q.M.fly || q.M.long ? .40 : .10;
  return lerp(low, 1, clamp((c + .75) / .6));
};
/* a hand on it as it leaves his. Greens and high-arcing powers are harder to get, never safe */
S.swat = function (p, k = 1) {
  if (p.gold) return null; const quick = 1 - .5 * Math.max(0, this.q(p, 'sho') - .3) / .7;                              // a real shooter gets it off before you get there
  for (const q of this.S[1 - p.t]) {
    const d = hyp(q.x - p.x, q.z - p.z), blk = this.q(q, 'blk');
    if (q.st.k !== 'jump' || q.y < .1) continue;
    const h = tall(q), R = 1 + .55 * blk + .7 * Math.max(0, h) + q.M.blkR; if (d > R) continue;
    const hi = reachOf(q) - reachOf(p);
    const me = q.id === this.ctrl, c = (.24 + .66 * blk + .08 * this.q(q, 'diq')) * (1 + .55 * h) * (1 - .4 * d / R) * clamp(.72 + hi * .8, .15, 1.35) + (q.M.fly || q.M.blkR > 1 ? .3 : 0) + (q.M.nono ? .2 : 0);
    if (this.r.chance((me ? Math.min(.97, c * 1.1 + .30) * (k < 1 ? .82 + .16 * Math.max(0, h) : 1) : c * k * this.bk(q)) * (p.M.nb ? .16 : 1) * quick * (d > 1.5 ? .8 : 1) * this.back(q, p))) return q; else if (me) q.st.tried = this.t;                 // your own man gets every benefit of the doubt
  }
  return null;
};
S.blocked = function (q, p, at) {
  q.ss.blk++; this.charge(q, 22); this.heat(q, 15); this.douse(p); this.heat(p, -30);
  const s = this.hoop(p.t) > 0 ? -1 : 1, two = q.st.k === 'jump' && q.st.two || q.M.keep ? 1 : 0, hard = !two && this.r.chance(.58 + .35 * Math.max(0, tall(q))), a = at || { x: p.x, y: p.y + p.ht * 1.25, z: p.z }, keep = two && this.r.chance(q.M.keep ? .9 : .26 + .20 * this.q(q, 'str') + .18 * Math.max(0, tall(q)));
  if (q.st.k === 'jump') { q.st.hit = { t: q.st.t, x: a.x, y: a.y, z: a.z }; if (!q.st.home) q.st.home = p; }
  if (keep) {                                                                       // both hands on it, and it's coming down with him
    if (p.st.k === 'fin' && !at) { p.st.done = 1; p.vy = 0; } this.e('block', { p: q, q: p, two, keep, late: !!at }); return void this.gain(q, 'blk');
  }
  this.B = { k: 'loose', p: null, x: a.x, y: a.y, z: a.z, vx: s * (two ? this.r.r(1, 3.4) : this.r.r(hard ? 6 : 2.4, hard ? 12 : 5.5)), vy: two ? this.r.r(-1.5, 1.8) : this.r.r(1, hard ? 5.5 : 4), vz: two ? this.r.r(-2, 2) : this.r.r(-5, 5), t: 0, last: p, tt: q.t, reb: 1, sid: this.sid = (this.sid || 0) + 1 };                 // off his hand and out, the shooter keeps it
  if (p.st.k === 'fin' && !at) { p.st.done = 1; p.vy = 0; }
  this.e('block', { p: q, q: p, hard, two, late: !!at });
};
/* whoever can get to a loose ball first, and wants it most */
S.grab = function (b) {
  let best = null, bv = 0;
  for (const p of this.P) {
    if (this.down(p) || p.st.k === 'stone' || p.st.k === 'up' || p.st.k === 'fin' && !p.st.done || p === b.last && b.t < .4) continue;
    const d = hyp(p.x - b.x, p.z - b.z), hi = reachOf(p) + (p.y > .05 ? .10 : 0); if (b.t < .1 || d > (b.y > 1.9 ? .62 : .74) + p.M.reach * .3 + (p.c.look.glass && b.reb ? .42 : 0) || b.y > hi + (p.c.look.glass && b.reb ? .16 : 0)) continue;                             // some people just know where it's going
    const G_ = p.c.look.glass ? .55 : 0, v = 1 - d + G_ + .3 * this.q(p, 'str') + .55 * this.q(p, 'ver') + (p.ht - 1.98) * 1.1 + (p.kg - 105) * .003 + this.r.r(0, .4); if (v > bv) { bv = v; best = p; }
  }
  if (best) {
    const reb = b.reb && b.last;
    if (reb) { best.ss.reb++; this.charge(best, best.t === b.last.t ? 12 : 8); }
    this.gain(best, reb ? 'reb' : 'loose'); this.e('rebound', { p: best, reb, off: reb && best.t === b.last.t, up: best.y > .2 });
    if (best.st.k !== 'jump') this.set(best, 'catch', .1);                                                                        // up in the air he just brings it down
  } else if (b.t > 7) { const n = this.near(b.x, b.z, this.r.i(0, 1)).p; this.gain(n, 'loose'); }
};

/* ---------- putbacks ---------- */
/* where the ball is going to be for the next moment if nobody touches it */
S.path = function () {
  const b = this.B; if (this.pathAt === this.t && this.pathOf === b) return this.pathL;
  const c = Object.assign({}, b), L = []; for (let i = 0; i < 52; i++) { c.t += K.DT; if (fly(c, K.DT) & 4 || c.y < 2) break; L.push([c.x, c.y, c.z]); }
  this.pathAt = this.t; this.pathOf = b; return this.pathL = L;
};
/* can he go get a miss and put it straight back? Says when and where he would meet it */
S.putPlan = function (p) {
  const b = this.B, t = b.k === 'shot' ? b.by.t : b.k === 'loose' && b.reb && b.last ? b.last.t : -1;
  if (t !== p.t || this.ph !== 'live' || b.k === 'shot' && !b.hit || b.k === 'loose' && b.y < 2.2 || p.y > 0 || p.st.k !== 'free' && p.st.k !== 'catch' || p.stuck > .2) return null;
  const hx = this.hoop(t), ver = this.q(p, 'ver'); if (this.hd(p) > 2.5 + 1.3 * ver + (p.M.fly ? 5 : 0)) return null;
  const top = p.ht * 1.33 * p.M.size + p.M.leg + (.46 + .52 * ver) * p.M.jump + .12, L = this.path();
  for (let i = 12; i < L.length; i++) {
    const [x, y, z] = L[i], w = i * K.DT, r = hyp(x - hx, z); if (y > top || y < 2.35 || r > 1.75) continue;
    if (hyp(p.x - x, p.z - z) - .4 > (p.M.fly ? 14 : 5.8) * w + .3) continue;
    return { t: w, x, y, z, r, D: w + clamp(.13 + .11 * r, .15, .32) };
  }
  return null;
};
S.putCatch = function (p) {
  const s = p.st, b = this.B; if (b.k !== 'shot' && b.k !== 'loose' || hyp(b.x - s.mx, b.y - s.my, b.z - s.mz) > .75) { s.done = 1; s.land = s.t; p.vy = 0; return; }         // somebody beat him to it
  let c = .97; for (const q of this.S[1 - p.t]) if (q.st.k === 'jump' && q.y > .15 && hyp(q.x - b.x, q.z - b.z) < .95 && b.y < reachOf(q) + .16) c -= clamp(.32 + .3 * this.q(q, 'blk') - .35 * this.push(p, q), .1, .55);
  p.ss.reb++; if (b.k === 'shot') { if (b.made) s.val = b.val; else this.missed(b.by); }                                                  // it was going in anyway: it still counts for what it was worth
  if (!s.gb && !this.r.chance(clamp(c, .12, 1))) { s.done = 1; s.land = s.t; p.vy = 0; this.B = { k: 'loose', p: null, x: b.x, y: b.y, z: b.z, vx: this.r.r(-3, 3), vy: this.r.r(1, 4), vz: this.r.r(-3, 3), t: .3, last: p, tt: 1 - p.t, reb: 1, sid: this.sid = (this.sid || 0) + 1 }; this.e('tipped', { p }); return; }
  if (s.tip) { s.done = 1; s.land = s.t; p.vy = .4; p.ss.fga++; this.e('tipin', { p }); return this.launch(p, { made: s.gb ? true : s.dud ? false : p.fire > 0 || this.r.chance(.5 + .2 * this.q(p, 'oop') + .15 * this.q(p, 'sho')), grade: 'lay', val: 1, lay: 1, tip: 1, gb: s.gb }); }
  this.B = { k: 'held', p, x: p.x, y: 3, z: p.z, vx: 0, vy: 0, vz: 0, t: 0, how: 'put' }; this.e('putgot', { p });
};
/* the best man for it, your own man first */
S.putMan = function (me) {
  let b = null; for (const p of this.S[me.t]) { const L = this.putPlan(p); if (L && (!b || p === me || b.p !== me && L.t - .1 * this.q(p, 'dnk') < b.L.t - .1 * this.q(b.p, 'dnk'))) b = { p, L }; }
  return b;
};
/* the jump button while a ball is in the air */
S.goUp = function (p) {
  const b = this.B, mine = b.k === 'shot' ? b.by.t === p.t : b.k === 'loose' && b.reb && b.last && b.last.t === p.t;
  if (mine) {
    const m = this.putMan(p); if (m) { this.setCtrl(m.p); return this.putback(m.p, m.L); }
    if (b.k === 'shot' && b.T - b.t < .6 && this.S[p.t].some(q => this.hd(q) < 3.4 && q.st.k === 'free')) { this.want = this.t + .7; return; }    // a touch early: he waits for it to come off
  }
  this.jump(p);
};
S.wantPut = function () {
  if (!this.want) return; const b = this.B, me = this.me(); if (this.t > this.want || !me || b.k !== 'shot' && b.k !== 'loose') { this.want = null; return; }
  const m = this.putMan(me); if (m) { this.setCtrl(m.p); this.putback(m.p, m.L); }
};

/* ---------- calling for a lob ---------- */
/* he goes up on his own with a hand in the air. Throw it before he starts coming down */
S.callOop = function (p) {
  const hx = this.hoop(p.t), a = Math.atan2(p.z, p.x - hx);
  this.set(p, 'up', 1.34, { g: .32, h: (.52 + .5 * this.q(p, 'ver')) * p.M.jump, x0: p.x, z0: p.z, x1: hx + Math.cos(a) * 1.05, z1: Math.sin(a) * 1.05 }); p.vx = p.vz = 0; p.f = Math.atan2(-p.z, hx - p.x); p.ai.task = null; this.e('callup', { p });
};
S.isUp = q => q.st.k === 'up' && q.st.t < .92;
S.tickUp = function (p) {
  const s = p.st, u = clamp((s.t - s.g) / (s.d - s.g)), m = ease(clamp(s.t / (s.d * .65))); p.x = lerp(s.x0, s.x1, m); p.z = lerp(s.z0, s.z1, m); p.y = s.t < s.g ? 0 : s.h * (1 - Math.abs(2 * u - 1) ** 2.4);
  if (s.t >= s.d) { p.y = 0; this.set(p, 'free', 0); }
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
