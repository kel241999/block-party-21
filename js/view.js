/* Turns the game into a picture: players, ball, camera, sparks, and what every power looks like. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, wrap, ease, TAU } = BP.U, K = BP.K, lin = BP.lin;
const hexL = {}; const col = h => hexL[h] || (hexL[h] = lin(h));

/* ---------- the sheet of little pictures sparks are made from, 8 x 8 ---------- */
function sheet() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), at = (i, f) => { x.save(); x.beginPath(); x.rect(i % 8 * 64, (i >> 3) * 64, 64, 64); x.clip(); x.translate(i % 8 * 64 + 32, (i >> 3) * 64 + 32); f(); x.restore(); }, G = (r, s) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); s.forEach(([a, k]) => g.addColorStop(a, `rgba(255,255,255,${k})`)); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); };
  at(0, () => G(30, [[0, 1], [.25, .62], [.6, .16], [1, 0]]));                                    // soft light
  at(1, () => { for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 3 + i * .9; x.save(); x.translate(Math.cos(a) * d, Math.sin(a) * d); G(15, [[0, .32], [.6, .16], [1, 0]]); x.restore(); } });   // smoke
  at(2, () => { x.scale(1, .16); G(30, [[0, 1], [.4, .7], [1, 0]]); });                            // streak
  at(3, () => { x.fillStyle = '#fff'; const g = x.createRadialGradient(0, 10, 0, 0, 8, 26); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -30); x.bezierCurveTo(8, -12, 20, -2, 16, 14); x.bezierCurveTo(12, 28, -12, 28, -16, 14); x.bezierCurveTo(-19, 2, -5, -8, 0, -30); x.fill(); });   // flame
  at(4, () => { x.strokeStyle = '#fff'; x.lineWidth = 3.4; x.beginPath(); x.arc(0, 0, 27, 0, TAU); x.stroke(); x.globalAlpha = .35; x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 25, 0, TAU); x.stroke(); });   // ring
  at(5, () => { for (const r of [0, 1.571]) { x.save(); x.rotate(r); x.scale(1, .07); G(31, [[0, 1], [.5, .5], [1, 0]]); x.restore(); } G(12, [[0, 1], [1, 0]]); });   // glint
  at(6, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-9, -12); x.lineTo(11, -7); x.lineTo(6, 13); x.lineTo(-12, 8); x.fill(); });   // chip
  at(7, () => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 20, 8, .3, 0, TAU); x.fill(); });   // leaf
  at(8, () => { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(-1.2, -30, 2.4, 60); });             // rain
  at(9, () => { x.fillStyle = '#fff'; x.font = '900 44px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Z', 0, 2); });
  at(10, () => { x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 9; i++) { let a = i / 9 * TAU, X = 0, Y = 0; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); for (let k = 0; k < 4; k++) { a += (Math.sin(i * 7 + k * 5)) * .5; X += Math.cos(a) * 8; Y += Math.sin(a) * 8; x.lineTo(X, Y); } x.stroke(); } });   // cracks
  at(11, () => { x.strokeStyle = '#fff'; for (let i = 0; i < 6; i++) { x.globalAlpha = .55 - i * .06; x.lineWidth = 3; x.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * 4.4 + i * 1.05, r = 3 + k / 40 * 26; x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); } });   // swirl
  at(12, () => { x.strokeStyle = '#fff'; x.lineWidth = 6; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(0, 0, 26, i * TAU / 4 + .17, (i + 1) * TAU / 4 - .17); x.stroke(); } x.beginPath(); x.arc(0, 0, 26, 0, TAU); x.fillStyle = 'rgba(255,255,255,.07)'; x.fill(); });   // your player
  at(13, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-20, -12); x.lineTo(20, -12); x.lineTo(0, 18); x.closePath(); x.fill(); });   // arrow
  at(14, () => { x.fillStyle = '#fff'; x.font = '900 30px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('#@!', 0, 0); });
  at(15, () => { x.fillStyle = '#fff'; x.fillRect(-14, -8, 28, 16); });                              // confetti
  at(16, () => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.7, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 32, 0, TAU); x.fill(); });   // disc
  at(17, () => { x.fillStyle = '#fff'; x.font = '900 34px Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('100', 0, 0); });
  at(19, () => { x.strokeStyle = '#fff'; x.lineWidth = 8; x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); x.moveTo(-17, -19); x.lineTo(17, -19); x.lineTo(-17, 19); x.lineTo(17, 19); x.stroke(); });   // Z
  at(18, () => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - 1.571, r = i % 2 ? 11 : 27; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });   // star
  return c;
}

class View {
  constructor(R) { this.R = R; this.A = []; this.Z = []; this.t = 0; this.side = 0; this.ang = 0; this.shake = 0; this.F = [0, 0]; this.ballAt = [0, 1, 0]; this.ballOff = [0, 0, 0]; this.spin = BP.mat.id(); this.net = [{ t: 9, k: 0 }, { t: 9, k: 0 }]; this.iron = [{ t: 9, k: 0 }, { t: 9, k: 0 }]; this.rate = 1; this.hype = 0; this.trail = []; this.still = []; this.cam = { eye: [-10, 5, 0], at: [0, 1, 0], fov: 1 }; this.fresh(); }
  /* everything the graphics chip can forget */
  fresh() { this.atlas = this.R.texture(sheet(), { clamp: 1 }); this.R.asphalt = this.R.makeAsphalt(); BP.fanTex = null; }
  clear() { for (const a of this.A) this.drop(a); this.A = []; if (this.refA) this.drop(this.refA); this.refA = null; this.Z = []; this.trail = []; }
  drop(a) { const gl = this.R.gl; this.R.free(a.m); gl.deleteTexture(a.tex); gl.deleteTexture(a.nm); for (const k of ['crown', 'hood']) if (a[k]) this.R.free(a[k]); }
  /* one player, ready to draw */
  actor(c, team, o = {}) {
    const L = Object.assign({}, c.look.ref || !c.r ? c.look : BP.dress(c, o.fit || BP.fitOf(c, BP.ui && BP.ui.cfg.fits), team), c.pw === 'crown' ? { crown: 1 } : 0, c.pw === 'hood' ? { hood: 1 } : 0), b = BP.makeBody(L, BP.metres(c.ht), o.hi), t = BP.paintBody(c, L, team, { S: o.S || .5, away: o.away }), a = new BP.Actor(c, b);
    a.m = this.R.mesh(b.geo); a.tex = this.R.texture(t.tex, { an: 4 }); a.nm = this.R.texture(t.nm, { raw: 1 }); if (b.crown) a.crown = this.R.mesh(b.crown); if (b.hood) a.hood = this.R.mesh(b.hood); b.geo = null; return a;
  }
  /* build a match a piece at a time so the page stays awake */
  async load(G, teams, venue, tick) {
    this.clear(); const n = G.P.length + 3; let i = 0; const step = async t => { tick && tick(++i / n, t); await new Promise(r => setTimeout(r)); };
    const clash = BP.clash(teams[0], teams[1]);
    BP.makeFans(this.R); await step('Calling the block'); this.world(venue, G.ref.d.strict === 0 && !G.ref.off); await step('Sweeping the court');
    for (const p of G.P) { const a = this.actor(p.c, teams[p.t], { away: clash && p.t === 1 }); a.p = p; this.A.push(a); await step(p.c.nick + ' is lacing up'); }
    if (!G.ref.off) { const rd = G.ref.d, rl = Object.assign({ ref: 1, whistle: 1 }, rd.look); this.refA = this.actor({ n: rd.n, nick: rd.n, num: 0, ht: rd.look.ht, look: rl, pw: '' }, teams[0]); await step(rd.n + ' found his whistle'); }
    this.G = G; this.first = 1; this.kit = teams.map((t, k) => clash && k ? t.c : t.a); this.snap();
  }
  world(id, nap) { if (this.W && this.W.id === id && this.W.nap === !!nap) return; BP.freeWorld(this.R, this.W); this.W = BP.makeWorld(this.R, id, null, { nap }); this.W.nap = !!nap; this.W.brick = this.brick(); }
  brick() { const n = [], p = [], u = [], c = [], i = [], B = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]; for (const [x, y, z] of B) { const s = p.length / 3, U = [y ? 1 : -z || 0, 0, x], a = z ? [1, 0, 0] : x ? [0, 0, 1] : [1, 0, 0], b = y ? [0, 0, 1] : [0, 1, 0]; for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push((x + a[0] * q + b[0] * w) * 1.5, (y + a[1] * q + b[1] * w) * .62, (z + a[2] * q + b[2] * w) * .75); n.push(x, y, z); u.push(q, w); c.push(255, 255, 255, 0); } i.push(s, s + 1, s + 2, s, s + 2, s + 3); } return { m: this.R.mesh({ p: new Float32Array(p), n: new Float32Array(n), u: new Float32Array(u), c: new Uint8Array(c), i: new Uint16Array(i) }), tint: [.36, .10, .055], mat: [.9, 0, .6, 6], nt: this.R.asphalt, two: 1 }; }
  snap() { for (const p of this.G.P) { p.ls = p.st; p.lt = p.st.t; p.lx = p.x; p.ly = p.y; p.lz = p.z; p.lf = p.f; } const b = this.G.B; b.lx = b.x; b.ly = b.y; b.lz = b.z; }

  /* ---------- sparks ---------- */
  puff(o) { if (this.Z.length < 620) this.Z.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, a: .2, b: .5, life: .5, t: 0, c: [1, 1, 1], al: 1, cell: 0, rot: Math.random() * TAU, vr: 0, add: 1, mode: 0, sx: 1 }, o)); }
  burst(x, y, z, n, c, o = {}) { const v = o.v || 4; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.random() * 2 - 1, q = Math.sqrt(1 - b * b), s = v * (.35 + Math.random() * .65); this.puff(Object.assign({ x, y, z, vx: Math.cos(a) * q * s, vy: b * s * (o.flat ? .2 : 1) + (o.up || 0), vz: Math.sin(a) * q * s, g: o.g ?? 7, drag: o.drag || 1.4, a: .07, b: .01, life: .35 + Math.random() * .4, c, al: 2.4, cell: 0 }, o.p)); } }
  dust(x, z, n = 6, k = 1, c = [.42, .38, .34]) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (.6 + Math.random()) * k; this.puff({ x, y: .08, z, vx: Math.cos(a) * s, vy: .3 + Math.random() * .4, vz: Math.sin(a) * s, drag: 3, a: .12 * k, b: .42 * k, life: .5 + Math.random() * .35, c, al: .34, cell: 1, add: 0, vr: 1 }); } }
  wave(x, z, c, R0 = 5, life = .6, y = .04) { for (const k of [1, .72]) this.puff({ x, y, z, a: .2, b: R0 * k, life: life * (1.2 - k * .2), c, al: 1.6 * k, cell: 4, mode: 1 }); }
  streak(a, b, c, w = .12, life = .3) { this.still.push({ pts: [a, b], c, w, life, t: 0 }); }
  bolt(a, b, c, life = .4) { const P = []; const n = 12; for (let i = 0; i <= n; i++) { const t = i / n, j = i % n ? .55 : 0; P.push([lerp(a[0], b[0], t) + (Math.random() - .5) * j, lerp(a[1], b[1], t) + (Math.random() - .5) * j, lerp(a[2], b[2], t) + (Math.random() - .5) * j]); } this.still.push({ pts: P, c, w: .10, life, t: 0, jag: 1 }); }
  kick(k) { this.shake = Math.min(1, Math.max(this.shake, k * (this.calm ? .3 : 1))); }

  /* ---------- what just happened ---------- */
  on(e) {
    if (this.G && this.A.length) this.react(e);
    const p = e.p, c = p && p.c && BP.POWERS[p.c.pw] ? col(BP.POWERS[p.c.pw].col) : [1, 1, 1], P2 = q => [q.x, 1.2 + q.y, q.z];
    switch (e.k) {
      case 'power': this.wave(p.x, p.z, c, 3.6, .7); this.burst(p.x, 1.2, p.z, 36, c, { v: 6, up: 1 }); this.kick(.35); this.flash = { t: 0, c }; this.zoom = { p, t: 0, d: .55 }; if (e.id === 'timber') { this.wave(p.x, p.z, [.5, .9, .3], 6, .8); this.dust(p.x, p.z, 26, 2.4); for (let i = 0; i < 30; i++) this.puff({ x: p.x, y: .6, z: p.z, vx: (Math.random() - .5) * 9, vy: 3 + Math.random() * 4, vz: (Math.random() - .5) * 9, g: 5, drag: 1.4, a: .09, b: .09, life: 1.4, c: [.10, .26, .06], al: 1, cell: 7, add: 0, vr: 6 }); this.kick(.8); } break;
      case 'fire': this.wave(p.x, p.z, [1, .45, .1], 3.2, .6); this.burst(p.x, 1.2, p.z, 40, [1, .42, .08], { v: 5, up: 2, g: -2 }); this.kick(.3); break;
      case 'douse': if (!e.end) for (let i = 0; i < 12; i++) this.puff({ x: p.x, y: 1.4, z: p.z, vx: (Math.random() - .5) * 2, vy: 1 + Math.random(), vz: (Math.random() - .5) * 2, drag: 1, a: .2, b: .8, life: .9, c: [.55, .55, .58], al: .4, cell: 1, add: 0 }); break;
      case 'blink': { const a = this.A[p.id]; if (a && a.bones) { const E = a.echo || (a.echo = []); a.wc = c; for (let i = 1; i < 5; i++) { const u = i / 5, b = Float32Array.from(a.bones); for (let k = 0; k < 18; k++) { b[k * 12 + 3] += (p.x - e.x0) * u; b[k * 12 + 11] += (p.z - e.z0) * u; } E.push({ b, t: .045 * (4 - i), x: 99, y: 0, z: 0, k: 1.15 }); } } }
        this.streak([e.x0, 1, e.z0], [p.x, 1, p.z], c, .5, .35); this.burst(e.x0, 1.1, e.z0, 18, c, { v: 2.4 }); this.burst(p.x, 1.1, p.z, 14, c, { v: 3 }); break;
      case 'portal': { const q = e.q; for (const o of [p, q]) { const y = 1.3 + (o === q && e.up ? 1.9 : 0) + o.y; for (let i = 0; i < 3; i++) this.puff({ x: o.x, y, z: o.z, a: .15, b: .75 + i * .15, life: .35 + i * .08, c, al: 2, cell: 4 }); this.burst(o.x, y, o.z, 12, c, { v: 3 }); } this.ballOff = [0, 0, 0]; break; }
      case 'theft': this.streak([e.x0, 1, e.z0], [p.x, 1, p.z], c, .4, .4); this.burst(p.x, 1.1, p.z, 24, c, { v: 5 }); this.kick(.25); break;
      case 'bolt': { const x = this.G.hoop(p.t); this.bolt([p.x, 1.2, p.z], [x, 3.1, 0], [.5, .85, 1.2], .5); this.bolt([p.x, 1.4, p.z], [x, 3.0, 0], [.8, .95, 1.3], .35); this.wave(p.x, p.z, c, 3, .5); this.flash = { t: 0, c: [.7, .9, 1] }; this.kick(.6); break; }
      case 'quake': { const x = this.G.hoop(p.t); this.wave(x, 0, [1, .5, .15], 12, 1); this.wave(x, 0, [1, .6, .3], 8, .7); for (let i = 0; i < 7; i++) this.puff({ x: x - Math.sign(x) * Math.random() * 6, y: .03, z: (Math.random() - .5) * 9, a: 1.2, b: 2, life: 2.6, c: [.03, .02, .02], al: .9, cell: 10, mode: 1, add: 0 }); this.dust(x, 0, 40, 3); this.kick(1); break; }
      case 'iron': { const n = this.iron[e.s > 0 ? 0 : 1], k = clamp(e.v / 8) * .045; if (n.k * Math.exp(-n.t * 7) < k) { n.t = 0; n.k = k; n.deep = 0; } if (e.v > 2.2) this.burst(e.x, e.y - .1, e.z, Math.min(9, 2 + e.v | 0), [1, .72, .35], { v: 1.6 + e.v * .25 }); break; }
      case 'glass': if (e.v > 1.5) this.puff({ x: e.x + e.s * .1, y: e.y, z: e.z, a: .1, b: .42, life: .2, c: [1, 1, 1], al: .8, cell: 4 }); break;
      case 'takeoff': if (e.kind !== 'lay' && e.style !== 'stretch') { const k = p.on || p.fire > 0 ? 1 : .55; this.wave(p.x, p.z, c.map(v => v * k), 1.5 + k, .45); for (let i = 0; i < 8 + 8 * k; i++) { const a = Math.random() * TAU, s = 1.2 + Math.random() * 1.8; this.puff({ x: p.x, y: .10, z: p.z, vx: Math.cos(a) * s, vy: .5 + Math.random(), vz: Math.sin(a) * s, drag: 3.4, a: .13, b: .52, life: .5 + Math.random() * .3, c, al: .34 * k, cell: 1, vr: 1.5 }); } } if (e.pts >= 6 && !this.sm) this.zoom = { p, t: 0, d: 1.25, w: .16, y: 2 }; break;                             // room to enjoy the good ones
      case 'yank': this.burst(e.at[0], e.at[1], e.at[2], 14, [1, .72, .2], { v: 4 }); this.kick(.2); break;
      case 'snatch': this.burst(p.x, p.y + 2.5, p.z, 22, [1, .95, .8], { v: 5 }); this.kick(.3); this.hypeUp(.8); break;
      case 'dome': this.burst(e.x, e.y, e.z, 20, [1, .9, .3], { v: 5 }); this.puff({ x: e.x, y: e.y, z: e.z, a: .2, b: 1.1, life: .28, c: [1, 1, 1], al: 2, cell: 5 }); this.kick(.3); this.hypeUp(1); this.slowmo(.4, .4); break;
      case 'nutmeg': this.dust(e.q.x, e.q.z, 8, 1.1); this.hypeUp(1); this.slowmo(.45, .4); break;
      case 'putgot': this.burst(this.G.B.x, 3, this.G.B.z, 14, [1, .85, .4], { v: 4 }); break;
      case 'callup': this.wave(p.x, p.z, [1, .8, .2], 1.6, .5); break;
      case 'gb': this.flash = { t: 0, c: [1, .8, .3] }; this.gw = this.gw || 0; this.gt = 0; break;
      case 'gbhit': this.wave(p.x, p.z, [1, .8, .25], 2 + e.n, .5); this.burst(p.x, 1.2 + p.y, p.z, 16 + e.n * 10, [1, .8, .25], { v: 3 + e.n }); break;
      case 'gbok': this.flash = { t: 0, c: [1, .85, .3] }; this.kick(.6); this.hypeUp(1); break;
      case 'gbfail': this.kick(.7); this.flash = { t: 0, c: [1, .15, .1] }; break;
      case 'dunk': { const x = this.G.hoop(p.t), n = this.iron[BP.half ? 0 : p.t]; n.t = 0; n.deep = 1; n.k = .10 + clamp((p.kg - 80) / 80) * .10; this.net[BP.half ? 0 : p.t].t = 0; this.net[BP.half ? 0 : p.t].k = 1; this.burst(x, 3, 0, p.fire > 0 || p.on ? 46 : 22, p.fire > 0 ? [1, .4, .08] : p.on ? c : [1, .9, .7], { v: 6 }); this.kick((e.kind === 'oop' || e.kind === 'put' || p.on ? .7 : .42) * (.75 + p.kg / 340)); this.hypeUp(e.kind === 'oop' || e.kind === 'put' ? 1 : .8); if (!this.fast) { this.slowmo(.62, .34); if (this.sm) this.sm.hit = e.pts > 4 || e.kind === 'oop' || e.kind === 'put' ? .085 : .06; } break; }
      case 'score': if (e.how !== 'dunk' && e.how !== 'oop' && e.how !== 'put') { this.net[BP.half ? 0 : p.t].t = 0; this.net[BP.half ? 0 : p.t].k = .7; if (e.green) this.burst(this.G.hoop(p.t), 3, 0, 20, [.2, 1, .45], { v: 3.4 }); } this.hypeUp(e.half ? 1 : e.val > 1 ? .7 : .45); if (e.half) this.kick(.3); break;
      case 'block': { const b = p.st.hit || this.G.B; this.burst(b.x, b.y, b.z, 26, [1, .95, .8], { v: 7 }); this.puff({ x: b.x, y: b.y, z: b.z, a: .3, b: 1.6, life: .3, c: [1, 1, 1], al: 2, cell: 5 }); this.kick(e.hard ? .55 : .3); this.hypeUp(.8); this.slowmo(.35, .4); break; }
      case 'steal': this.burst(p.x, 1, p.z, 8, [1, 1, 1], { v: 3 }); this.hypeUp(.4); break;
      case 'ankle': this.dust(e.q.x, e.q.z, 12, 1.5); this.hypeUp(.9); this.slowmo(.5, .4); break;
      case 'poster': this.hypeUp(1); break;
      case 'shook': this.dust(e.q.x, e.q.z, 6); break;
      case 'shove': case 'bounce': this.dust(e.q.x, e.q.z, 10, 1.4); this.burst(e.q.x, 1.2, e.q.z, 12, c, { v: 5 }); this.kick(.4); break;
      case 'stone': this.dust((p.x + e.q.x) / 2, (p.z + e.q.z) / 2, 14, 1.5, [.5, .48, .44]); for (let i = 0; i < 12; i++) this.puff({ x: (p.x + e.q.x) / 2, y: 1.2, z: (p.z + e.q.z) / 2, vx: (Math.random() - .5) * 6, vy: 2 + Math.random() * 3, vz: (Math.random() - .5) * 6, g: 13, a: .05, b: .05, life: .7, c: [.4, .39, .36], al: 1, cell: 6, add: 0, vr: 9 }); this.kick(.4); break;
      case 'stoned': this.dust(p.x, p.z, 14, 1.3, [.5, .48, .44]); this.kick(.2); break;
      case 'shield': this.pop = { p, t: 0 }; this.burst(p.x, 1.2, p.z, 20, [1, .8, .2], { v: 5 }); break;
      case 'flop': this.puff({ x: p.x, y: 2.2, z: p.z, vy: .8, a: .3, b: .7, life: 1.3, c: [1, .75, .15], al: 2, cell: 18, vr: 2 }); this.burst(p.x, 1.4, p.z, 26, [1, .8, .3], { v: 5 }); break;
      case 'brick': this.burst(this.G.B.x, 3, 0, 16, [.35, .10, .05], { v: 4, p: { add: 0, cell: 6, a: .06, b: .06, al: 1 } }); break;
      case 'floor': if (e.v > 5) this.puff({ x: e.x, y: .03, z: e.z, a: .08, b: .34, life: .25, c: [.6, .55, .5], al: .3, cell: 4, mode: 1, add: 0 }); break;
      case 'called': { const x = this.G.hoop(p.t); this.wave(x, 0, [1, .8, .3], 3, .6, 3.1); this.burst(x, 3, 0, 40, [1, .85, .4], { v: 6 }); this.hypeUp(1); this.kick(.3); break; }
      case 'trapped': for (let i = 0; i < 3; i++) this.puff({ x: e.q.x, y: .035 + i * .004, z: e.q.z, a: .3, b: 1.1 - i * .2, life: .9, c: [.05 + i * .06, .03 + i * .04, .02], al: .9, cell: 16, mode: 1, add: 0, rot: 0 }); this.dust(e.q.x, e.q.z, 16, 1.6); this.kick(.3); this.hypeUp(.8); this.slowmo(.35, .45); break;
      case 'glued': for (let i = 0; i < 10; i++) { const a = Math.random() * TAU; this.puff({ x: e.q.x + Math.cos(a) * .3, y: .04, z: e.q.z + Math.sin(a) * .3, a: .2, b: .5, life: 1.1, c, al: .55, cell: 1, mode: 1, add: 0 }); } this.burst(e.q.x, .2, e.q.z, 10, c, { v: 1.6 }); break;
      case 'doze': for (let i = 0; i < 4; i++) this.puff({ x: e.q.x, y: 2 + i * .12, z: e.q.z, vx: (Math.random() - .5) * .4, vy: .5, vz: (Math.random() - .5) * .4, a: .14, b: .34, life: 1.5, c, al: 1.4, cell: 19, rot: (Math.random() - .5) * .5 }); this.hypeUp(.8); break;
      case 'stepover': this.wave(p.x, p.z, c, 2.4, .5); this.hypeUp(1); this.slowmo(.4, .45); break;
      case 'denied': this.burst(e.q.x, 1.6 + e.q.y, e.q.z, 24, [1, .3, .2], { v: 5 }); this.wave(p.x, p.z, c, 3, .5); break;
      case 'judged': for (const x of [-.7, 0, .7]) this.puff({ x: this.G.hoop(p.t) - Math.sign(this.G.hoop(p.t)) * .3, y: 4.6, z: x, vy: .25, a: .22, b: .34, life: 1.2, c: [1, .85, .3], al: 1.6, cell: 18 }); if (e.n >= 48) { this.flash = { t: 0, c: [1, .85, .3] }; this.hypeUp(1); } break;
      case 'hot': this.wave(p.x, p.z, [.5, .75, 1.2], 1.3, .4); break;
      case 'rage': this.wave(p.x, p.z, c, 1.4 + e.n * .25, .45); this.burst(p.x, 1.2 + p.y, p.z, 12 + e.n * 4, c, { v: 4 }); break;
      case 'over': for (let i = 0; i < 160; i++) this.puff({ x: (Math.random() - .5) * 22, y: 6 + Math.random() * 7, z: (Math.random() - .5) * 14, vx: (Math.random() - .5) * 2, vy: -.6, vz: (Math.random() - .5) * 2, g: .5, drag: .8, a: .07, b: .07, life: 6 + Math.random() * 3, c: col(['#ff4b3e', '#ffcf3f', '#35d6d0', '#fff4e6', '#c07bff'][i % 5]).map(v => v * 1.5), al: 1, cell: 15, add: 0, vr: 5 * (Math.random() - .5) }); this.hypeUp(1); break;
    }
  }
  /* who feels like doing what about it */
  react(e) {
    const G = this.G, p = e.p, A = q => q && this.A[q.id], pick = (q, first = .55) => { const L = BP.styleOf(q.c).cele; return Math.random() < first ? L[0] : L[1 + Math.floor(Math.random() * (L.length - 1))]; }, do_ = (q, k, late, d) => { const a = A(q); if (a && a.own) a.act(k, d, late); };
    if (e.k === 'score') {
      const dunk = e.how === 'dunk' || e.how === 'oop' || e.how === 'put', big = dunk || e.val > 1 || e.green || p.fire > 0; if (big || Math.random() < .4) do_(p, pick(p), dunk ? .75 : .30); for (const q of G.S[p.t]) if (q !== p) { if (q === e.by) do_(q, Math.random() < .5 ? 'thanks' : pick(q, .3), .35, 1.3); else if (big && Math.random() < .6) do_(q, Math.random() < .5 ? 'clap' : pick(q, .3), .4 + Math.random() * .4, 1.5); }
      const v = G.S[1 - p.t]; if (dunk || e.half) for (const q of v) if (q.id !== G.ctrl && Math.random() < .35) do_(q, ['slump', 'why', 'ohno'][Math.random() * 3 | 0], .5, 1.3);
    } else if (e.k === 'block') { const L = BP.styleOf(p.c).cele, k = L.includes('wag') ? 'wag' : L.find(c => ['small', 'roar', 'flex', 'bye', 'hush', 'ring'].includes(c)) || pick(p); setTimeout(() => { if (this.G === G) do_(p, k, .1, 1.6); }, 520); }
    else if (e.k === 'badpass') { if (p.id !== G.ctrl || Math.random() < .6) do_(p, 'ohno', .2, 1.1); }
    else if (e.k === 'miss') { if (e.sure && Math.random() < .7) do_(p, ['slump', 'why', 'ohno'][Math.random() * 3 | 0], .15, 1); }
    else if (e.k === 'ankle' || e.k === 'steal') { for (const q of G.S[p.t]) if (q !== p && Math.random() < .3) do_(q, 'score', .1, 1); }
    else if (e.k === 'fire') do_(p, pick(p, .8), .05);
  }
  hypeUp(k) { this.hype = Math.max(this.hype, k); }
  slowmo(d, r) { if (this.calm) return; this.sm = { t: 0, d, r }; }

  /* the game can turn a man round in one tick to go up for a block. You see him turn */
  facing(a, f, cut, dt) { const d = a.fr === undefined || cut ? 0 : wrap(a.fr - f); a.fr = f; if (cut) a.fo = 0; a.fo = wrap((a.fo || 0) + (Math.abs(d) > .30 ? d : 0)) * Math.exp(-dt * 17); return f + a.fo; }
  /* ---------- one picture ---------- */
  frame(dt, al, o = {}) {
    const R = this.R, G = this.G, W = this.W; if (!G || !W) return; this.t += dt; const L = (a, b) => lerp(a, b, al), b = G.B, B = [], D = [], bub = [];
    if (this.sm) { this.sm.t += dt; if (this.sm.t > this.sm.d) this.sm = null; } { const f = this.calm || G.gb ? null : G.P.find(p => p.st.k === 'fin' && p.st.pts >= 5 && !p.st.done && p.st.kind !== 'lay' && p.st.kind !== 'put'); let want = this.sm ? lerp(this.sm.r, 1, ease(clamp((this.sm.t / this.sm.d - .6) / .4))) : 1; if (f) { const w = clamp((f.st.t - f.st.g) / (f.st.D - f.st.g)); want = Math.min(want, 1 - (f.st.pts > 8 ? .50 : .38) * Math.sin(clamp((w - .10) / .76) * Math.PI) ** 1.2); }          // time stretches at the top of a good one and snaps back for the slam
      this.rate = this.sm && this.sm.t < (this.sm.hit || 0) ? .03 : lerp(this.rate > .04 ? this.rate || 1 : want, want, 1 - Math.exp(-dt * 24)); } const gb = G.gb, sdt = dt * this.rate * (o.pause || gb ? 0 : 1); this.gw = clamp((this.gw || 0) + dt * (gb ? 2.4 : -3)); if (gb) { this.gp = gb.p; this.gt = (this.gt || 0) + dt; }
    let held = null, slow = 0; const camF = this.cam; const ph = G.ph;
    const bs = b.lx !== undefined && hyp(b.x - b.lx, b.z - b.lz) < 1.5 ? [L(b.lx, b.x), L(b.ly, b.y), L(b.lz, b.z)] : [b.x, b.y, b.z], look = b.k === 'held' ? null : bs, hx = G.hoop(G.poss), rimAt = t => [G.hoop(t) - BP.dirOf(t) * .24, 3.06, 0];
    for (const a of this.A) {
      const p = a.p, jump = p.lx === undefined || hyp(p.x - p.lx, p.z - p.lz) > 1.2, x = jump ? p.x : L(p.lx, p.x), z = jump ? p.z : L(p.lz, p.z), y = jump ? p.y : L(p.ly, p.y), f = this.facing(a, jump ? p.f : p.lf + wrap(p.f - p.lf) * al, jump, sdt), on = p.on && p.on.id, holds = G.holds(p), H = b.p, def = G.poss !== p.t && ph === 'live';
      const tz = p.M.size || 1; a.size = this.first ? tz : lerp(a.size, on === 'tall' ? 1.2 : tz, 1 - Math.exp(-dt * 7)); a.long = p.M.long ? 16 : 1; a.rub = lerp(a.rub, p.M.long && !G.down(p) ? 1 : 0, 1 - Math.exp(-dt * 9)); a.leg = p.M.leg || a.leg > .01 ? lerp(a.leg, G.down(p) ? 0 : p.M.leg || 0, 1 - Math.exp(-dt * 13)) : 0; const near = H && def ? hyp(H.x - x, H.z - z) : 9;
      let reach = null; if (p.st.k === 'steal' && H && near < 1.4 + p.M.reach) reach = this.ballAt.slice(); else if (p.M.long && !holds && !G.down(p) && (b.k === 'loose' || b.k === 'shot' && (b.hit || b.by.t !== p.t && p.st.k === 'jump')) && Math.hypot(b.x - x, b.y - y - 1.6, b.z - z) < 6.2) reach = bs; else if (p.M.long && p.st.k === 'jump' && H && H.t !== p.t && (H.st.k === 'shoot' || H.st.k === 'fin') && near < 5.4) reach = this.ballAt.slice();
      const fin = p.st.k === 'fin' ? p.st.a : 0, hp = G.hoop(p.t);
      const hold2 = holds && p.st.k === 'free' && ph === 'live' && p.run <= 1.05 && (p.c.pos === 'C' || p.c.pos === 'PF' || p.n.str > .74) && !p.M.leg, dr = hyp(p.x - hp, p.z), mate = !holds && G.poss === p.t, gu = hold2 || mate ? G.near(x, z, 1 - p.t) : null, shut = hold2 && dr < 5.4 && dr > 1 && gu.d < 1.75 && hyp(gu.p.x - hp, gu.p.z) < dr + .15;
      let ft = 0; if (shut) { ft = wrap(Math.atan2(p.z, p.x - hp) - f); a.postT = .35; } else if ((a.postT = (a.postT || 0) - sdt) > 0 && hold2) ft = wrap(Math.atan2(p.z, p.x - hp) - f); a.turn = a.turn || 0; if (ft - a.turn > Math.PI) ft -= TAU; else if (ft - a.turn < -Math.PI) ft += TAU; a.turn += (ft - a.turn) * (1 - Math.exp(-Math.max(sdt, 1e-4) * (ft ? 7 : 13))); if (Math.abs(a.turn) > TAU) a.turn -= Math.sign(a.turn) * TAU; if (jump) a.turn = 0;   // backing him down
      const la = holds ? (ph === 'live' ? [hx, 2.6, 0] : null) : b.k === 'held' && H ? [H.x, 1.45, H.z] : bs;
      const clock = p.st.t; if (al < 1) p.st.t = Math.max(p.st.land || 0, p.st.rel || 0, p.ls === p.st ? L(p.lt, clock) : clock - BP.K.DT * (1 - al), 0);          // his pose moves between the ticks too, not just his feet. Slow motion and fast screens need it
      a.update({ x, y, z, f: f + a.turn, post: ft !== 0 && hold2, target: b.k === 'pass' && b.to === p, air: (b.k === 'shot' || b.k === 'loose' && b.reb) && ph === 'live', rimD: b.k === 'shot' || b.k === 'loose' ? hyp(p.x - (b.x > 0 ? BP.K.HX : -BP.K.HX), p.z) : dr, homeD: hyp(p.x + hp, p.z), poss: mate && ph === 'live', open: gu ? gu.d > 2.1 : false, wide: gu ? gu.d > 3 : false, vx: p.vx, vz: p.vz, vy: p.vy, st: p.st, holds, hand: p.hand, def, near, live: ph === 'live' || ph === 'check' || ph === 'call' && p.st.k !== 'free', look: la, rim: p.st.k === 'fin' ? [hp + Math.cos(fin) * .232, 3.06, Math.sin(fin) * .232] : rimAt(p.t), hoop: [hp, 0], id: p.id, reach, tight: holds && G.near(x, z, 1 - p.t).d < 1.9, reb: b.k === 'loose' || b.k === 'shot', fly: on === 'fly' && p.st.k === 'jump' }, Math.max(sdt * p.ts, 1e-4)); p.st.t = clock;
      if (a.hit) { a.hit = 0; if (holds) this.sound && this.sound('bounce', { x, z, v: 1 }); }
      if (holds) held = a;
      /* skin deep */
      const it = { m: a.m, tex: a.tex, nm: a.nm, bones: a.bones, sway: [a.sw[0], a.sw[1], 0, a.b.s], sweat: clamp(.18 + (1 - p.stam) * .6 + G.t / 420), extra: [] }; let rim = null;
      if (p.fire > 0) { const k = .8 + .3 * Math.sin(this.t * 21 + p.id); rim = [1, .30, .04, .62 * k]; const up = p.st.k === 'fin' && !p.st.done; if (up) rim[3] *= .5; if (!o.pause) for (let i = 0; i < (up ? 1 : 2); i++) { const j = Math.random() < .5 ? a.hL : a.hR, q = Math.random() < .5 && j ? j : [x + (Math.random() - .5) * .5, y + .3 + Math.random() * 1.6, z + (Math.random() - .5) * .5]; this.puff({ x: q[0], y: q[1], z: q[2], vx: p.vx * .3, vy: 1.2 + Math.random() * 1.4, vz: p.vz * .3, a: .17, b: .02, life: .3 + Math.random() * .2, c: [1.1, .30 + Math.random() * .16, .04], al: up ? .4 : .62, cell: 3, rot: (Math.random() - .5) * .7 }); } }
      if (on) { const c = col(BP.POWERS[on].col); rim = rim || [c[0], c[1], c[2], (on === 'big' ? .24 : .46) + .12 * Math.sin(this.t * 8)]; this.aura(a, p, on, c, x, y, z, it, bub, D, o.pause ? 0 : sdt); if (on === 'slow') slow = 1; }
      for (const q of G.S[p.t]) if (q !== p && q.on && ['brk', 'crown', 'rain'].includes(q.on.id)) { const c = col(BP.POWERS[q.on.id].col); rim = rim || [c[0], c[1], c[2], .55]; if (q.on.id === 'brk' && hyp(p.vx, p.vz) > 4 && !o.pause) this.speed(a, c); }
      if (p.st.k === 'stone') { a.gray = lerp(a.gray || 0, 1, 1 - Math.exp(-dt * 16)); rim = null; } else a.gray = lerp(a.gray || 0, 0, 1 - Math.exp(-dt * 8)); if (a.gray > .02) it.stone = a.gray;
      if (p.st.daze && !o.pause) for (let i = 0; i < 3; i++) { const u = this.t * 5 + i * 2.1; this.puff({ x: x + Math.cos(u) * .24, y: y + p.ht + .10 + Math.sin(u * 2) * .03, z: z + Math.sin(u) * .24, a: .07, b: .07, life: .001, c: [1, .85, .2], al: 1.8, cell: 5, rot: u }); }                    // seeing stars
      if (gb && gb.p === p || p.gold) rim = [1, .60, .08, .5 + .15 * Math.sin(this.t * 9)];
      const wk = this.wake(a, p, x, y, z, o.pause ? 0 : sdt); if (wk > .02 && !rim) { const c = a.wc; rim = [c[0], c[1], c[2], (p.st.k === 'fin' ? .24 : .42) * wk]; }
      if (rim) it.rim = rim;
      { const e = this.cam.eye, d = Math.hypot(e[0] - x, e[2] - z), n = ph !== 'over' && !gb && !holds && p.id !== G.ctrl ? clamp((4.4 - d) / 1.5) * .72 : 0; a.near = lerp(a.near || 0, n, 1 - Math.exp(-dt * 9)); if (a.near > .03 && !(it.ghost > a.near)) { it.ghost = a.near; it.keep = 1; } }      // somebody right in front of the lens: see through him
      B.push(it);
    }
    /* the ref */
    if (this.refA) { const r = G.ref, a = this.refA, nap = !r.d.strict, k = r.st.k, S = nap ? (k === 'wake' ? { k: 'blow', t: r.st.t, d: 3 } : { k: 'nap', t: 0, d: 1 }) : k === 'blow' ? { k: 'blow', t: r.st.t, d: 3 } : { k: 'idle', t: 0, d: 1 }; a.rx = a.rx === undefined || this.first ? r.x : lerp(a.rx, r.x, 1 - Math.exp(-dt * 14)); a.update({ x: a.rx, y: 0, z: r.z, f: r.f, vx: r.v, vz: 0, st: S, holds: 0, look: bs, phone: r.d.look.phone, id: 1 }, Math.max(sdt, 1e-4)); B.push({ m: a.m, tex: a.tex, nm: a.nm, bones: a.bones, sway: [a.sw[0], a.sw[1], 0, a.b.s], sweat: .2 }); if (nap && k !== 'wake' && !o.pause && Math.random() < dt * 1.1) this.puff({ x: a.rx + .1, y: 1.35, z: r.z, vx: .25, vy: .5, a: .10, b: .26, life: 2, c: [.9, .95, 1], al: .8, cell: 9, rot: 0, add: 0 }); if (G.P.some(p => p.M.blind)) this.puff({ x: a.rx, y: 2.05, z: r.z, a: .14, b: .14, life: .02, c: [1, .1, .1], al: 1.4, cell: 5, rot: this.t * 3 }); }
    /* the ball: in somebody's hands, or on its own */
    const want = held ? held.ball : bs, id = held ? held.p.id : b.k; if (this.ballOwn !== id) { this.ballOwn = id; const d = [this.ballAt[0] - want[0], this.ballAt[1] - want[1], this.ballAt[2] - want[2]]; this.ballOff = Math.hypot(...d) < (held && held.p.M.mag ? 4 : 1.7) ? d : [0, 0, 0]; } const fade = Math.exp(-dt * 17); this.ballOff = this.ballOff.map(v => v * fade); const old = this.ballAt, at = this.ballAt = [want[0] + this.ballOff[0], want[1] + this.ballOff[1], want[2] + this.ballOff[2]];
    if (b.y > -5 || held) { const M = this.roll(at, old, dt, held), brick = b.brick && b.k === 'shot'; D.push(Object.assign({ M }, brick ? W.brick : W.ball)); }
    this.ballTrail(b, at, dt, o.pause);
    this.hoops(D, sdt);
    for (let t = 0; t < 2; t++) { if (this.cam.back === (t ? -1 : 1)) continue; const n = this.net[t]; n.t += sdt; const e = Math.exp(-n.t * 3.4) * n.k, M = BP.mat.id(), s = Math.sin(n.t * 17); M[5] = 1 + e * .5 * Math.max(0, Math.cos(n.t * 9)) - e * .22 * Math.max(0, -Math.cos(n.t * 9)); M[4] = -e * .34 * s; M[6] = -e * .2 * Math.cos(n.t * 13); M[0] = M[10] = 1 - e * .1 + (n.t < .12 ? .08 : 0); M[12] = G.hoop(t); M[13] = 3.05 - this.iron[t].a * .381; D.push(Object.assign({ M }, W.net)); }
    if (W.train) { const T = (this.t + 16) % 38; if (T < 8.5) { const M = BP.mat.id(); M[12] = -120 + T * 25; for (const s of W.train) D.push(Object.assign({ M, cast: 0 }, s)); if (!this.rumble) { this.rumble = 1; this.sound && this.sound('train'); } } else this.rumble = 0; }
    this.marks(G, o); this.move(sdt, dt, b, at, o);
    R.fx.cold = lerp(R.fx.cold, gb ? .45 : slow, 1 - Math.exp(-dt * 7)); R.fx.hit = this.flash ? Math.max(0, 1 - this.flash.t * 3) * (this.calm ? 0 : 1) : 0; if (this.flash) { this.flash.t += dt; if (this.flash.t > .4) this.flash = null; }
    this.hype = Math.max(0, this.hype - dt * .42); W.hype = lerp(W.hype || 0, this.hype, 1 - Math.exp(-dt * 5));
    /* shade under every foot */
    const F = R.feet || (R.feet = new Float32Array(48)); F.fill(0); let k = 0; for (const a of this.A.concat(this.refA || [])) { if (k > 11) break; const u = a.feet, y = Math.min(u[0][1], u[1][1]) - .08; F.set([(u[0][0] + u[1][0]) / 2, Math.max(0, y), (u[0][2] + u[1][2]) / 2, 1], k++ * 4); }
    R.begin(this.cam, W.env); if (W.env.wet) this.rainfall(dt, o.pause); else if (W.env.snow) this.snowfall(dt, o.pause); this.sparks(sdt || (o.pause ? 0 : 0)); R.draw(W, D, B); R.finish(this.atlas, bub); this.first = 0;
  }
  /* the rims: they give when something hits them, then spring back */
  hoops(D, dt) {
    for (const t of [0, 1]) {
      const n = this.iron[t], s = t ? -1 : 1; n.t += dt; if (this.cam.back === s) { n.a = 0; continue; }                          // that whole end is behind the camera
      const a = n.a = n.k * Math.exp(-n.t * (n.deep ? 4.2 : 7)) * Math.cos(n.t * (n.deep ? 21 : 46)), c = Math.cos(a), q = Math.sin(a);
      D.push(Object.assign({ M: new Float32Array([c * s, q, 0, 0, -q * s, c, 0, 0, 0, 0, s, 0, s * (BP.K.HX + .381 - .381 * c), 3.05 - .381 * q, 0, 1]) }, this.W.ring));
    }
  }
  roll(at, old, dt, held) {
    const dx = at[0] - old[0], dz = at[2] - old[2], v = Math.hypot(dx, dz), S = this.spin, r = .119; let ax = 0, az = 0, w = 0; if (held) { w = dt * 5; const f = held.p.f; ax = -Math.sin(f); az = Math.cos(f); } else if (v > 1e-4) { w = v / r * .35; const b = this.G.B.k === 'shot' ? -1 : 1; ax = dz / v * b; az = -dx / v * b; }
    if (w) { const c = Math.cos(w), s = Math.sin(w), t = 1 - c, m = [t * ax * ax + c, s * az, t * ax * az, 0, -s * az, c, s * ax, 0, t * ax * az, -s * ax, t * az * az + c, 0, 0, 0, 0, 1]; this.spin = BP.mat.mul(new Float32Array(m), S); } const M = Float32Array.from(this.spin); for (let i = 0; i < 11; i++) if (i % 4 !== 3) M[i] *= r; M[12] = at[0]; M[13] = at[1]; M[14] = at[2]; return M;
  }
  ballTrail(b, at, dt, pause) {
    const hot = b.fire || b.gb || b.by && b.by.fire > 0, green = b.grade === 'green', fly = b.k === 'shot' || b.k === 'lob' && !b.por || b.k === 'pass'; if (fly) { this.trail.push([at[0], at[1], at[2]]); if (this.trail.length > 16) this.trail.shift(); if (hot && !pause) this.puff({ x: at[0], y: at[1], z: at[2], vy: .5, a: .22, b: .03, life: .36, c: [1.2, .36, .05], al: .75, cell: 3, rot: Math.random() * 6 }); } else if (this.trail.length) this.trail.shift();
    if (this.trail.length > 2) { const c = hot ? [1.4, .45, .08] : green ? [.12, 1, .35] : b.k === 'lob' ? [1, .85, .3] : [.55, .6, .7], n = this.trail.length; this.tr = { P: this.trail.map((p, i) => [p[0], p[1], p[2], .085 * (i + 1) / n, (hot || green ? .7 : .22) * (i + 1) / n]), c }; } else this.tr = null;
  }
  /* His color comes off him in the air on a dunk, and on every dribble move while his power is on: a blur of where he just was, light off his hands and feet, and dust */
  wake(a, p, x, y, z, dt) {
    const s = p.st, hot = p.on || p.fire > 0, fin = s.k === 'fin' && s.style !== 'stretch' && !(s.t < s.walk) && (s.kind !== 'lay' || hot) && !(s.done && (!s.slam || s.t - s.land > .10)), calm = this.calm ? .5 : 1;
    const go = fin && !s.done ? 1 - clamp((s.t / s.D - .70) / .22) : 0, k = (fin ? (hot ? .95 : .5) * (s.kind === 'lay' ? .75 : 1) * go : hot && s.k === 'move' ? 1 : hot && s.k === 'jump' && p.on ? .55 : 0) * calm; if (k > 0) a.wc = col(p.on || !(p.fire > 0) ? BP.POWERS[p.c.pw].col : '#ff6a14'); a.wk = k > 0 ? k : Math.max(0, (a.wk || 0) - dt * 7);
    const E = a.echo || (a.echo = []), old = a.old || (a.old = []), W = a.rib || (a.rib = [[], [], [], []]), c = a.wc, life = .40; if (!c || !(a.wk > 0) && !E.length && !W[0].length) return 0;
    for (const e of E) e.t += dt; while (E.length && E[0].t >= life) old.push(E.shift());
    const l = E[E.length - 1]; if (a.wk > .05 && dt && (!l || hyp(x - l.x, y - l.y, z - l.z) > (fin ? .52 : this.R.fine ? .30 : .55))) { const e = old.pop() || { b: new Float32Array(216) }; e.b.set(a.bones); e.t = 0; e.x = x; e.y = y; e.z = z; e.k = a.wk; E.push(e); if (E.length > (this.R.fine ? 7 : 4)) old.push(E.shift()); }
    for (const e of E) { const u = 1 - e.t / life; if (e.t > .02) this.R.echo(a.m, e.b, c, e.k * u * u * (fin ? .46 : .70)); }
    [a.hL, a.hR, a.feet[0], a.feet[1]].forEach((q, i) => { const L = W[i]; for (const e of L) e[3] += dt; while (L.length && L[0][3] > .30) L.shift(); if (a.wk > .05 && dt && q) { const m = L[L.length - 1]; if (m && hyp(m[0] - q[0], m[1] - q[1], m[2] - q[2]) > 1.6) L.length = 0; L.push([q[0], q[1], q[2], 0, a.wk]); } if (L.length > 2) { const n = L.length, w = i < 2 ? .055 : .075; this.still.push({ raw: L.map((e, j) => { const u = (j + 1) / n * (1 - e[3] / .30); return [e[0], e[1], e[2], w * (.25 + .75 * u), u * e[4] * .85]; }), c, life: .001, t: 0 }); } });
    if (a.wk > .05 && dt) {
      const r = () => Math.random() - .5, v = fin ? Math.random() < .4 ? 1 : 0 : this.R.fine ? 2 : 1; for (let i = 0; i < v; i++) this.puff({ x: x + r() * .5, y: y + .2 + Math.random() * 1.5, z: z + r() * .5, vx: r() * .6, vy: r() * .5, vz: r() * .6, drag: 2, a: .10, b: .40, life: .34 + Math.random() * .25, c, al: .32 * a.wk, cell: 1, vr: 1.4 });
      if (Math.random() < .7) this.puff({ x: x + r() * .6, y: y + Math.random() * 1.8, z: z + r() * .6, vy: .3, g: 1.2, drag: 1, a: .045, b: .012, life: .45 + Math.random() * .3, c, al: 2 * a.wk, cell: 0 });
      this.puff({ x, y: .025, z, a: .95, b: .95, life: .001, c, al: .30 * a.wk, cell: 0, mode: 1 });                          // it lights up the floor under him
    }
    return a.wk;
  }
  speed(a, c) { for (const i of [0, 1]) { const f = a.feet[i]; this.puff({ x: f[0], y: f[1] + .1, z: f[2], a: .12, b: .02, life: .25, c, al: .8, cell: 0 }); } }
  aura(a, p, on, c, x, y, z, it, bub, D, dt) {
    const t = this.t, G = this.G, ch = r => Math.random() < r * dt, ends = clamp((p.on.d - p.on.t) / .5) * clamp(p.on.t / .25), v = hyp(p.vx, p.vz);
    const orbit = (n, r, h, w, sp, al = 1) => { for (let k = 0; k < n; k++) { const P = []; for (let i = 0; i < 14; i++) { const q = i / 13, u = t * sp + k / n * TAU + q * 2.2; P.push([x + Math.cos(u) * r, y + h + Math.sin(u * 1.3 + k) * .2 + q * .1, z + Math.sin(u) * r, w * q, q * al * ends]); } this.still.push({ raw: P, c, life: .001, t: 0 }); } };
    if (ch(16)) this.puff({ x: x + (Math.random() - .5) * .8, y: y + Math.random() * 1.2, z: z + (Math.random() - .5) * .8, vy: 1 + Math.random(), a: .055, b: .01, life: .6, c, al: 2, cell: 0 });
    switch (on) {
      case 'fly': if (y > .15) { for (let i = 0; i < 2; i++) this.puff({ x: x + (Math.random() - .5) * .5, y: y + .1, z: z + (Math.random() - .5) * .5, vy: -.6, drag: 1, a: .10, b: .34, life: .45, c: [.8, .76, .74], al: .16, cell: 1, add: 0 }); orbit(2, .5, .7, .05, 9); } break;
      case 'arms': orbit(1, .55, 1.3, .03, 4, .7); if (a.wR > .5 && this.G.B.p !== p && ch(30)) this.puff({ x: a.hR[0], y: a.hR[1], z: a.hR[2], a: .16, b: .02, life: .3, c, al: 1.2, cell: 0 }); break;
      case 'glass': for (let i = 0; i < 3; i++) { const q = (t * .9 + i / 3) % 1; this.puff({ x, y: y + 1.9, z, a: 1.8 * (1 - q), b: 1.8 * (1 - q), life: .001, c, al: q * .9 * ends, cell: 4, mode: 1 }); } break;
      case 'red': if (v > 4) { this.speed(a, [1.4, .1, .05]); if (ch(24)) this.dust(x, z, 1, 1.2, [.6, .55, .52]); } break;
      case 'stilts': if (v > 3) for (const f of a.feet) if (f[1] < .2) this.puff({ x: f[0], y: .04, z: f[2], a: .1, b: .62, life: .32, c, al: .7, cell: 4, mode: 1 }); break;
      case 'portal': bub.push({ x, y: y + 1.05, z, r: .92, sq: [1, 1.28, 1], c, k: (.75 + (this.pop && this.pop.p === p ? 1.4 * Math.max(0, 1 - this.pop.t * 3) : 0)) * ends }); break;
      case 'slow': orbit(3, .6, 1, .045, 2.4); break;
      case 'hook': orbit(1, .5, 1.9, .05, 6); break;
      case 'brk': if (v > 3) this.speed(a, c); orbit(1, .5, .3, .05, 11); break;
      case 'flop': if (ch(5)) this.puff({ x: x + (Math.random() - .5) * .9, y: y + 1 + Math.random() * 1.2, z: z + (Math.random() - .5) * .9, a: .16, b: .02, life: .5, c, al: 2, cell: 5 }); break;
      case 'stone': orbit(2, .62, .5, .05, 2, .8); break;
      case 'pop': if (ch(20)) this.puff({ x, y: y + 1.6, z, vx: (Math.random() - .5) * 1.4, vy: 1.6, vz: (Math.random() - .5) * 1.4, a: .16, b: .02, life: .45, c: [1.4, .5, .1], al: 1.2, cell: 3 }); break;
      case 'trash': if (ch(5)) this.puff({ x: x + (Math.random() - .5) * .5, y: y + 2.2, z, vx: (Math.random() - .5) * 1.2, vy: .9, vz: (Math.random() - .5), a: .2, b: .34, life: 1, c, al: 1.3, cell: 14, rot: (Math.random() - .5) * .8, add: 0 }); break;
      case 'cent': orbit(3, .56, 1, .04, 5); this.puff({ x, y: y + 2.45, z, a: .3, b: .3, life: .001, c: [1.3, 1, .3], al: ends, cell: 17, rot: 0 }); break;
      case 'big': it.tint = [.075, .33, .03, .93 * ends]; if (v > 2 && ch(9)) { this.dust(x, z, 3, 1.3); this.kick(.08); } break;
      case 'bolt': if (ch(13)) { const q = Math.random() * TAU; this.bolt([x + Math.cos(q) * .5, y + .2 + Math.random(), z + Math.sin(q) * .5], [x - Math.cos(q) * .4, y + 1 + Math.random(), z - Math.sin(q) * .4], [.5, .85, 1.3], .12); } break;
      case 'cross': { const b = this.ballAt; if (G.holds(p)) this.puff({ x: b[0], y: b[1], z: b[2], a: .16, b: .02, life: .3, c, al: 1, cell: 0 }); break; }
      case 'crown': if (a.crown) it.extra.push(a.crown); orbit(2, .6, .5, .035, 3, .7); break;
      case 'sand': { const hx = G.hoop(1 - p.t); this.puff({ x: hx, y: .025, z: 0, a: 4.6, b: 4.6, life: .001, c: [.55, .40, .20], al: .82 * ends, cell: 16, mode: 1, add: 0, rot: 0 }); for (let i = 0; i < 3; i++) this.puff({ x: hx, y: .03 + i * .004, z: 0, a: 4.4 - i * 1.3, b: 4.4 - i * 1.3, life: .001, c: [.30, .20, .09], al: .75 * ends, cell: 11, mode: 1, add: 0, rot: -t * (.7 + i * .4) }); if (ch(12)) this.dust(hx + (Math.random() - .5) * 7, (Math.random() - .5) * 7, 1, 1.1, [.6, .45, .25]); break; }
      case 'theft': orbit(2, .5, .8, .04, 12); break;
      case 'quake': if (ch(7)) this.puff({ x, y: .03, z, a: .5, b: .9, life: .7, c: [1.3, .35, .05], al: 1.1, cell: 10, mode: 1 }); break;
      case 'rain': { const hx = G.hoop(p.t); for (let i = 0; i < 4; i++) this.puff({ x: hx + Math.cos(i * 1.6) * .8, y: 6.2, z: Math.sin(i * 1.6) * 1, a: 1.2, b: 1.2, life: .001, c: [.20, .23, .30], al: .45 * ends, cell: 1, add: 0, rot: t * .1 + i }); for (let i = 0; i < 2; i++) if (dt) this.puff({ x: hx + (Math.random() - .5) * 2.6, y: 5.9, z: (Math.random() - .5) * 2.6, vy: -11, a: .20, b: .2, life: .5, c: [.4, .65, 1], al: .8, cell: 8, rot: 0, sx: .5 }); break; }
      case 'fog': it.ghost = .66 * ends; if (ch(20)) this.puff({ x: x + (Math.random() - .5), y: y + Math.random() * 1.6, z: z + (Math.random() - .5), vx: p.vx * .2, vz: p.vz * .2, a: .35, b: .95, life: 1, c: [.62, .67, .72], al: .22, cell: 1, add: 0, vr: .6 }); break;
      case 'twist': for (let k = 0; k < 5; k++) { const P = []; for (let i = 0; i < 22; i++) { const q = i / 21, u = t * 13 + k * 1.26 + q * 5; P.push([x + Math.cos(u) * (.35 + q * .95), y + q * 2.5, z + Math.sin(u) * (.35 + q * .95), .05 + .05 * q, Math.sin(q * Math.PI) * .55 * ends]); } this.still.push({ raw: P, c, life: .001, t: 0 }); } if (ch(20)) this.dust(x, z, 1, 1.7); break;
      case 'hood': if (a.hood) it.extra.push(a.hood); if (ch(9)) this.puff({ x, y: y + 2, z, vy: .7, a: .2, b: .5, life: .7, c: [.3, .13, .05], al: .5, cell: 1 }); break;
      case 'guard': orbit(1, .7, .2, .06, 3, .7); break;
      case 'brick': if (ch(8)) this.puff({ x: x + (Math.random() - .5), y: y + .4, z: z + (Math.random() - .5), vy: 1.4, a: .05, b: .05, life: .9, c: [.36, .10, .05], al: 1, cell: 6, add: 0, vr: 4 }); break;
      case 'tall': orbit(2, .5, 1.2, .035, 4, .7); break;
      case 'call': { const hx = G.hoop(p.t), k = .5 + .06 * Math.sin(t * 6); this.puff({ x: hx, y: 3.1, z: 0, a: k, b: k, life: .001, c, al: 1.4 * ends, cell: 12, mode: 1 }); this.puff({ x: hx, y: 3.95 + Math.sin(t * 4) * .08, z: 0, a: .2, b: .2, life: .001, c, al: 1.5 * ends, cell: 13, rot: 0 }); break; }
      case 'lock': for (const q of G.S[p.t]) this.puff({ x: q.x, y: .04, z: q.z, a: .85, b: .85, life: .001, c, al: .7 * ends, cell: 12, mode: 1, rot: t }); orbit(2, .6, 1.2, .04, 4, .7); break;
      case 'dazzle': if (ch(26)) this.puff({ x: x + (Math.random() - .5), y: y + Math.random() * 2, z: z + (Math.random() - .5), vx: (Math.random() - .5), vy: .6, vz: (Math.random() - .5), a: .09, b: .01, life: .6, c: [[1.3, .4, 1], [.4, 1, 1.3], [1.3, 1, .3]][Math.random() * 3 | 0], al: 2, cell: 5 }); { const b = this.ballAt; if (G.holds(p) || G.B.k === 'pass' && G.B.by === p) this.puff({ x: b[0], y: b[1], z: b[2], a: .2, b: .02, life: .35, c: [[1.3, .4, 1], [.4, 1, 1.3], [1.3, 1, .3]][Math.floor(t * 12) % 3], al: 1.2, cell: 0 }); } break;
      case 'late': { const k = p.late || 0; orbit(1 + Math.round(k * 2), .55, .8, .04 + .03 * k, 5 + 5 * k); if (k > .5 && ch(16 * k)) this.puff({ x: x + (Math.random() - .5) * .5, y: y + .4 + Math.random() * 1.2, z: z + (Math.random() - .5) * .5, vy: 1.5, a: .18, b: .02, life: .4, c: [1.3, .5, .1], al: .8, cell: 3 }); break; }
      case 'trap': this.puff({ x, y: .035, z, a: 2.4, b: 2.4, life: .001, c, al: .35 * ends, cell: 12, mode: 1, rot: 0 }); break;
      case 'bank': { const hx = G.hoop(p.t), s = Math.sign(hx), k = (.6 + .25 * Math.sin(t * 5)) * ends; for (const i of [-1, 1]) { this.still.push({ raw: [[hx + s * .34, 3.12, i * .3, .03, k], [hx + s * .34, 3.58, i * .3, .03, k]], c, life: .001, t: 0 }); this.still.push({ raw: [[hx + s * .34, i > 0 ? 3.58 : 3.12, -.3, .03, k], [hx + s * .34, i > 0 ? 3.58 : 3.12, .3, .03, k]], c, life: .001, t: 0 }); } orbit(1, .5, 1.2, .035, 4, .6); break; }
      case 'sleep': if (ch(3)) this.puff({ x, y: y + 2.1, z, vx: (Math.random() - .5) * .8, vy: .6, vz: (Math.random() - .5) * .8, a: .1, b: .28, life: 1.4, c, al: 1, cell: 19, rot: (Math.random() - .5) * .5 }); this.puff({ x, y: .035, z, a: 2.5, b: 2.5, life: .001, c, al: .34 * ends, cell: 1, mode: 1, add: 0, rot: t * .2 }); break;
      case 'flam': if (ch(9)) this.puff({ x: x + (Math.random() - .5) * .6, y: y + .6 + Math.random(), z: z + (Math.random() - .5) * .6, vx: (Math.random() - .5) * .6, vy: .5, vz: (Math.random() - .5) * .6, g: 1, a: .09, b: .09, life: 1.2, c: [1.2, .45, .65], al: 1, cell: 7, add: 0, vr: 3 }); orbit(1, .5, .6, .03, 5, .7); break;
      case 'slip': it.ghost = .30 * ends; if (v > 2) { this.speed(a, c); if (ch(22)) this.puff({ x, y: y + .9, z, a: .5, b: .8, life: .3, c, al: .22, cell: 0 }); } break;
      case 'tear': if (ch(9)) this.puff({ x: x + (Math.random() - .5) * .7, y: y + 2.2, z: z + (Math.random() - .5) * .7, vy: -2, g: 4, a: .06, b: .05, life: .6, c, al: 1.6, cell: 0 }); orbit(1, .5, 1.9, .03, 5, .7); break;
      case 'glide': orbit(2, .62, .3, .03, 6, y > .2 ? 1 : .5); if (y > .3 && ch(30)) this.puff({ x: x + (Math.random() - .5) * .6, y: y + .1, z: z + (Math.random() - .5) * .6, vy: -.5, a: .14, b: .4, life: .5, c: [.9, .85, .8], al: .2, cell: 1, add: 0 }); break;
      case 'step': if (p.over > G.t) orbit(3, .55, .6, .06, 10); else orbit(1, .5, .4, .035, 7, .7); if (v > 2) for (const f of a.feet) if (f[1] < .16) this.puff({ x: f[0], y: .04, z: f[2], a: .1, b: .4, life: .3, c, al: .5, cell: 4, mode: 1 }); break;
      case 'roll': if (v > 2) { if (ch(22)) this.dust(x, z, 2, 1.5); if (ch(10)) this.kick(.05); this.speed(a, c); } orbit(2, .75, .9, .06, v > 3 ? 14 : 4); break;
      case 'nono': { const r = G.swatR(p); this.puff({ x, y: .035, z, a: r, b: r, life: .001, c, al: .55 * ends, cell: 12, mode: 1, rot: 0 }); break; }
      case 'shrink': for (const q of G.S[1 - p.t]) if (ch(5)) this.puff({ x: q.x + (Math.random() - .5) * .6, y: q.y + Math.random() * 1.3, z: q.z + (Math.random() - .5) * .6, vy: -.6, a: .08, b: .01, life: .5, c, al: 1.6, cell: 5 }); break;
      case 'six': for (const q of G.S[p.t]) if (q !== p) { const u = (t * 1.4) % 1; this.still.push({ raw: [[lerp(x, q.x, u * .8), .06, lerp(z, q.z, u * .8), .03, 0], [lerp(x, q.x, u * .8 + .2), .06, lerp(z, q.z, u * .8 + .2), .05, .8 * ends]], c, life: .001, t: 0 }); } orbit(1, .34, 2.0, .03, 3, .7); break;
      case 'hill': { const h = p.hill || 0; if (v > 3) { this.speed(a, c); if (ch(34 * h)) this.dust(x, z, 1, 1.4); } if (h > .4) orbit(1 + Math.round(h * 2), .6, .9, .04 + .04 * h, 9 + 8 * h); break; }
      case 'beat': if ((a.bt = (a.bt || 0) + dt) > .62) { a.bt = 0; this.wave(x, z, c, 1.7, .55); } break;
      case 'judges': if (ch(6)) this.puff({ x: x + (Math.random() - .5) * .9, y: y + 1 + Math.random() * 1.3, z: z + (Math.random() - .5) * .9, vy: .5, a: .11, b: .03, life: .6, c, al: 1.7, cell: 18, vr: 2 }); break;
      case 'rage': { const n = Math.min(6, p.rage || 0); orbit(1 + Math.ceil(n / 2), .5, .8, .035 + .008 * n, 7 + n * 1.5); if (ch(4 + n * 5)) this.puff({ x: x + (Math.random() - .5) * .5, y: y + .3 + Math.random() * 1.4, z: z + (Math.random() - .5) * .5, vy: 1.4, a: .14, b: .02, life: .35, c, al: .9, cell: 3 }); break; }
      case 'blink': orbit(2, .5, .9, .04, 9); break;
    }
    if (this.pop) { this.pop.t += dt; if (this.pop.t > .4) this.pop = null; }
  }
  /* rings under people you should be watching */
  marks(G, o) {
    if (o.clean || G.ph === 'over') return; const me = G.me(), P = (p, r, c, al, cell = 12, rot = 0) => { const a = this.A[p.id], x = a ? (a.feet[0][0] + a.feet[1][0]) / 2 : p.x, z = a ? (a.feet[0][2] + a.feet[1][2]) / 2 : p.z; this.puff({ x: lerp(p.x, x, .5), y: .03, z: lerp(p.z, z, .5), a: r, b: r, life: .001, c, al, cell, mode: 1, add: 0, rot }); };
    if (me) P(me, .62 * (me.M.size || 1), me.ch >= 100 ? [1.2, .85, .12] : [1, 1, 1], .8); const io = G.ph === 'dead' && G.why === 'score' && G.io && G.io.me && G.io.at ? G.io.g : null, lob = io || G.lobQ; if (io) P(io, .70 + Math.sin(this.t * 7) * .06, [1.2, .85, .12], 1); if (lob) { const a = this.A[lob.id], y = (a && a.head ? a.head[1] : 2) + .46 + Math.sin(this.t * 7) * .05; this.puff({ x: lob.x, y, z: lob.z, a: .17, b: .17, life: .001, c: [1.2, .8, .1], al: 1, cell: 13, rot: 0, add: 0 }); }
    /* the line pushing back: it lights up where he leans on it, and turns red just before it gives */
    if (me && G.ph === 'live' && G.holds(me) && me.near > .05 && me.y < .1) {
      const z = me.side === 'z', L = BP.K, at = z ? Math.sign(me.z) * L.W : Math.sign(me.x) * L.L, mid = z ? me.x : me.z, k = me.near, q = me.lean || 0, c = [lerp(.10, 1.3, q), lerp(.55, .10, q), lerp(1.3, .04, q)], s0 = z ? Math.sign(me.z) : Math.sign(me.x);
      for (let i = 0; i < 9; i++) { const u = i / 4 - 1, h = 1.7 * Math.sqrt(Math.max(0, 1 - u * u * .92)), a = mid + u * 1.35, w = .21, al = (1 - u * u * .75) * k * (.10 + .26 * q) * (.85 + .15 * Math.sin(this.t * 14 + i * 2)), P = y => [z ? a : at + s0 * .03, y, z ? at + s0 * .03 : a, w, y > .05 ? 0 : al]; this.still.push({ raw: [P(.02), P(h * .5), P(h)].map((e, n) => (e[4] = al * [1, .7, .05][n], e)), c, life: .001, t: 0 }); }
      for (let j = 0; j < 5; j++) { const y = .04 + j * .42, R = []; for (let i = 0; i <= 12; i++) { const u = i / 6 - 1, a = mid + u * (1.5 - j * .14), b = at + (z ? Math.sign(me.z) : Math.sign(me.x)) * .06 * Math.sin(this.t * 9 + i + j); R.push([z ? a : b, y, z ? b : a, j ? .012 : .07, (1 - u * u) * k * (j ? .14 + .3 * q : 1)]); } this.still.push({ raw: R, c, life: .001, t: 0 }); }
    }
    /* who a pass would go to right now: green is safe, yellow is a gamble, red is asking for it */
    if (me && G.ph === 'live' && G.holds(me) && me.st.k !== 'shoot' && me.st.k !== 'fin') { const I = G.inp, q = G.passTarget(me, I.x, I.z, I.m); if (q) { if (this.rq !== q || (this.rt = (this.rt || 0) + 1) % 5 === 0) { this.rq = q; this.rk = G.risk(me, q); } const k = this.rk; P(q, .52, k < .12 ? [.18, 1, .42] : k < .35 ? [1.2, .82, .1] : [1.3, .16, .1], .85, 4); } }
    if (me && G.B.k === 'loose') { const b = G.B; this.puff({ x: b.x, y: .03, z: b.z, a: .4, b: .4, life: .001, c: [1.2, .55, .1], al: .8, cell: 4, mode: 1, add: 0 }); }
  }
  snowfall(dt, pause) { const c = this.cam; if (!pause) for (let i = 0; i < 2; i++) { const d = 2 + Math.random() * 15, a = this.ang + (Math.random() - .5) * 1.4; this.puff({ x: c.eye[0] + Math.cos(a) * d, y: 1.5 + Math.random() * 4.5, z: c.eye[2] + Math.sin(a) * d, vy: -1.1 - Math.random() * .5, vx: .5 + Math.random() * .5, vz: (Math.random() - .5) * .6, a: .035, b: .035, life: 2.2 + Math.random(), c: [.95, .97, 1], al: .85, cell: 0, add: 0 }); } }
  rainfall(dt, pause) { const c = this.cam; for (let i = 0; i < (pause ? 0 : 5); i++) { const d = 2 + Math.random() * 14, a = this.ang + (Math.random() - .5) * 1.3, x = c.eye[0] + Math.cos(a) * d, z = c.eye[2] + Math.sin(a) * d; this.puff({ x, y: 6, z, vy: -13, vx: .6, a: .17, b: .17, life: .46, c: [.55, .62, .70], al: .34, cell: 8, rot: 0, sx: .35 }); } for (let i = 0; i < (pause ? 0 : 2); i++) this.puff({ x: this.F[0] + (Math.random() - .5) * 16, y: .02, z: (Math.random() - .5) * 14, a: .02, b: .16, life: .28, c: [.6, .66, .72], al: .4, cell: 4, mode: 1 }); }
  sparks(dt) {
    const R = this.R, Z = this.Z; let n = 0;
    for (let i = 0; i < Z.length; i++) { const p = Z[i]; const q = clamp(p.t / p.life), s = lerp(p.a, p.b, p.life < .01 ? 0 : q), al = p.al * (p.life < .01 ? 1 : (1 - q) * Math.min(1, q * 12 + .25)); R.spark(p.x, p.y, p.z, s, p.c[0], p.c[1], p.c[2], al, p.cell, p.rot, p.add, p.mode, p.sx); p.t += dt; if (p.life < .01 || p.t >= p.life) continue; const k = 1 - Math.min(.9, p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.y < .02 && p.vy < 0 && p.mode === 0) { p.y = .02; p.vy *= -.35; } Z[n++] = p; } Z.length = n;
    const S = this.still; n = 0; for (const s of S) { const q = clamp(s.t / s.life); if (s.raw) { R.ribbon(s.raw, s.c[0], s.c[1], s.c[2]); continue; } R.ribbon(s.pts.map((p, i) => [p[0], p[1], p[2], s.w * (1 - q), (1 - q) * (s.jag ? 1.6 : 1.1)]), s.c[0], s.c[1], s.c[2]); s.t += dt; if (s.t < s.life) S[n++] = s; } S.length = n; if (this.tr) R.ribbon(this.tr.P, ...this.tr.c);
  }
  /* ---------- camera ---------- */
  move(sdt, dt, b, at, o) {
    const G = this.G, tall = this.R.asp < .85, wide = this.R.asp > 1.25, k = (r, d = dt) => 1 - Math.exp(-r * d), C = this.cam;
    const up = this.dp && this.dp.st.k === 'fin' && this.dp.st.slam && !this.dp.st.let ? this.dp : null, t = up ? up.t : G.ph === 'ft' && G.ft ? G.ft.p.t : G.poss, goal = t && !BP.half ? Math.PI : 0; if (this.first) { this.ang = goal; this.F = [at[0], at[2]]; }
    let d = goal - this.ang; if (Math.abs(d) > .002) this.ang += clamp(d * k(6.4), -5.6 * dt, 5.6 * dt); else this.ang = goal;
    const s = Math.cos(goal), hoop = G.hoop(t), rush = clamp(1 - (Math.abs(hoop - at[0]) - 2) / 5); let fx = at[0], fz = at[2] * .72; if (b.k === 'shot' || b.k === 'net' || b.k === 'lob') { fx = lerp(at[0], hoop, .45); fz *= .6; } if (G.ph === 'dead') fx = lerp(at[0], hoop, .5); const reel = G.P.find(p => p.st.k === 'fin' && p.st.style === 'stretch' || p.st.from); if (reel) { fx = lerp(reel.x, at[0], .3); fz = reel.z * .7; }                    // the arm goes, he doesn't
    const out = G.ph === 'dead' && G.why === 'score' ? G.io.got : G.B.k === 'pass' && G.B.free, far = out ? 14.6 : 12.4;                 // room to see the man throwing it in
    fx = clamp(out ? at[0] : fx, -far, far); fz = clamp(fz, -5, 5); this.F[0] += (fx - this.F[0]) * k(4.6); this.F[1] += (fz - this.F[1]) * k(4.2);
    const five = G.mode === 5 ? 1.6 : 0; let D = (tall ? 10.4 : 10.7) + five - rush * (tall ? 1.9 : 2.2), H = (tall ? 5.3 : wide ? 4.35 : 4.8) + five * .35 - rush * (tall ? 1.05 : .75), look = (tall ? 2.0 : 3.0) + rush * .4, Y = (tall ? 1.05 : 1.25) + rush * .75, fov = tall ? 1.0 : wide ? .62 : .80; if (tall && this.R.asp < .52) fov = 1.06;
    if (G.ph === 'ft') { D = tall ? 8.4 : 8; H = 3.3; look = 3.4; Y = 2.0; }
    this.D = lerp(this.D || D, D, k(2.6)); this.H = lerp(this.H || H, H, k(2.6)); this.Lk = lerp(this.Lk ?? look, look, k(2.6)); this.Yk = lerp(this.Yk ?? Y, Y, k(2.6)); this.Fv = lerp(this.Fv || fov, fov, k(5));
    const c = Math.cos(this.ang), q = Math.sin(this.ang); let eye = [this.F[0] - c * this.D, this.H, this.F[1] * .86 - q * this.D], see = [this.F[0] + c * this.Lk, this.Yk, this.F[1] + q * this.Lk]; let fv = this.Fv;
    { const m = 8.7, sw = Math.abs(eye[2]); if (sw > m) { eye[1] += Math.min(1.4, (sw - m) * .5); eye[2] = Math.sign(eye[2]) * m; } }                      // swinging round to the other end: stay inside the fence and look over them
    if (o.intro) { const u = ease(clamp(o.intro)); const a = lerp(-.9, 0, u) + goal, dd = lerp(6.2, this.D, u); eye = [this.F[0] - Math.cos(a) * dd, lerp(1.5, this.H, u), this.F[1] - Math.sin(a) * dd]; see = [this.F[0] + c * this.Lk * u, lerp(1.35, this.Yk, u), this.F[1] * u]; }
    if (G.ph === 'over') { this.ot = (this.ot || 0) + dt; const p = this.star || G.S[G.win][0], a = this.ot * .22 + .6; const e2 = [p.x + Math.cos(a) * 4.4, 1.75, p.z + Math.sin(a) * 4.4], w = ease(clamp(this.ot / 1.6)); eye = eye.map((v, i) => lerp(v, e2[i], w)); see = see.map((v, i) => lerp(v, [p.x, tall ? .55 : 1.1, p.z][i], w)); fv = lerp(fv, tall ? .92 : .66, w); } else this.ot = 0;
    if (this.zoom) { const z = this.zoom; z.t += dt; const w = Math.sin(clamp(z.t / z.d) * Math.PI) * (this.calm ? .1 : z.w || .30); see = see.map((v, i) => lerp(v, [z.p.x, z.y || 1.4, z.p.z][i], w * 1.2)); eye = eye.map((v, i) => lerp(v, [z.p.x, 2, z.p.z][i], w)); if (z.t > z.d) this.zoom = null; }
    /* a dunk gets a better seat: down low, off to one side of the basket */
    const dp = G.ph === 'gb' ? null : G.P.find(p => p.st.k === 'fin' && p.st.kind !== 'lay' && p.st.style !== 'stretch' && (p.st.slam || !p.st.done)); if (dp && dp !== this.dp) { this.dp = dp; this.ds = dp.z > 0 ? -1 : 1; this.dk = dp.st.kind === 'oop' || dp.st.kind === 'put' || dp.st.pts > 5 || dp.on ? .66 : .44; } this.dw = (this.dw || 0) + ((dp ? 1 : 0) - (this.dw || 0)) * k(dp ? 6 : 4); if (!dp && this.dw < .02) this.dp = null;
    if (this.dw > .01 && this.dp) { const h = G.hoop(this.dp.t), hs = Math.sign(h), w = this.dw * this.dk * (this.calm ? .25 : 1), e2 = [h - hs * (tall ? 5.6 : 4.8), 1.7, this.ds * 2.9], up = Math.max(0, (this.dp.st.done ? 0 : this.dp.y) - .9), s2 = [h - hs * .7, (tall ? 2.0 : 2.25) + (this.du = lerp(this.du || 0, up * .55, k(7))), 0]; eye = eye.map((v, i) => lerp(v, e2[i], w)); see = see.map((v, i) => lerp(v, s2[i], w)); }
    if (this.gw > 0 && this.gp) { const p = this.gp, w = ease(this.gw), h = Math.sign(this.G.hoop(p.t)), a = goal + (p.z > 0 ? -1 : 1) * h * (lerp(.5, 1.75, clamp((p.x * h - 6) / 4)) + (this.gt || 0) * .2), d = tall ? 4.5 : 3.7; const e2 = [p.x + Math.cos(a) * d, 1.35 + p.y * .6, p.z + Math.sin(a) * d]; eye = eye.map((v, i) => lerp(v, e2[i], w)); see = see.map((v, i) => lerp(v, [p.x, 1.12 + p.y, p.z][i], w)); fv = lerp(fv, tall ? .80 : .56, w); }
    if (this.shake > .003) { const m = this.shake * .16, T = this.t * 47; eye[1] += Math.sin(T) * m; eye[2] += Math.cos(T * 1.3) * m; see[1] += Math.sin(T * 1.7) * m * .6; this.shake *= Math.exp(-dt * 6.5); }
    C.back = eye[0] < -12.2 ? -1 : eye[0] > 12.2 ? 1 : 0; C.eye = eye; C.at = see; C.fov = fv; C.dt = dt; C.dir = [c, q];
  }
  /* where something is on the page, in CSS pixels */
  spot(x, y, z) { const p = BP.mat.project(this.R.VP, x, y, z); return [p[0] * this.R.cv.clientWidth, p[1] * this.R.cv.clientHeight, p[2]]; }
}
BP.View = View;
})(window.BP);
