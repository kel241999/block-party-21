/* Makes the picture react: who gets jolted by what, dust off a hard stop, teammates slapping hands, and what a badge looks like when it goes off. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, ease } = BP.U, V = BP.View.prototype, lin = {}, col = h => lin[h] || (lin[h] = BP.lin(h));
/* a few of them picked up new ways to enjoy themselves */
for (const [n, k] of [['Century', 'chest'], ['Tiny', 'chest'], ['Earthquake', 'chest'], ['Wrecking Ball', 'chest'], ['Bolt', 'chest'], ['Full Throttle', 'chest'], ['Big Mouth', 'finger'], ['Viper', 'finger'], ['Crown', 'finger'], ['Last Call', 'finger'], ['Called It', 'finger'], ['Sticky', 'finger'], ['Zip Code', 'ice2'], ['Stretch', 'ice2'], ['Cruise Control', 'ice2'], ['Downpour', 'ice2']]) if (BP.STYLES[n]) BP.STYLES[n].cele.push(k);

const on0 = V.on;
V.on = function (e) {
  on0.call(this, e); const G = this.G, A = this.A; if (!G || !A.length || !e.p) return; const p = e.p, q = e.q, a = A[p.id], b = q && q.id !== undefined ? A[q.id] : null, down = (x, how) => { if (x && (x.st.k === 'fall' || x.st.k === 'shoved') && x.st.t < .1) x.st.how = how; };
  const push = (k, back) => { if (!a || !b) return; const x = q.x - p.x, z = q.z - p.z; b.jolt(x, z, k); if (back) a.jolt(-x, -z, back); };
  switch (e.k) {
    case 'body': push(.75, .4); break; case 'bump': push(1, .5); break; case 'screen': push(.4 + .8 * e.hit, .45); break; case 'stone': push(1.2, 0); break; case 'steal': push(-.55, 0); break; case 'yank': if (a) a.jolt(-Math.cos(p.f), -Math.sin(p.f), .5); break;
    case 'block': push(.9, .25); break; case 'snatch': push(.6, .3); break; case 'shield': push(.8, 0); break;
    case 'ankle': down(q, 'ankle'); break; case 'trapped': down(q, 'drop'); break; case 'shove': case 'bounce': case 'poster': down(q, 'hard'); break; case 'flop': down(p, 'hard'); break;
    case 'power': if (e.id === 'timber') for (const x of G.S[1 - p.t]) down(x, 'tree'); break; case 'quake': for (const x of G.S[1 - p.t]) down(x, 'drop'); break; case 'bolt': for (const x of G.S[1 - p.t]) down(x, 'hard'); break;
    case 'release': if (a && a.own && e.grade === 'green' && !p.st.ft && e.ty !== 'hk' && e.ty !== 'float') a.act('hold', 1.5, .50); break;                   // he knows
    case 'dunk': { const x = G.hoop(p.t); for (const r of G.S[1 - p.t]) if (r.st.k === 'free' && hyp(r.x - x, r.z) < 2.8) A[r.id].jolt(r.x - x, r.z, .8); break; }
    case 'score': if (!e.ft) this.five = { t: p.t, end: G.t + 2.4, had: new Set() }; break;
    case 'badge': this.badge(e, a); break;
  }
};
V.badge = function (e, a) {
  const p = e.p, c = col(BP.badgeCol(e.id)), t = e.tier, y = p.y + p.ht + .2, h = c.map(v => v * 1.3); if (!a) return; if (!(a.wk > 0)) { a.wc = c; a.wk = .5 + .16 * t; }
  this.wave(p.x, p.z, t ? c : [.8, .78, .72], 1.1 + .55 * t, .45); this.burst(p.x, y, p.z, 8 + 7 * t, t ? h : [.9, .88, .8], { v: 2.4 + t, up: 1.2 });
  if (t === 0) for (let i = 0; i < 5; i++) this.puff({ x: p.x + (Math.random() - .5) * .3, y, z: p.z + (Math.random() - .5) * .3, vy: .4, vx: (Math.random() - .5), vz: (Math.random() - .5), drag: 2, a: .1, b: .4, life: .6, c: [.8, .78, .74], al: .35, cell: 1, add: 0 });
  if (t >= 1) this.puff({ x: p.x, y, z: p.z, a: .2, b: .9 + .3 * t, life: .3, c: [1, 1, 1], al: 1.4, cell: 5 });
  if (t >= 2) for (let i = 0; i < 3; i++) { const u = Math.random() * 6.28, r = .7; this.bolt([p.x + Math.cos(u) * r, p.y + .1, p.z + Math.sin(u) * r], [p.x + Math.cos(u + 2) * .3, y, p.z + Math.sin(u + 2) * .3], h, .22); }
  if (t >= 3 || e.up) { this.bolt([p.x + .4, 8.5, p.z], [p.x, y, p.z], h, .38); this.bolt([p.x - .5, 8.5, p.z + .3], [p.x, y, p.z], [1.4, 1.3, 1], .26); this.kick(.22); }
  if (e.up) { this.wave(p.x, p.z, c, 4.6, .8); this.burst(p.x, y, p.z, 40, h, { v: 6, up: 2 }); this.hypeUp(.7); }
};

/* ---------- slapping hands ---------- */
const FREE = { free: 1, cele: 1 };
V.hands = function (dt) {
  const G = this.G, A = this.A, f = this.five;
  for (const a of A) if (a.dap) { const d = a.dap, o = d.o.p, p = a.p; d.t += dt; d.k = ease(clamp(d.t / .15)) * (1 - ease(clamp((d.t - .30) / .16))); const y = Math.min(p.ht, o.ht) * .98 + .06; d.at = [(p.x + o.x) / 2, y + (p.y + o.y) / 2, (p.z + o.z) / 2]; if (d.t > .46 || hyp(p.x - o.x, p.z - o.z) > 2.3 || !FREE[p.st.k] || G.holds(p)) a.dap = null; else if (d.lead && !d.hit && d.t > .17) { d.hit = 1; this.burst(...d.at, 10, [1, .92, .7], { v: 2.6 }); this.puff({ x: d.at[0], y: d.at[1], z: d.at[2], a: .1, b: .5, life: .16, c: [1, 1, 1], al: 1.2, cell: 5 }); a.jolt(p.x - o.x, p.z - o.z, .2); d.o.jolt(o.x - p.x, o.z - p.z, .2); this.sound && this.sound('slap'); } }
  if (!f || G.t > f.end || G.ph === 'gb') return; const S = G.S[f.t];
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const p = S[i], q = S[j], k = i * 9 + j, a = A[p.id], b = A[q.id], x = q.x - p.x, z = q.z - p.z, d = hyp(x, z); if (f.had.has(k) || !a || !b || a.dap || b.dap || a.hero || b.hero || d > 1.75 || d < .45 || !FREE[p.st.k] || !FREE[q.st.k] || p.y > .05 || q.y > .05 || G.holds(p) || G.holds(q)) continue;
    f.had.add(k); const side = (r, X, Z) => X * Math.sin(r.f) - Z * Math.cos(r.f) > 0 ? 1 : -1; a.dap = { t: 0, k: 0, o: b, side: side(p, x, z), lead: 1, at: [0, 1.8, 0] }; b.dap = { t: 0, k: 0, o: a, side: side(q, -x, -z), at: [0, 1.8, 0] }; a.acting = b.acting = null;
  }
};
const frame0 = V.frame;
V.frame = function (dt, al, o = {}) {
  const G = this.G; if (G && this.W && !o.pause && this.A.length && this.A[0].p) this.hands(dt * (this.rate || 1)); if (this.A.length) for (const a of this.A) if (a.dap) a.dap.eye = a.dap.o.head;
  frame0.call(this, dt, al, o); if (!G || o.pause) return;
  for (const a of this.A) {
    const p = a.p; if (!p) continue;
    if (a.sq) { a.sq = 0; const f = a.skid && a.skid.L < 0 ? a.feet[1] : a.feet[0]; this.dust(f[0], f[2], 5, .7); if (p.id === G.ctrl || Math.random() < .14) this.sound && this.sound('squeak'); }
    if (a.boom) { a.boom = 0; const c = col(BP.POWERS[p.c.pw].col); this.wave(p.x, p.z, c, 3.4, .5); this.dust(p.x, p.z, 16, 1.8); this.kick(.34); this.sound && this.sound('stone'); }
    if (a.thud) { if (a.thud > .55) this.dust(p.x, p.z, 4, a.thud); a.thud = 0; }
  }
};
})(window.BP);
