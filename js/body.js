/* Builds each player from code: an anatomical body with bones, loose cloth, fur-style hair, and painted skin with bumps. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, TAU, ease, Rng } = BP.U, RAD = Math.PI / 180;
const MAT = { skin: 0, cloth: 1, shoe: 2, hair: 3, metal: 4, eye: 5, rubber: 6 };
const B = BP.BONE = { hips: 0, spine: 1, chest: 2, head: 3, uaL: 4, faL: 5, haL: 6, uaR: 7, faR: 8, haR: 9, thL: 10, shL: 11, ftL: 12, thR: 13, shR: 14, ftR: 15 };

/* ---------- clay ---------- */
class Geo {
  constructor() { this.p = []; this.u = []; this.b = []; this.i = []; this.m = 0; }
  get n() { return this.p.length / 3; }
  v(x, y, z, uv, a, b = a, w = 1) { this.p.push(x, y, z); this.u.push(uv[0], uv[1]); this.b.push(a, b, Math.round(clamp(w) * 255), this.m); return this.n - 1; }
  open() { this.i0 = this.i.length; this.v0 = this.n; }
  /* turn the faces outward, whichever way they were laid down */
  shut(inside) {
    const P = this.p, I = this.i, m = this.n - this.v0; let cx = 0, cy = 0, cz = 0, V = 0;
    for (let k = this.v0; k < this.n; k++) { cx += P[k * 3]; cy += P[k * 3 + 1]; cz += P[k * 3 + 2]; } cx /= m; cy /= m; cz /= m;
    for (let k = this.i0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ax = P[a] - cx, ay = P[a + 1] - cy, az = P[a + 2] - cz, bx = P[b] - cx, by = P[b + 1] - cy, bz = P[b + 2] - cz, dx = P[c] - cx, dy = P[c + 1] - cy, dz = P[c + 2] - cz;
      V += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
    }
    if (V < 0 !== !!inside) for (let k = this.i0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  }
  grid(rows, cols) { const s = this.n - rows * cols; for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const q = s + r * cols + c; this.i.push(q, q + cols, q + 1, q + 1, q + cols, q + cols + 1); } }
  /* a tube through flat rings {c, rx, rz, e (squareness), a, b, w (bones), k: [[angle, width, bump]], tilt} */
  tube(R, seg, uv, cap0, cap1, inside) {
    this.open();
    R.forEach((r, q) => {
      const e = 2 / (r.e || 2);
      for (let j = 0; j <= seg; j++) {
        const t = j / seg * TAU, c = Math.cos(t), s = Math.sin(t); let add = 0;
        if (r.k) for (const [a, w, h] of r.k) { let d = Math.abs(j / seg * 360 - ((a % 360) + 360) % 360); if (d > 180) d = 360 - d; add += h * Math.exp(-(d * d) / (2 * w * w)); }
        const px = Math.sign(c) * Math.abs(c) ** e * r.rx + c * add, pz = Math.sign(s) * Math.abs(s) ** e * r.rz + s * add;
        this.v(r.c[0] + px, r.c[1] + (r.tilt || 0) * s, r.c[2] + pz, uv(j / seg, q / (R.length - 1), r), r.a, r.b ?? r.a, r.w ?? 1);
      }
    });
    this.grid(R.length, seg + 1); const L = seg + 1, s = this.n - L * R.length;
    for (const [on, k] of [[cap0, 0], [cap1, R.length - 1]]) if (on) { const r = R[k], m = this.v(r.c[0], r.c[1], r.c[2], uv(.5, k ? 1 : 0, r), r.a, r.b ?? r.a, r.w ?? 1); for (let j = 0; j < seg; j++) { const q = s + k * L + j; if (k) this.i.push(q, m, q + 1); else this.i.push(q, q + 1, m); } }
    this.shut(inside);
  }
  pipe(pts, r, seg, uv, bone, flat = 1, loop) {
    this.open(); let nx = 0, ny = 0, nz = 1; const last = pts.length - 1, W = k => typeof bone === 'function' ? bone(k) : [bone];
    pts.forEach((p, k) => {
      const q = pts[loop && k === last ? 1 : Math.min(k + 1, last)], o = pts[loop && !k ? last - 1 : Math.max(k - 1, 0)]; let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; let m = Math.hypot(nx, ny, nz); if (m < .01) { nx = 1; ny = 0; nz = 0; d = tx; nx -= tx * d; ny -= ty * d; nz -= tz * d; m = Math.hypot(nx, ny, nz); } nx /= m; ny /= m; nz /= m;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, w = W(k / last);
      for (let j = 0; j <= seg; j++) { const t = j / seg * TAU, c = Math.cos(t) * r[k], s = Math.sin(t) * r[k] * flat; this.v(p[0] + nx * c + bx * s, p[1] + ny * c + by * s, p[2] + nz * c + bz * s, uv(j / seg, k / last), w[0], w[1] ?? w[0], w[2] ?? 1); }
    });
    this.grid(pts.length, seg + 1); const L = seg + 1, s = this.n - L * pts.length;
    if (!loop) for (const k of [0, last]) { const p = pts[k], w = W(k ? 1 : 0), m = this.v(p[0], p[1], p[2], uv(.5, k ? 1 : 0), w[0], w[1] ?? w[0], w[2] ?? 1); for (let j = 0; j < seg; j++) { const q = s + k * L + j; if (k) this.i.push(q, m, q + 1); else this.i.push(q, q + 1, m); } }
    this.shut();
  }
  blob(c, r, uv, bone, su = 12, sv = 8, bend, w = 1) {
    this.open();
    for (let i = 0; i <= sv; i++) for (let j = 0; j <= su; j++) { const t = i / sv * Math.PI, f = j / su * TAU, d = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)], k = bend ? bend(d, t, f) : 1; this.v(c[0] + d[0] * r[0] * k, c[1] + d[1] * r[1] * k, c[2] + d[2] * r[2] * k, typeof uv === 'function' ? uv(d) : uv, bone, bone, w); }
    this.grid(sv + 1, su + 1); this.shut();
  }
  done(s = 1, caps) {
    const P = this.p, N = new Float32Array(P.length), I = this.i, m = new Map(), n = this.n, key = k => Math.round(P[k * 3] * 5000) * 73856093 ^ Math.round(P[k * 3 + 1] * 5000) * 19349663 ^ Math.round(P[k * 3 + 2] * 5000) * 83492791;
    for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let k = 0; k < n; k++) { const h = key(k), o = m.get(h); if (o) { o[0] += N[k * 3]; o[1] += N[k * 3 + 1]; o[2] += N[k * 3 + 2]; } else m.set(h, [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]]); }
    for (let k = 0; k < n; k++) { const o = m.get(key(k)), l = Math.hypot(o[0], o[1], o[2]) || 1; N[k * 3] = o[0] / l; N[k * 3 + 1] = o[1] / l; N[k * 3 + 2] = o[2] / l; }
    /* where light has trouble getting in: armpits, between the legs, under the chin */
    for (let k = 0; k < n; k++) {
      let ao = 1; const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
      if (caps) for (const [a, b, r, str] of caps) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)), qx = a[0] + dx * t - x, qy = a[1] + dy * t - y, qz = a[2] + dz * t - z, d = Math.hypot(qx, qy, qz); if (d < r * 1.2) continue; const c = (qx * N[k * 3] + qy * N[k * 3 + 1] + qz * N[k * 3 + 2]) / d; if (c > 0) ao *= 1 - str * c * Math.min(1, (r / d) ** 2 * 1.3); }
      this.b[k * 4 + 3] = (this.b[k * 4 + 3] & 15) | Math.round(clamp(ao, .15, 1) * 15) << 4;
    }
    return { p: new Float32Array(P.map(v => v * s)), n: N, u: new Float32Array(this.u), b: new Uint8Array(this.b), i: new Uint16Array(I) };
  }
}
BP.Geo = Geo;

/* ---------- the painted sheet: 1024 wide ---------- */
const AT = { jer: [0, 0, 1024, 384], head: [0, 384, 512, 512], sho: [512, 384, 512, 192], arm: [512, 576, 256, 320], leg: [768, 576, 256, 320], eye: [896, 896, 128, 128] };
const SW = {}; ['skin', 'hair', 'main', 'side', 'trim', 'shoe', 'shoe2', 'sole', 'sock', 'band', 'wrist', 'sleeve', 'knee', 'gold', 'black', 'white', 'glove', 'lens', 'inner', 'chain', 'hood', 'horn', 'grey', 'lace', 'rubber', 'pants', 'hat', 'mask', 'tee', 'sock1', 'sock2', 'elbow'].forEach((k, i) => SW[k] = i);
const cell = k => { const i = SW[k]; return [(i % 14) * 64, 896 + Math.floor(i / 14) * 42]; };
const at = k => { const c = cell(k); return [(c[0] + 32) / 1024, (c[1] + 21) / 1024]; }, sw = k => { const c = at(k); return () => c; };
const on = (A, u, v) => [(A[0] + 3 + clamp(u) * (A[2] - 6)) / 1024, (A[1] + 3 + clamp(v) * (A[3] - 6)) / 1024];

/* ---------- heads ---------- */
const HC = [0, 1.842, .01], HR = [.099, .137, .113];
const BUMPS = [                                                              // angle from the front, height, widths, how far out
  [0, 7, 6.5, 9, .0085], [0, -5, 6, 7, .0125], [0, -14.5, 7.5, 5.5, .0215], [8.5, -17, 4.6, 4, .0085], [0, -23, 5, 3, -.0045],
  [15, 15, 13, 5, .0062], [19, 3.5, 9.5, 7, -.0115], [37, -7, 13, 9, .0062], [43, -27, 14, 10, -.0046], [60, 18, 14, 14, -.0036],
  [0, -28, 12, 2.9, .0062], [0, -34.2, 10.5, 3.2, .0074], [0, -31.2, 13, 1.2, -.0036], [16, -31, 4, 3, -.0024], [0, -41, 12, 3.2, -.0044], [0, -50, 13, 7.5, .0068], [66, -38, 12, 10, .0036], [0, 42, 34, 14, .0022]];
function skull(d, off = 0, bare) {
  const [x, y, z] = d, a = Math.abs(Math.atan2(x, z)) / RAD, e = Math.asin(clamp(y, -1, 1)) / RAD; let kx = 1, kz = 1, r = off;
  if (y < 0) { const q = Math.abs(y); kx = 1 - .06 * q + .16 * Math.exp(-(((q - .74) / .2) ** 2)); kz = z > 0 ? 1 + .30 * q ** 1.5 : 1 - .34 * q; }
  if (z < 0 && y > -.35) kz *= 1.07;
  if (!bare) for (const [A, E, sa, se, h] of BUMPS) { const p = (a - A) / sa, q = (e - E) / se, k = p * p + q * q; if (k < 9) r += h * Math.exp(-k / 2) * (A ? 1 : 1); }
  let pz = z * HR[2] * kz; const fl = .084; if (pz > fl) pz = fl + (pz - fl) * .72;
  return [HC[0] + x * (HR[0] * kx + r), HC[1] + y * (HR[1] * (y < 0 ? 1.03 : 1) + r), HC[2] + pz + z * r];
}
const fu = f => { const t = Math.abs(f) / Math.PI, k = t < .5 ? t * 1.4 : .7 + (t - .5) * .6; return .5 + Math.sign(f) * k / 2; };
const dir = (t, f) => [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)];
const hairline = f => { const a = Math.abs(f) / RAD; return (a < 34 ? 46 : a < 58 ? lerp(46, 58, (a - 34) / 24) : a < 74 ? lerp(58, 88, (a - 58) / 16) : a < 92 ? lerp(88, 99, (a - 74) / 18) : lerp(99, 124, clamp((a - 92) / 40))) * RAD; };
const wob = (a, b) => Math.sin(a * 5.1 + b * 3.7) * .5 + Math.sin(a * 9.3 - b * 7.1 + 1.3) * .3 + Math.sin(b * 13.7 + a * 2.1) * .2;
/* layers of thinning strands. how(t,f) = length there, and how thick it grows (0 to 1) */
function fur(g, layers, how, line, uv, su = 30, sv = 10, t0 = 0) {
  g.m = MAT.hair;
  for (let l = 0; l < layers; l++) {
    const k = (l + 1) / layers; g.open();
    for (let i = 0; i <= sv; i++) for (let j = 0; j <= su; j++) { const f = (j / su * 2 - 1) * Math.PI, t = lerp(t0, line(f), i / sv), d = dir(t, f), [len, w, up] = how(t, f, i / sv, d), p = skull(d, .0015 + len * k); g.v(p[0], p[1] + (up || 0) * k, p[2], uv, B.head, B.head, clamp(1 - w * (1 - l / layers))); }
    g.grid(sv + 1, su + 1); g.shut();
  }
}
function hair(g, L, hi) {
  const H = at('hair'), k = L.hair, h = B.head, n = (a, b) => hi ? a : b, edge = s => clamp((1 - s) * 7);
  if (k === 'afro') fur(g, n(16, 7), (t, f, s) => [.092 * edge(s) * (1 + .05 * wob(t * 4, f * 3)), edge(s) * .7 + .3], hairline, H, 34, 12);
  else if (k === 'mini') fur(g, n(12, 5), (t, f, s) => [.044 * edge(s), edge(s) * .7 + .3], hairline, H);
  else if (k === 'nappy') fur(g, n(12, 5), (t, f, s) => [.036 * edge(s) * (1 + .3 * wob(t * 9, f * 8)), edge(s) * .7 + .3], hairline, H, 40, 14);
  else if (k === 'curly') fur(g, n(11, 5), (t, f, s) => [(.03 + .012 * clamp(1 - t)) * edge(s) * (1 + .28 * wob(t * 8, f * 7)), edge(s) * .75 + .25], hairline, H, 40, 14);
  else if (k === 'flat') { const top = HC[1] + HR[1] + .055; fur(g, n(14, 6), (t, f, s, d) => { const b = skull(d), e = clamp((66 * RAD - t) / (12 * RAD)); const rh = hyp(b[0], b[2] - HC[2]), side = (.099 - rh) / Math.max(.12, Math.sin(t)); return [lerp(.012, Math.max(.012, Math.min(side, (top - b[1]) / Math.max(.3, d[1]))), ease(e)) * edge(s), edge(s) * .7 + .3]; }, hairline, H, 34, 14); }
  else if (k === 'fade') fur(g, n(8, 4), (t, f, s) => { const e = clamp((70 * RAD - t) / (26 * RAD)); return [.004 + .014 * e, .16 + .84 * e]; }, hairline, H);
  else if (k === 'buzz') fur(g, n(5, 3), (t, f, s) => [.006, .3 + .7 * edge(s)], hairline, H);
  else if (k === 'waves') fur(g, n(4, 2), (t, f, s) => [.004 + .0016 * Math.sin(t * 60), .8], hairline, H, 30, 26);
  else if (k === 'slick') { g.m = MAT.hair; fur(g, 2, (t, f, s, d) => [.012 + .010 * Math.max(0, d[2]) * (1 - s), 5], hairline, H); }
  else if (k === 'braids') {
    fur(g, 2, (t, f, s, d) => [.0025 + .0065 * Math.max(0, Math.cos(d[0] * 34)) ** .6 * edge(s), 5], hairline, H, 72, 12);
    g.m = MAT.hair; for (let i = -4; i <= 4; i++) { const a = skull(dir(116 * RAD, Math.PI + i * .24), .003), q = i * .003; g.pipe([a, [a[0] * 1.04 + q, a[1] - .03, a[2] - .010], [a[0] * 1.1 + q, a[1] - .07, a[2] - .006], [a[0] * 1.14 + q, a[1] - .105, a[2] + .004], [a[0] * 1.15 + q, a[1] - .125, a[2] + .008]], [.0075, .0085, .008, .0075, .004], 6, () => H, h, 1); }
  } else if (k === 'long' || k === 'bun') {
    fur(g, n(6, 3), (t, f, s, d) => [.014 + .004 * wob(t * 3, f * 9), 2], hairline, H); g.m = MAT.hair;
    if (k === 'long') g.blob([0, 1.765, -.05], [.102, .13, .064], H, h, 22, 12, (d, t, f) => 1 + .05 * wob(f * 6, t * 2), .02); else g.blob([0, 1.94, -.1], [.046, .044, .044], H, h, 14, 10, (d, t, f) => 1 + .05 * wob(f * 5, t * 5), .02);
  }
  else if (k === 'mohawk') { fur(g, n(4, 2), (t, f, s) => [.0045, .3 + .5 * edge(s)], hairline, H); fur(g, n(13, 6), (t, f, s, d) => { const w = clamp(1 - Math.abs(d[0]) / .24); return [.062 * w * edge(s) * (1 + .12 * wob(t * 6, 1)), w > .02 ? .6 * w + .3 : 0]; }, hairline, H, 60, 16); }
  else if (k === 'dreads') { fur(g, n(6, 3), (t, f, s) => [.016 * edge(s) * (1 + .3 * wob(t * 9, f * 8)), edge(s) * .7 + .3], hairline, H, 40, 14); g.m = MAT.hair; for (let i = 0; i < 26; i++) { const f = lerp(-2.55, 2.55, i / 25) + Math.PI, a = skull(dir((74 + (i % 3) * 16) * RAD, f), .012), q = .55 + .45 * Math.sin(i * 7.7), out = 1.13 + .10 * q, l = .11 + .07 * q; g.pipe([a, [a[0] * out, a[1] + .004, a[2] * out], [a[0] * (out + .10), a[1] - l * .5, a[2] * (out + .08)], [a[0] * (out + .06), a[1] - l, a[2] * (out + .05)]], [.009, .0105, .010, .006], 5, () => H, h, 1); } }
  /* beards */
  const jawArea = (t, f) => { const a = Math.abs(f) / RAD, e = 90 - t / RAD, side = clamp((86 - a) / 10), top = lerp(-34, -6, clamp((a - 24) / 46)); return side * clamp((top - e) / 7) * clamp((e + 74) / 12); };
  const area = { full: jawArea, big: jawArea, goatee: (t, f) => { const a = Math.abs(f) / RAD, e = 90 - t / RAD; return clamp((17 - a) / 5) * clamp((-39 - e) / 4) * clamp((e + 70) / 9); }, chin: (t, f) => { const a = Math.abs(f) / RAD, e = 90 - t / RAD; return clamp((8 - a) / 4) * clamp((-40 - e) / 3) * clamp((e + 64) / 8); } }[L.beard];
  if (area) { const len = L.beard === 'big' ? .055 : L.beard === 'full' ? .011 : .008; fur(g, L.beard === 'big' ? n(12, 6) : n(6, 3), (t, f) => { const w = area(t, f); return [len * w * (L.beard === 'big' ? clamp((-(90 - t / RAD) - 30) / 25, .2, 1) : 1), w, L.beard === 'big' ? -.03 * w : 0]; }, () => 166 * RAD, H, 40, 12, 88 * RAD); }
  if (L.beard && !['stub', 'none', 'chin'].includes(L.beard)) fur(g, n(4, 2), (t, f) => { const a = Math.abs(f) / RAD, e = 90 - t / RAD, w = clamp((17 - a) / 4) * clamp((e + 27.5) / 2) * clamp((-20.5 - e) / 2); return [.0045 * w, w]; }, () => 119 * RAD, H, 72, 8, 108 * RAD);
}

/* ---------- the body ---------- */
BP.makeBody = function (L, ht, hi) {
  const g = new Geo(), ref = L.ref, K = L.bulk ?? .4, Y = L.belly || 0, th = .87 + .4 * K, tf = .9 + .28 * K, tl = .99 + .28 * K, arm = (L.arms || 1) * (ref ? 1 : 1.065), BIG = ref ? 1 : 1.24, PUMP = ref ? 1 : 1.75, sx = .172 + .046 * K + (ref ? 0 : .016), lx = .094 + .012 * K, seg = hi ? 26 : 16;
  const J = { hips: [0, 1.06, 0], spine: [0, 1.17, 0], chest: [0, 1.38, 0], head: [0, 1.69, -.006], uaL: [sx, 1.592, -.006], uaR: [-sx, 1.592, -.006], thL: [lx, 1.035, 0], shL: [lx, .565, .002], ftL: [lx, .085, -.004] };
  J.thR = [-lx, 1.035, 0]; J.shR = [-lx, .565, .002]; J.ftR = [-lx, .085, -.004]; const UA = .318 * arm, FA = .277 * arm;
  for (const s of ['L', 'R']) { const u = J['ua' + s]; J['fa' + s] = [u[0], u[1] - UA, u[2]]; J['ha' + s] = [u[0], u[1] - UA - FA, u[2]]; }
  const flip = (k, s) => k && k.map(([a, w, h]) => [s > 0 ? a : 180 - a, w, h]), pump = (k, s) => k && k.map(([a, w, h]) => [s > 0 ? a : 180 - a, w, h * PUMP]);

  /* jersey: hangs loose off the chest, open at the arms */
  g.m = MAT.cloth;
  const wt = y => y < 1.08 ? [0, 1, 1] : y < 1.2 ? [0, 1, 1 - (y - 1.08) / .12] : y < 1.42 ? [1, 2, 1 - (y - 1.2) / .22] : [2, 2, 1];
  const T = [[1.04, .143, .108, 0, .7], [1.1, .15, .114, 0, .9], [1.135, .1655, .126, .002, 1], [1.165, .1705, .129, .003, 1], [1.22, .167, .124, .004, 1], [1.29, .166, .121, .006, .7], [1.38, .174, .126, .008, .3], [1.47, .182, .13, .01, 0], [1.54, .183, .123, .006, 0], [1.585, .17, .109, 0, 0], [1.615, .143, .094, -.006, 0], [1.64, .112, .079, -.008, 0], [1.66, .088, .069, -.008, 0]];
  const pec = { 1.38: .005, 1.47: .011, 1.54: .006 };
  const R = T.map(([y, x, z, o, b], i) => { const w = wt(y), q = pec[y] || 0; return { c: [0, y, o + b * Y * .03], rx: x + .04 * K * (y > 1.2 ? 1.1 : .8) + b * Y * .03 + (ref ? 0 : y > 1.35 ? .014 : y > 1.12 && y < 1.3 ? -.006 : 0) + (L.jacket ? (y > 1.5 ? .014 : .021) : L.retro ? -.004 : 0), rz: z + .03 * K + b * Y * .08 + (L.jacket ? (y > 1.62 ? .006 : .019) : L.retro ? -.003 : 0), e: 2.35, a: w[0], b: w[1], w: w[2], tilt: y > 1.65 ? -.036 : y > 1.64 ? -.026 : y > 1.61 ? -.012 : y > 1.58 ? -.004 : 0, k: q ? [[58, 20, q], [122, 20, q], [90, 9, -q * .5], [270, 12, -q * .7], [238, 17, q * .6], [302, 17, q * .6]] : y > 1.12 && y < 1.3 ? [[20, 11, .005], [58, 9, -.004], [100, 11, .005], [140, 9, -.003], [195, 11, .006], [240, 9, -.004], [285, 11, .005], [335, 9, -.004]] : 0 }; });
  const jv = r => (1 - (r.c[1] - 1.04) / .62);
  g.tube(R, hi ? 44 : 28, (a, k, r) => on(AT.jer, 1 - a, jv(r)));
  /* neckline and arm holes */
  { const r = R[R.length - 1], P = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, c = Math.cos(a), s = Math.sin(a); P.push([Math.sign(c) * Math.abs(c) ** .85 * r.rx, r.c[1] - .036 * s, r.c[2] + Math.sign(s) * Math.abs(s) ** .85 * r.rz]); } g.pipe(P, P.map(() => .0062), 6, sw('trim'), B.chest, 1, 1); }
  if (L.jacket) { const C = [[1.632, .118, .088], [1.665, .104, .083], [1.70, .096, .082], [1.722, .094, .081]]; for (const o of [0, -.005]) g.tube(C.map(([y, a, b]) => ({ c: [0, y, -.004], rx: a + .02 * K + o, rz: b + .012 * K + o, a: 2, b: 3, w: y > 1.69 ? .8 : 1, tilt: -.022 })), 26, sw(o ? 'inner' : 'trim'), 0, 0, o < 0); }
  else for (const s of [1, -1]) { const P = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, c = Math.cos(a), q = Math.sin(a); P.push([s * (.163 + .042 * K - .017 * c), 1.548 + (.082 + .012 * K) * c, .003 + (.079 + .022 * K) * q]); } g.pipe(P, P.map(() => .0066), 6, sw('trim'), B.chest, 1, 1); }
  /* neck and the top of the chest */
  g.m = MAT.skin; const nk = .0565 + .02 * K;
  g.tube([{ c: [0, 1.57, .014], rx: .14, rz: .092, a: 2 }, { c: [0, 1.61, .006], rx: .118 + .02 * K, rz: .078 + .01 * K, a: 2 }, { c: [0, 1.645, -.002], rx: .09 + .024 * K, rz: .068 + .012 * K, a: 2 }, { c: [0, 1.668, -.004], rx: nk * 1.3, rz: nk * 1.1, a: 2, b: 3, w: .8, k: [[60, 14, .004], [120, 14, .004]] }, { c: [0, 1.70, .001], rx: nk * 1.07, rz: nk * 1.04, a: 2, b: 3, w: .35, k: [[64, 12, .003], [116, 12, .003], [90, 8, .003]] }, { c: [0, 1.74, .006], rx: nk * 1.0, rz: nk * 1.02, a: 3, k: [[90, 9, .004]] }, { c: [0, 1.79, .004], rx: nk * .98, rz: nk, a: 3 }, { c: [0, 1.82, 0], rx: nk * .9, rz: nk * .9, a: 3 }], seg, (a, k) => on(AT.arm, a, .02 + k * .02));

  /* arms: deltoid, biceps, triceps, forearm */
  const ARM = [[.06, .02, -.036], [.052, .046, -.024], [.032, .064, -.010], [0, .0705, 0, [[0, 45, .008]]], [-.04, .0715, .001, [[0, 45, .0095]]], [-.09, .0645, 0, [[0, 40, .006], [270, 40, .003]]], [-.14, .0595, 0, [[90, 40, .004], [270, 46, .008]]], [-.19, .0575, 0, [[90, 42, .0085], [265, 46, .007]]], [-.24, .053, 0, [[90, 40, .006], [265, 40, .003]]], [-.285, .046, 0, [[90, 30, .001]]], [-.318, .0425, 0, [[270, 26, .0055]]], [-.352, .0455, 0, [[42, 48, .007], [215, 40, .003]]], [-.40, .0455, 0, [[45, 48, .0065], [220, 44, .004]]], [-.45, .0415, 0, [[45, 44, .004]]], [-.51, .0345, 0], [-.56, .0295, 0, [[0, 30, -.002], [180, 30, -.002]]], [-.6, .0275, 0, [[0, 30, -.0025], [180, 30, -.0025]]]];
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', u = J['ua' + S], ua = B['ua' + S], fa = B['fa' + S], ha = B['ha' + S];
    const RR = ARM.map(([y, r, o, k]) => { const t = clamp((-.262 - y) / .115), q = y > -.3 ? th : tf; return { c: [u[0] + o * s, u[1] + (y < 0 ? y * arm : y), u[2]], rx: r * q * (ref ? 1 : 1.07), rz: r * q * (ref ? 1.04 : 1.12), k: pump(k, s), a: y > 0 ? 2 : ua, b: y > 0 ? ua : fa, w: y > 0 ? clamp(y / .07) * .75 : 1 - t, y }; });
    const sl = L.sleeve === S || L.sleeve === 'both', wr = L.wrist === S || L.wrist === 'both', uvA = (a, k, r) => on(AT.arm, s > 0 ? a : (1.5 - a) % 1, .05 + (.06 - r.y) / .66 * .88);
    g.m = MAT.skin;
    if (ref) { g.m = MAT.cloth; g.tube(RR.slice(0, 8).map((r, i) => i > 2 ? Object.assign({}, r, { rx: r.rx * 1.22, rz: r.rz * 1.22 }) : r), seg, (a, k) => on(AT.jer, .05 + a * .2, .2 + k * .3)); g.m = MAT.skin; g.tube(RR.slice(6), seg, uvA); }
    else if (L.jacket) {                                                             // loose cloth all the way to the wrist
      const wr = [[20, 14, .004], [95, 12, .005], [160, 14, -.003], [230, 13, .005], [300, 12, -.003]]; g.m = MAT.cloth; g.tube(RR.slice(0, 16).map((r, i) => i < 2 ? Object.assign({}, r, { rx: r.rx * 1.05, rz: r.rz * 1.05 }) : Object.assign({}, r, { rx: r.rx * (i > 14 ? 1.12 : 1.13) + .013, rz: r.rz * (i > 14 ? 1.12 : 1.13) + .013, k: wr.map(([a, b, h]) => [a + i * 23, b, h * (i > 14 ? .4 : 1.3)]) })), seg, (a, k) => on(AT.sho, s > 0 ? a : (1.5 - a) % 1, .16 + k * .78)); g.m = MAT.skin; g.tube(RR.slice(14), seg, uvA);
    }
    else if (sl) { g.tube(RR.slice(0, 7), seg, uvA); g.m = MAT.cloth; g.tube(RR.slice(6, 16).map((r, i) => Object.assign({}, r, { rx: r.rx + (i ? .0025 : .004), rz: r.rz + (i ? .0025 : .004) })), seg, sw('sleeve')); g.m = MAT.skin; g.tube(RR.slice(15), seg, uvA); }
    else g.tube(RR, seg, uvA);
    if (L.elbow === S || L.elbow === 'both') { g.m = MAT.cloth; g.tube([[.062, .001], [.05, .008], [.018, .0125], [-.02, .0125], [-.05, .008], [-.06, .001]].map(([o, r]) => { const y = -.318 + o, i = Math.max(1, ARM.findIndex(q => q[0] <= y)), v = (y - ARM[i][0]) / (ARM[i - 1][0] - ARM[i][0]), R0 = lerp(ARM[i][1], ARM[i - 1][1], v) * (y > -.3 ? th : tf) * 1.1, t = clamp((-.262 - y) / .115); return { c: [u[0], u[1] + y * arm, u[2]], rx: R0 + r + .003, rz: R0 + r + .003, a: ua, b: fa, w: 1 - t }; }), 16, sw('elbow')); }
    if (wr) { g.m = MAT.cloth; const w = J['fa' + S], y = w[1] - FA * .84; g.tube([[.03, .031], [.026, .0385], [-.022, .0365], [-.027, .029]].map(([o, r]) => ({ c: [w[0], y + o, w[2]], rx: r * tf, rz: r * tf, a: fa })), 14, sw('wrist')); }
    /* hand: palm faces the thigh, thumb forward */
    const w = J['ha' + S], hs = (1.02 + .14 * K) * BIG, H = L.gloves ? 'glove' : 'skin', X = o => [w[0] + o[0] * s * hs, w[1] - o[1] * hs, w[2] + o[2] * hs], fs = hi ? 8 : 6; g.m = L.gloves ? MAT.cloth : MAT.skin; const uh = L.gloves ? sw(H) : (a, k) => on(AT.arm, a, .925);
    g.tube([[0, .0215, .029], [.03, .0195, .037], [.07, .018, .0445], [.098, .0135, .0425]].map(([y, x, z]) => ({ c: X([0, y, 0]), rx: x * hs, rz: z * hs, e: 2.7, a: ha })), 14, uh, 1, 1);
    [[-.033, .066, 24], [-.011, .080, 30], [.012, .084, 30], [.034, .074, 26]].forEach(([z, l]) => g.pipe([X([.002, .086, z]), X([-.001, .098 + l * .33, z * 1.05]), X([-.009, .098 + l * .68, z * 1.08]), X([-.018, .098 + l * .95, z * 1.08]), X([-.021, .098 + l, z * 1.08])], [.0108 * hs, .0108 * hs, .0098 * hs, .0084 * hs, .004 * hs], fs, uh, ha));
    g.pipe([X([-.002, .022, .026]), X([-.009, .046, .05]), X([-.014, .072, .066]), X([-.017, .094, .072]), X([-.018, .102, .073])], [.0155 * hs, .0148 * hs, .0118 * hs, .0098 * hs, .005 * hs], fs, uh, ha);
  }

  /* legs */
  const hem = ref ? .13 : { short: .775, mid: .655, long: .535 }[L.shorts || 'mid'], sock = { low: .165, mid: .265, high: .44 }[L.sock || 'mid'];
  const LEG = [[1.03, .066, 0], [.95, .086, 0, [[90, 50, .003]]], [.86, .092, 0, [[80, 45, .006], [270, 40, .003]]], [.77, .087, 0, [[60, 36, .007], [270, 40, .004]]], [.69, .076, 0, [[60, 30, .005], [128, 26, .005]]], [.635, .066, .001, [[55, 26, .004], [126, 24, .008]]], [.595, .0605, .003, [[90, 24, .008]]], [.56, .0585, .004, [[90, 22, .009]]], [.52, .054, .001, [[90, 18, .004], [270, 34, .003]]], [.47, .0545, -.004, [[270, 48, .008], [90, 14, .002]]], [.41, .0575, -.008, [[262, 48, .0115], [330, 30, .003]]], [.35, .0555, -.009, [[262, 48, .0095]]], [.28, .0465, -.007, [[265, 44, .004]]], [.21, .0385, -.005], [.14, .0345, -.004, [[270, 20, .003]]], [.09, .036, -.004, [[0, 18, .006], [180, 18, .007], [270, 18, .003]]], [.05, .035, -.002]];
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', x = J['th' + S][0], t = B['th' + S], h = B['sh' + S], f = B['ft' + S];
    const ring = ([y, r, z, k], add = 0) => { const u = clamp((.625 - y) / .125); const q = { c: [x, y, z], rx: r * tl + add, rz: r * tl * 1.03 + add, k: pump(k, s), a: t, b: h, w: 1 - u, y }; if (y < .16) { q.a = h; q.b = f; q.w = clamp((y - .06) / .09); } return q; };
    const mid = (y, add) => { const i = Math.max(1, LEG.findIndex(q => q[0] <= y)), a = LEG[i - 1], b = LEG[i], v = (y - b[0]) / (a[0] - b[0]); return ring([y, lerp(b[1], a[1], v), lerp(b[2], a[2], v), v > .5 ? a[3] : b[3]], add); };
    const uvL = (a, k, r) => on(AT.leg, s > 0 ? a : (1.5 - a) % 1, (1.03 - r.y) / 1.0);
    const pants = L.pantsOn === 1 || L.pantsOn === 2 && s < 0;
    if (!ref && !pants) {
      const i = LEG.findIndex(r => r[0] <= sock); g.m = L.tights ? MAT.cloth : MAT.skin; g.tube(LEG.slice(0, i).map(r => r[0] > hem + .05 ? Object.assign(ring(r, -r[1] * tl * .42), { k: 0 }) : ring(r)).concat([mid(sock)]), seg, uvL);       // thinner under the shorts so nothing pokes through
      g.m = MAT.cloth; g.tube([mid(sock, -.001), mid(sock - .004, .005), mid(sock - .03, .0045)].concat(LEG.slice(i).filter(r => r[0] < sock - .035).map(r => ring(r, .004))), seg, (a, k, r) => { const c = at('sock'); return [c[0], c[1] + (sock - r.y < .04 ? -.018 : .012)]; });
      if (L.stripes) for (const [k, o] of [['sock1', .035], ['sock2', .062], ['sock1', .089]]) { g.m = MAT.cloth; g.tube([mid(sock - o + .008, .0052), mid(sock - o, .0066), mid(sock - o - .008, .0052)], seg, sw(k)); }
      if (L.knee === S || L.knee === 'both') { g.m = MAT.cloth; g.tube([[.665, .001], [.655, .006], [.6, .0105], [.555, .012], [.5, .0095], [.465, .006], [.455, .001]].map(([y, k]) => mid(y, k)), seg, sw('knee')); }
    }
    /* shorts */
    g.m = MAT.cloth; const fold = [[20, 9, .006], [65, 9, -.005], [105, 9, .006], [150, 9, -.004], [200, 9, .005], [245, 9, -.005], [290, 9, .006], [335, 9, -.004]];
    const D = ref || pants ? [[1.03, .118, .5], [.9, .112, 1], [.75, .097, 1], [.6, .083, 1], [.45, .08, 1], [.3, .076, 1], [.15, .074, 1], [.1, .075, 1]] : [[1.03, .114, .45], [.955, .122, .75], [lerp(.955, hem, .45), .119, 1, .5], [hem + .03, .1225, 1, 1], [hem + .012, .1235, 1, 1], [hem, .123, 1, 1]];
    const DR = D.map(([y, r, w, q], i) => { const o = { c: [x + (ref || pants ? 0 : [-.012, -.011, -.002, .006, .007, .007][i]) * s, y, 0], rx: r * (.9 + .34 * K) * (y > .93 ? .95 : 1), rz: r * (.96 + .33 * K), e: 2.15, a: t, b: 0, w, y, k: q ? flip(fold.map(([a, b, h]) => [a, b, h * q]), s) : 0 }; if (pants) { o.rx *= y < .5 ? 1.02 : 1; o.k = flip(fold.map(([a, b, h]) => [a + i * 31, b, h * (y < .7 ? 1.25 : .7)]), s); } if ((ref || pants) && y < .66) { o.a = t; o.b = h; o.w = 1 - clamp((.625 - y) / .125); } return o; });
    g.tube(DR, hi ? 32 : 20, ref ? sw('pants') : (a, k) => on(AT.sho, s > 0 ? a : (1.5 - a) % 1, .16 + k * .84));
    if (!ref && !pants) { const r = DR[DR.length - 1]; g.tube([Object.assign({}, r, { rx: r.rx * .985, rz: r.rz * .985 }), Object.assign({}, r, { c: [r.c[0], hem + .07, 0], rx: r.rx * .62, rz: r.rz * .62, k: 0 })], 18, sw('inner'), 0, 0, 1); }
    /* sneakers */
    const sc = (.98 + .1 * K) * (ref ? 1 : 1.14), Z = [[-.092, .02, .07, .034], [-.084, .034, .108, .03], [-.05, .041, .152, .03], [-.012, .0435, .158, .03], [.03, .0455, .137, .03], [.065, .049, .11, .03], [.1, .053, .092, .03], [.14, .056, .077, .03], [.178, .053, .066, .031], [.206, .042, .055, .033], [.222, .022, .043, .036]], N2 = hi ? 18 : 12;
    const upper = (a, b, k, m = MAT.shoe) => { g.m = m; g.open(); for (let i = a; i < b; i++) for (let j = 0; j <= N2; j++) { const [z, w, hh, lo] = Z[i], q = j / N2 * Math.PI, c = Math.cos(q); g.v(x + Math.sign(c) * Math.abs(c) ** .8 * w * sc, (lo - .008) + Math.max(0, Math.sin(q)) ** .75 * (hh - lo + .008) * sc, z * sc + .004, at(k), f); } g.grid(b - a, N2 + 1); g.shut(); };
    upper(0, 4, 'shoe2'); upper(3, 8, 'shoe'); upper(7, 11, 'shoe2');
    g.m = MAT.rubber; g.tube([[0, .95, 0], [.004, 1.02, 0], [.014, 1.035, 0], [.03, 1.03, 0], [.037, .985, 0]].map(([y, k]) => ({ c: [x, y, .066 * sc], rx: .0545 * k * sc, rz: .164 * (k > 1 ? 1.01 : 1) * sc, e: 2.6, a: f, k: flip([[180, 26, -.004]], s) })), hi ? 28 : 20, sw(ref ? 'black' : 'sole'), 1, 1);
    if (!ref) { g.m = MAT.cloth; for (let i = 0; i < 5; i++) { const z = .036 + i * .021, hh = .132 - i * .0125; g.pipe([[x - .03 * sc, (hh - .018) * sc, z * sc], [x - .014, (hh + .003) * sc, z * sc + .002], [x + .014, (hh + .003) * sc, z * sc + .002], [x + .03 * sc, (hh - .018) * sc, z * sc]], [.0042, .0046, .0046, .0042], 5, sw('lace'), f); } }
  }
  /* seat of the shorts */
  g.m = MAT.cloth; g.tube([[1.128, .149, .112], [1.128, .1535, .1165], [1.098, .1555, .1185], [1.09, .16, .123], [1.04, .17, .130], [.985, .168, .124], [.94, .14, .1], [.91, .08, .07]].map(([y, a, b]) => ({ c: [0, y, Y * .02], rx: a + .04 * K + Y * .02, rz: b + .032 * K + Y * .055, e: 2.3, a: 0 })), hi ? 32 : 20, ref ? sw('pants') : (a, k) => on(AT.sho, Math.abs(((a * 2) % 2) - 1), k < .3 ? k * .12 : .06 + (k - .3) * .14), 0, 1);

  /* head */
  g.m = MAT.skin; g.open(); const su = hi ? 64 : 40, sv = hi ? 48 : 30, hx = B.head;
  for (let i = 0; i <= sv; i++) for (let j = 0; j <= su; j++) { const t = i / sv * Math.PI, q = j / su * 2 - 1, f = Math.sign(q) * (Math.abs(q) < .62 ? Math.abs(q) / .62 * 62 : 62 + (Math.abs(q) - .62) / .38 * 118) * RAD, p = skull(dir(t, f)); g.v(p[0], p[1], p[2], on(AT.head, fu(f), i / sv), hx); }
  g.grid(sv + 1, su + 1); g.shut();
  for (const s of [1, -1]) {                                                  // ears, then eyes
    g.open(); const E = 12, A = 10; for (let i = 0; i <= A; i++) for (let j = 0; j <= E; j++) { const a = i / A, q = j / E * TAU, r = 1 - a, rim = .5 + .5 * Math.cos(a * Math.PI * 3.1), px = .5 - .16 * Math.sin(q), y = Math.cos(q) * (.034 - .004 * Math.sin(q)) * r, z = Math.sin(q) * .019 * r - .003 - y * .28; g.v(s * (.0928 + .007 * rim + .006 * (1 - r) * 0 + .004 * Math.sin(q) * r * -1), 1.835 + y, z - .002, on(AT.head, .5 + s * .37, .5), hx); } g.grid(A + 1, E + 1); g.shut();
    g.m = MAT.eye; const c = skull(dir(86.6 * RAD, 19.5 * RAD * s)), er = .0172; g.blob([c[0] - s * .001, c[1], c[2] - .0105], [er * 1.04, er * .92, er], d => on(AT.eye, .5 + d[0] * .5, .5 - d[1] * .5), hx, 18, 12); g.m = MAT.skin;
  }
  hair(g, L.hat ? Object.assign({}, L, { hair: L.hair === 'braids' || L.hair === 'long' || L.hair === 'dreads' ? L.hair : 'bald' }) : L, hi);
  const band = (t0, t1, off, uv, m = MAT.cloth) => { g.m = m; g.open(); for (const [t, o] of [[t0, .002], [t0 + .6, off], [(t0 + t1) / 2, off + .002], [t1 - .6, off], [t1, .002]]) for (let j = 0; j <= 36; j++) { const f = (j / 36 * 2 - 1) * Math.PI, a = Math.abs(f), p = skull(dir((t + 11 * ease(clamp((a - .8) / 1.4))) * RAD, f), o); g.v(p[0], p[1], p[2], uv, hx); } g.grid(5, 37); g.shut(); };
  if (L.hat) {                                                                      // a beanie with a cuff, or a durag with the tails out back
    const bn = L.hat === 'beanie', ln = f => { const a = Math.abs(f) / RAD; return (bn ? lerp(60, 92, ease(clamp((a - 20) / 90))) : lerp(56, 112, ease(clamp((a - 25) / 100)))) * RAD; }; g.m = MAT.cloth; g.open();
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 36; j++) { const f = (j / 36 * 2 - 1) * Math.PI, k = i / 14, t = k * ln(f), p = skull(dir(t, f), (bn ? .017 + .012 * (1 - k) : .0075) + (bn && k > .72 ? .008 * ease((k - .72) / .1) : 0) + (k > .98 ? -.006 : 0), 1); g.v(p[0], p[1] + (bn ? .02 * (1 - k) ** 2 : 0), p[2], bn && k > .72 ? at('trim') : at('hat'), hx); } g.grid(15, 37); g.shut();
    if (!bn) { band(60, 65, .0105, at('hat')); for (const q of [-1, 1]) g.pipe([[q * .012, 1.79, -.118], [q * .03, 1.74, -.135], [q * .042, 1.68, -.138], [q * .05, 1.615, -.128]], [.010, .013, .014, .007], 6, sw('hat'), hx, .35); }
  }
  if (L.mask) {                                                                      // the kind they wear over a broken nose
    g.m = L.mask === 'clear' ? MAT.eye : MAT.rubber; const N4 = 30, M4 = 16, V0 = []; g.open(); const s0 = g.n; for (let i = 0; i <= M4; i++) for (let j = 0; j <= N4; j++) { const a = lerp(-74, 74, j / N4), e = lerp(19, -21 + 7 * Math.abs(a) / 74, i / M4), p = skull(dir((90 - e) * RAD, a * RAD), .0062); g.v(p[0], p[1], p[2], at('mask'), hx); V0.push([a, e]); }
    for (let i = 0; i < M4; i++) for (let j = 0; j < N4; j++) { const [a, e] = V0[i * (N4 + 1) + j], da = (Math.abs(a + 2.5) - 20) / 12.5, de = (e - 1.5) / 6.6; if (da * da + de * de < 1) continue; const q = s0 + i * (N4 + 1) + j; g.i.push(q, q + N4 + 1, q + 1, q + 1, q + N4 + 1, q + N4 + 2); } g.shut(); band(80, 86, .005, at('black'), MAT.rubber);
  }
  if (L.band && !L.hat) band(52, 68, { afro: .024, mini: .016, nappy: .014, braids: .011, curly: .014 }[L.hair] || .0075, at('band'));
  if (L.goggles || L.glasses) {
    const big = L.glasses === 2 ? 1.5 : L.glasses ? 1.02 : 1.12, y = 1.8495;
    for (const s of [1, -1]) { const P = []; for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, c = Math.cos(a), q = Math.sin(a); P.push([s * .0325 + Math.sign(c) * Math.abs(c) ** .8 * .0265 * big, y + Math.sign(q) * Math.abs(q) ** .8 * .0205 * big, .1075 - Math.abs(s * .0325 + c * .026) * .16]); } g.m = MAT.rubber; g.pipe(P, P.map(() => L.goggles ? .0042 : .0026), 6, sw('black'), hx, 1, 1); if (L.goggles || L.glasses === 2) { g.m = MAT.eye; g.blob([s * .0325, y, .0995], [.0245 * big, .0185 * big, .007], at('lens'), hx, 16, 8); } }
    g.m = MAT.rubber; g.pipe([[-.009, y + .004, .1095], [0, y + .006, .112], [.009, y + .004, .1095]], [.003, .003, .003], 6, sw('black'), hx); band(L.goggles ? 83 : 85.5, L.goggles ? 90 : 88, .004, at('black'), MAT.rubber);
  }
  if (L.shades) { g.m = MAT.eye; g.blob([0, 1.8495, .087], [.072, .021, .024], at('black'), hx, 22, 8); band(85, 88, .004, at('black'), MAT.rubber); }
  if (L.horns) { g.m = MAT.rubber; for (const s of [1, -1]) { const P = [], Q = [], N3 = 30; for (let i = 0; i <= N3; i++) { const t = i / N3, a = -.35 + t * 3.7; P.push([s * (.043 + .05 * t + .022 * Math.sin(t * 3)), 1.948 + .088 * Math.sin(a) + .03, .038 - .092 * (1 - Math.cos(a)) * .92]); Q.push((.027 * (1 - t) ** .72 + .002) * (1 + .085 * Math.sin(i * 1.9))); } g.pipe(P, Q, 12, (a, k) => { const c = cell('horn'); return [(c[0] + 6 + a * 52) / 1024, (c[1] + 3 + k * 36) / 1024]; }, hx); } }
  if (L.chain) { g.m = MAT.metal; const P = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = Math.max(0, Math.sin(a)); P.push([Math.cos(a) * .1, 1.645 - .1 * q ** 1.3, Math.sin(a) * .092 + .036 * q + .006]); } g.pipe(P, P.map((p, i) => .0052 * (1 + .2 * Math.sin(i * 2.6))), 6, sw('chain'), B.chest, 1, 1); g.blob([0, 1.525, .144 + .03 * K], [.017, .021, .006], at('chain'), B.chest); }
  if (L.whistle) { g.m = MAT.cloth; g.pipe([[.05, 1.64, .05], [.035, 1.54, .125], [.01, 1.45, .15 + Y * .04]], [.003, .003, .003], 5, sw('black'), B.chest); g.m = MAT.metal; g.blob([0, 1.44, .16 + Y * .06], [.016, .011, .011], at('gold'), B.chest); }
  if (L.phone) { g.m = MAT.eye; const w = J.haR; g.tube([[-.17], [-.02]].map(([y]) => ({ c: [w[0] + .024, w[1] + y + .02, w[2] + .012], rx: .005, rz: .038, e: 8, a: B.haR })), 12, sw('black'), 1, 1); }

  const s = ht / 2, V = (a, b, r, k) => [a, b, r, k], caps = [V([0, 1.05, 0], [0, 1.5, 0], .14, .5), V([0, 1.84, 0], [0, 1.88, 0], .09, .7)];
  for (const S of ['L', 'R']) caps.push(V(J['ua' + S], J['fa' + S], .055, .4), V(J['fa' + S], J['ha' + S], .04, .22), V(J['th' + S], J['sh' + S], .09, .5), V(J['sh' + S], J['ft' + S], .05, .3));
  caps.push(V([-lx, hem + .1, 0], [lx, hem + .1, 0], .12, .35));
  const geo = g.done(s, caps), out = { geo, J: {}, s, UA: UA * s, FA: FA * s, n: geo.i.length }; for (const k in J) out.J[k] = J[k].map(v => v * s);
  if (L.crown) { const c = new Geo(); c.m = MAT.metal; for (const o of [0, -.004]) { c.open(); for (const r of [0, 1, 2]) for (let j = 0; j <= 48; j++) { const a = j / 48 * TAU, q = (j % 6) / 6, sp = r === 2 ? .035 + .05 * (1 - Math.abs(q * 2 - 1)) : r === 1 ? .018 : 0, R1 = .104 + o + sp * .14; c.v(Math.cos(a) * R1, 1.934 + sp, Math.sin(a) * R1 * 1.14, at('gold'), hx); } c.grid(3, 49); c.shut(o < 0); } for (let j = 0; j < 8; j++) { const a = (j + .5) / 8 * TAU, R1 = .113; c.blob([Math.cos(a) * R1, 2.024, Math.sin(a) * R1 * 1.14], [.008, .008, .008], at(j % 2 ? 'gold' : 'white'), hx, 8, 6); } out.crown = c.done(s); }
  if (L.hood) { const c = new Geo(); c.m = MAT.cloth; const ln = f => { const a = Math.abs(f) / RAD; return (a < 40 ? 43 : a < 95 ? lerp(43, 150, ease((a - 40) / 55)) : 152) * RAD; }; for (const o of [0, -.006]) { c.open(); for (let i = 0; i <= 14; i++) for (let j = 0; j <= 40; j++) { const f = (j / 40 * 2 - 1) * Math.PI, k = i / 14, p = skull(dir(k * ln(f), f), .021 + o + .014 * k + .016 * clamp(1 - Math.abs(f)), 1); c.v(p[0], p[1], p[2] - .006, at('hood'), hx); } c.grid(15, 41); c.shut(o < 0); } c.blob([0, 1.69, -.045], [.125, .055, .085], at('hood'), B.chest, 22, 10, (d, t, f) => 1 + .05 * wob(f * 3, t * 4)); out.hood = c.done(s); }
  return out;
};

/* ---------- paint ---------- */
const tone = BP.tone = (h, k) => { const c = BP.rgb(h).map(v => clamp(k < 0 ? v * (1 + k) : v + (1 - v) * k)); return `rgb(${c.map(v => Math.round(v * 255)).join()})`; };
const mixc = (a, b, k) => { const p = BP.rgb(a), q = BP.rgb(b); return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], k) * 255)).join()})`; };
const FONT = BP.FONT = '"Anton","Impact","Haettenschweiler","Arial Narrow Bold",sans-serif';
/* S: 1 = 1024 sheet, .5 = 512. Returns the colours and the bumps */
BP.paintBody = function (c, L, team, o = {}) {
  const S = o.S || .5, r = new Rng(c.n), mk = () => { const e = document.createElement('canvas'); e.width = e.height = 1024 * S; const x = e.getContext('2d', { willReadFrequently: true }); x.scale(S, S); return [e, x]; }, [E, x] = mk(), [Hc, h] = mk();
  const main = o.away ? team.c : team.a, side = team.b, trim = o.away ? team.a : team.c;
  x.fillStyle = L.skin; x.fillRect(0, 0, 1024, 1024); h.fillStyle = '#808080'; h.fillRect(0, 0, 1024, 1024);
  if (L.jacket) jacket(x, h, c, team, main, side, trim, o.away); else if (L.retro) throwback(x, h, c, team, o.away); else if (L.top) { x.fillStyle = L.top; x.fillRect(0, 0, 1024, 384); if (L.logo) word(x, L.logo, 768, 150, 90, 1.5, tone(L.top, .7), tone(L.top, -.5), 8); } else if (L.ref) { x.fillStyle = '#ecebe8'; x.fillRect(0, 0, 1024, 384); x.fillStyle = '#17161a'; for (let i = 0; i < 24; i++) x.fillRect(i * 42.667, 0, 21.3, 384); } else jersey(x, h, c, team, main, side, trim, o.away);
  folds(h, r, 0, 0, 1024, 384, 30, [150, 384], 1); { const R9 = L.retro ? retroC(team, o.away) : null; shorts(x, h, r, L.ref ? '#17161a' : R9 ? R9[0] : L.fit === 'warm' ? warmC(team, main, o.away) : main, R9 ? R9[1] : side, R9 ? R9[2] : trim, L.retro); } limbs(x, h, r, L); face(x, h, r, L);
  const put = (k, v) => { const p = cell(k); x.fillStyle = v; x.fillRect(p[0], p[1], 64, 42); }, sk = L.skin, white = '#eceae6';
  for (const [k, v] of Object.entries({ skin: sk, hair: L.hairC || '#15100d', main, side, trim: L.top ? tone(L.top, -.3) : L.ref ? '#17161a' : L.retro ? retroC(team, o.away)[1] : trim, shoe: L.ref ? '#121114' : L.shoe, shoe2: L.ref ? '#121114' : L.shoe2, sole: L.sole || white, sock: L.sockC || white, band: L.band || trim, wrist: L.wristC || trim, sleeve: L.sleeveC || '#17120f', knee: L.kneeC || '#19181b', elbow: L.kneeC || '#19181b', hat: L.hatC || (L.hat === 'beanie' ? side : '#17151a'), mask: L.mask === 'clear' ? '#9fb0ba' : '#121015', tee: L.teeC || white, sock1: main === team.c ? team.a : main, sock2: side, gold: '#d9a02c', black: '#0c0b0e', white, glove: L.gloves || sk, lens: L.goggles ? '#5c7f94' : '#a9bcc6', inner: tone(L.retro ? retroC(team, o.away)[0] : main, -.72), chain: '#e0b04a', hood: tone(main === team.c ? team.a : main, -.12), grey: '#77777c', lace: white, rubber: '#222', pants: L.pants || '#17161a' })) put(k, v);
  { const p = cell('sock'); x.fillStyle = side; x.fillRect(p[0], p[1] + 8, 64, 5); x.fillStyle = L.ref ? '#121114' : trim; x.fillRect(p[0], p[1] + 16, 64, 5); }
  { const p = cell('horn'), G = x.createLinearGradient(0, p[1], 0, p[1] + 42); G.addColorStop(0, '#5f4a33'); G.addColorStop(.5, '#b79a6c'); G.addColorStop(1, '#e8dcc0'); x.fillStyle = G; x.fillRect(p[0], p[1], 64, 42); x.fillStyle = 'rgba(60,40,22,.45)'; for (let i = 0; i < 12; i++) x.fillRect(p[0], p[1] + 3 + i * 3.2, 64, 1.3); }
  return { tex: E, nm: bumps(Hc, S) };
};
function soften(d, n, w, h) { const t = new Float32Array(d.length); for (let k = 0; k < n; k++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (d[i] * 2 + d[i - (x ? 1 : 0)] + d[i + (x < w - 1 ? 1 : 0)]) * .25; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; d[i] = (t[i] * 2 + t[i - (y ? w : 0)] + t[i + (y < h - 1 ? w : 0)]) * .25; } } return d; }
/* heights to a bump map, with shade in the creases */
function bumps(cv, S) {
  const w = cv.width, d = cv.getContext('2d').getImageData(0, 0, w, w).data, H = new Float32Array(w * w), o = new Uint8Array(w * w * 4); for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255;
  soften(H, 2, w, w); const lo = soften(H.slice(), S > .6 ? 7 : 4, w, w), K = 5.2 * S * 1.6;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = y * w + x, l = H[x ? i - 1 : i], r = H[x < w - 1 ? i + 1 : i], u = H[y ? i - w : i], b = H[y < w - 1 ? i + w : i], q = i * 4; o[q] = clamp(.5 + (l - r) * K * .5) * 255; o[q + 1] = clamp(.5 + (u - b) * K * .5) * 255; o[q + 2] = clamp(1 - Math.max(0, lo[i] - H[i]) * 5.5) * 255; o[q + 3] = d[i * 4 + 1]; }
  return { width: w, height: w, data: o };
}
/* a soft ridge or crease */
function crease(h, pts, w, a) { h.lineCap = 'round'; h.lineJoin = 'round'; for (let k = 0; k < 6; k++) { h.strokeStyle = a > 0 ? `rgba(255,255,255,${a / 6})` : `rgba(0,0,0,${-a / 6})`; h.lineWidth = w * (1 - k / 6.5); h.beginPath(); h.moveTo(pts[0], pts[1]); if (pts.length === 6) h.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else h.lineTo(pts[2], pts[3]); h.stroke(); } }
function folds(h, r, X, Y, W, H, n, span, k) {
  h.save(); h.beginPath(); h.rect(X, Y, W, H); h.clip();
  for (let i = 0; i < n; i++) { const x = X + (i + r.r(.1, .9)) / n * W, y0 = Y + r.r(span[0], span[0] + (span[1] - span[0]) * .45), y1 = Y + r.r(span[0] + (span[1] - span[0]) * .6, span[1] + 20), sx = r.r(-34, 34), w = r.r(11, 26); crease(h, [x, y0, x + sx * .3, (y0 + y1) / 2, x + sx, y1], w, .30 * k); crease(h, [x + w * .8, y0 + 12, x + w * .8 + sx * .3, (y0 + y1) / 2, x + w * .8 + sx, y1], w, -.30 * k); }
  for (let i = 0; i < n * .5; i++) { const x = X + r.r(0, W), y = Y + r.r(span[0] + (span[1] - span[0]) * .3, span[1]), l = r.r(30, 90), b = r.r(-16, 16); crease(h, [x, y, x + l / 2, y + b, x + l, y + b * .3], r.r(8, 17), .2 * k * (i % 2 ? 1 : -1)); }
  h.restore();
}
function word(x, t, cx, cy, px, wide, fill, line, lw) { x.save(); x.translate(cx, cy); x.scale(wide, 1); x.font = `400 ${px}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (line) { x.strokeStyle = line; x.lineWidth = lw; x.strokeText(t, 0, 0); } x.fillStyle = fill; x.fillText(t, 0, 0); x.restore(); }
function jersey(x, h, c, team, main, side, trim, away) {
  const id = team.id, W = 1024, H = 384, S3 = [0, 512, 1024]; x.fillStyle = main; x.fillRect(0, 0, W, H);
  const strip = (col, a, b, y = 0) => { x.fillStyle = col; for (const s of S3) x.fillRect(s + a, y, b - a, H - y); };
  if (id === 'chi') { strip(side, -46, 46, 70); strip(trim, -54, -46, 70); strip(trim, 46, 54, 70); }
  else if (id === 'la') { x.fillStyle = side; for (const s of S3) { x.beginPath(); x.moveTo(s - 26, 60); x.lineTo(s + 26, 60); x.lineTo(s + 66, H); x.lineTo(s - 66, H); x.fill(); } x.fillRect(0, 358, W, 9); }
  else if (id === 'bay') { const wave = (y, a, p, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, y + a * Math.sin(i / W * TAU * 8 + p)); x.lineTo(W, H); x.fill(); }; wave(296, 20, 0, tone(main, -.3)); wave(332, 16, 1, side); }
  else if (id === 'mia') { const G = x.createLinearGradient(0, 180, 0, H); G.addColorStop(0, main); G.addColorStop(1, side); x.fillStyle = G; x.fillRect(0, 180, W, H); strip(team.c, -11, 11, 60); }
  else if (id === 'sea') { x.fillStyle = side; for (const s of S3) { x.beginPath(); x.moveTo(s - 8, 60); x.lineTo(s + 44, 60); x.lineTo(s + 8, 195); x.lineTo(s + 48, 195); x.lineTo(s - 44, H); x.lineTo(s - 12, 226); x.lineTo(s - 48, 226); x.fill(); } }
  else if (id === 'bos') { strip(trim, -44, 44, 60); strip(main, -34, 34, 60); strip(side, -10, 10, 60); x.fillStyle = side; x.fillRect(0, H - 40, W, 7); }
  else if (id === 'tex') { strip(side, -48, 48, 60); for (const s of S3) for (let y = 74; y < H; y += 44) { x.fillStyle = trim; x.beginPath(); x.moveTo(s, y); x.lineTo(s + 34, y + 22); x.lineTo(s, y + 44); x.lineTo(s - 34, y + 22); x.fill(); x.fillStyle = main; x.beginPath(); x.moveTo(s, y + 10); x.lineTo(s + 18, y + 22); x.lineTo(s, y + 34); x.lineTo(s - 18, y + 22); x.fill(); } }
  else if (id === 'phi') { strip(side, -44, 44, 60); strip(trim, -50, -44, 60); strip(trim, 44, 50, 60); x.fillStyle = trim; for (let i = 0; i < 26; i++) { const X = i * 39.4 + 20, Y = 336; x.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - 1.571, r = k % 2 ? 4.6 : 11; x[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r); } x.fill(); } }
  else if (id === 'den') { for (const [y, h2, n, col, p] of [[318, 66, 7, tone(main, -.32), .3], [338, 50, 9, side, 1.7], [356, 34, 12, trim, .8]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= n * 2; i++) x.lineTo(i / (n * 2) * W, i % 2 ? y - h2 * (.6 + .4 * Math.sin(i * 2.3 + p)) * .8 : y + 8); x.lineTo(W, H); x.fill(); } strip(trim, -7, 7, 60); }
  else if (id === 'ny') { strip(side, -40, 40, 60); x.fillStyle = trim; for (let i = 0; i < W; i += 42.667) x.fillRect(i, 0, 2.4, H); }
  x.fillStyle = side; x.fillRect(0, H - 13, W, 13);
  const ink = away ? team.a : id === 'mia' ? '#f6f4f0' : team.c, line = id === 'mia' ? team.b : side, big = c.nick.length > 9 ? 34 : 42;
  for (const [ctx, a, b] of [[x, ink, line], [h, '#9c9c9c', '#949494']]) { word(ctx, team.name.toUpperCase(), 768, 128, 50, 1.55, a, b, 9); word(ctx, String(c.num), 768, 228, 118, 1.5, a, b, 16); word(ctx, c.nick.toUpperCase(), 256, 92, big, 1.5, a, b, 8); word(ctx, String(c.num), 256, 214, 148, 1.5, a, b, 18); }
}
/* warm-ups: darker than the uniform, a zipper up the front, stripes over the shoulders */
const warmC = (T, main, away) => { if (away) return mixc(T.c, '#d9d6ce', .5); const v = BP.rgb(T.a), dk = v[0] * .3 + v[1] * .6 + v[2] * .1; return dk > .12 && dk < .75 ? tone(T.a, -.30) : dk <= .12 ? tone(T.a, .07) : T.b; };
function jacket(x, h, c, T, main, side, trim, away) {
  const W = 1024, H = 384, col = warmC(T, main, away); x.fillStyle = col; x.fillRect(0, 0, W, H); x.fillStyle = T.b === col ? T.c : side; for (const s of [0, 512, 1024]) { x.fillRect(s - 26, 40, 52, H); x.fillStyle = trim; x.fillRect(s - 32, 40, 6, H); x.fillRect(s + 26, 40, 6, H); x.fillStyle = side; } x.fillRect(0, 34, W, 9); x.fillStyle = trim; x.fillRect(0, 45, W, 4);
  x.fillStyle = tone(col, -.5); x.fillRect(764, 0, 8, H); x.fillStyle = '#c9c6bf'; for (let y = 4; y < H; y += 7) { x.fillRect(765, y, 3, 3.5); x.fillRect(768.5, y + 3.5, 3, 3.5); } h.fillStyle = '#5c5c5c'; h.fillRect(761, 0, 14, H); x.fillStyle = tone(col, -.35); x.fillRect(0, H - 20, W, 20); for (const p of [660, 844]) { x.fillStyle = tone(col, -.45); x.fillRect(p - 3, 236, 34, 66); }
  const ink = away ? T.a : T.c, line = T.id === 'mia' ? T.b : tone(col, -.6); for (const [ctx, a, b] of [[x, ink, line], [h, '#9c9c9c', '#949494']]) { word(ctx, T.name.toUpperCase(), 256, 128, 58, 1.5, a, b, 9); word(ctx, c.nick.toUpperCase(), 256, 214, c.nick.length > 9 ? 40 : 50, 1.5, a, b, 9); word(ctx, String(c.num), 846, 142, 62, 1.4, a, b, 9); word(ctx, T.name[0], 690, 142, 62, 1.5, a, b, 9); }
}
/* throwbacks: cream and faded team colors, big rounded stripes, the city across the chest */
const retroC = (T, away) => { const cream = mixc(T.c, '#f2e6c8', .6), o = T.old || [tone(mixc(T.a, '#8a6a4a', .16), .05), cream, tone(mixc(T.b, '#8a6a4a', .14), .05)]; return away ? [cream, o[0], o[2]] : o; };
function throwback(x, h, c, T, away) {
  const [m, s, t] = retroC(T, away), W = 1024, H = 384, k = (T.id.charCodeAt(0) + T.id.charCodeAt(1)) % 3; x.fillStyle = m; x.fillRect(0, 0, W, H);
  for (const q of [0, 512, 1024]) { x.fillStyle = t; x.fillRect(q - 70, 50, 140, H); x.fillStyle = s; x.fillRect(q - 54, 50, 108, H); x.fillStyle = m; x.fillRect(q - 36, 50, 72, H); x.fillStyle = t; x.fillRect(q - 18, 50, 36, H); }
  if (k === 0) { x.fillStyle = s; x.fillRect(0, 262, W, 10); x.fillStyle = t; x.fillRect(0, 278, W, 10); } else if (k === 1) { x.globalAlpha = .55; x.fillStyle = s; for (let i = 0; i < W; i += 34) x.fillRect(i, 0, 2, H); x.globalAlpha = 1; } else { x.strokeStyle = s; x.lineWidth = 9; for (const q of [256, 768]) { x.beginPath(); x.moveTo(q - 190, 330); x.quadraticCurveTo(q, 268, q + 190, 330); x.stroke(); } }
  const arc = (ctx, w, cx, cy, px, fill, line) => { const n = w.length, sp = Math.min(px * .74, 330 / n); [...w].forEach((ch, i) => { const u = i - (n - 1) / 2; ctx.save(); ctx.translate(cx + u * sp, cy + u * u * (22 / (n * n / 4 + 1))); ctx.rotate(u * .055); word(ctx, ch, 0, 0, px, 1.25, fill, line, 8); ctx.restore(); }); };
  for (const [ctx, a, b] of [[x, s, t], [h, '#9c9c9c', '#949494']]) { arc(ctx, T.tag || T.city.split(' ')[0].toUpperCase(), 768, 112, 58, a, b); word(ctx, String(c.num), 768, 216, 128, 1.45, a, b, 14); word(ctx, c.nick.toUpperCase(), 256, 92, c.nick.length > 9 ? 34 : 42, 1.5, a, b, 7); word(ctx, String(c.num), 256, 214, 146, 1.5, a, b, 16); }
}
function shorts(x, h, r, main, side, trim, retro) {
  const [X, Y, W, H] = AT.sho; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = main; x.fillRect(X, Y, W, H);
  x.fillStyle = side; x.fillRect(X, Y, 46, H); x.fillRect(X + W - 46, Y, 46, H); x.fillStyle = trim; x.fillRect(X + 46, Y, 7, H); x.fillRect(X + W - 53, Y, 7, H); x.fillStyle = side; x.fillRect(X, Y + H - 14, W, 14); x.fillStyle = trim; x.fillRect(X, Y + H - 20, W, 6); x.fillStyle = trim; x.fillRect(X, Y, W, retro ? 15 : 9); if (retro) { x.fillStyle = side; x.fillRect(X, Y + 15, W, 6); } x.restore();
  folds(h, r, X, Y, W, H, 15, [16, 190], 1.15);
}
const spots = (x, r, A, n, col, a, s0, s1) => { x.fillStyle = col; for (let i = 0; i < n; i++) { x.globalAlpha = a * r.r(.3, 1); x.beginPath(); x.arc(A[0] + r.r(0, A[2]), A[1] + r.r(0, A[3]), r.r(s0, s1), 0, TAU); x.fill(); } x.globalAlpha = 1; };
function limbs(x, h, r, L) {
  const sk = L.skin, dk = tone(sk, -.4), lt = tone(sk, .16);
  for (const A of [AT.arm, AT.leg]) { x.save(); x.beginPath(); x.rect(...A); x.clip(); x.fillStyle = sk; x.fillRect(...A); spots(x, r, A, 60, dk, .06, 10, 34); spots(x, r, A, 50, lt, .06, 8, 26); spots(x, r, A, 220, dk, .10, .6, 1.5); x.restore(); }
  /* the lines between muscles. across = angle: 0 outside, 1/4 front, 1/2 inside, 3/4 back. down = along the limb */
  const P = (A, u, v) => [A[0] + 3 + u * (A[2] - 6), A[1] + 3 + v * (A[3] - 6)], cut = (A, a, b, c, w, k) => crease(h, [...P(A, ...a), ...P(A, ...b), ...P(A, ...c)], w, k), a = AT.arm, l = AT.leg;
  cut(a, [.12, .2], [.16, .3], [.06, .36], 13, -.34); cut(a, [.88, .2], [.85, .3], [.94, .37], 13, -.3); cut(a, [.04, .3], [.05, .42], [.08, .52], 12, -.26); cut(a, [.46, .26], [.46, .4], [.44, .52], 12, -.28); cut(a, [.25, .32], [.27, .42], [.25, .5], 26, .2); cut(a, [.7, .28], [.69, .38], [.72, .46], 20, .18); cut(a, [.8, .34], [.76, .42], [.76, .5], 9, -.22); cut(a, [.2, .56], [.24, .66], [.3, .78], 10, -.22); cut(a, [.62, .55], [.66, .7], [.7, .86], 10, -.2);
  for (const [u, v] of [[.16, .6], [.3, .62], [.42, .6]]) cut(a, [u, v], [u + .05, v + .12], [u + .01, v + .3], 3.4, .2);
  cut(l, [.12, .12], [.13, .24], [.16, .36], 13, -.22); cut(l, [.36, .16], [.37, .28], [.33, .37], 13, -.24); cut(l, [.25, .14], [.24, .26], [.25, .35], 30, .14); cut(l, [.17, .41], [.16, .46], [.19, .51], 9, -.3); cut(l, [.33, .41], [.34, .46], [.31, .51], 9, -.3); cut(l, [.25, .42], [.25, .45], [.25, .49], 24, .24); cut(l, [.27, .52], [.28, .68], [.27, .86], 7, .24); cut(l, [.6, .56], [.62, .64], [.66, .71], 10, -.24); cut(l, [.92, .56], [.9, .65], [.84, .72], 10, -.24); cut(l, [.75, .54], [.75, .6], [.75, .68], 7, -.2); cut(l, [.75, .74], [.75, .84], [.75, .92], 10, .24);
  if (L.tights) { const [X, Y, W, H] = l; x.fillStyle = L.tights; x.fillRect(X, Y, W, H); x.strokeStyle = tone(L.tights, BP.rgb(L.tights)[0] > .5 ? -.25 : .3); x.lineWidth = 2; for (const u of [.02, .5, .98]) { x.beginPath(); x.moveTo(X + u * W, Y); x.bezierCurveTo(X + u * W + 14, Y + H * .3, X + u * W - 14, Y + H * .6, X + u * W, Y + H); x.stroke(); } }
  if (L.tat && !L.jacket) { x.save(); x.beginPath(); x.rect(...a); x.clip(); x.strokeStyle = tone(sk, -.72); x.fillStyle = tone(sk, -.72); x.globalAlpha = .72; for (let i = 0; i < 34; i++) { const [u, v] = P(a, r.f(), r.r(.14, .86)), q = r.r(5, 15); x.lineWidth = r.r(1.2, 3); x.beginPath(); const k = r.i(0, 3); if (k === 0) { x.arc(u, v, q, 0, r.r(3, 6)); } else if (k === 1) { x.moveTo(u, v - q); x.lineTo(u + q * .4, v + q); x.lineTo(u - q * .5, v); x.closePath(); x.fill(); } else { x.moveTo(u - q, v); x.bezierCurveTo(u - q, v - q * 1.6, u + q, v + q * 1.6, u + q, v); } x.stroke(); } x.restore(); }
}
/* faces. a = degrees from the nose, e = degrees up */
const FX = a => fu(a * RAD) * 506 + 3, FY = e => 387 + (90 - e) / 180 * 506;
function face(x, h, r, L) {
  const sk = L.skin, hc = L.hairC || '#15100d', F = L.face || 'cool', A = AT.head, dk = tone(sk, -.42), lt = tone(sk, .2), rd = mixc(sk, '#8e2a1c', .4), old = /^#[c-f]/.test(hc) && L.ref;
  for (const c of [x, h]) { c.save(); c.beginPath(); c.rect(...A); c.clip(); } x.fillStyle = sk; x.fillRect(...A);
  const soft = (a, e, w, q, col, k) => { x.save(); x.translate(FX(a), FY(e)); x.scale(1, q / w); const g = x.createRadialGradient(0, 0, 0, 0, 0, w), c = col.replace('rgb', 'rgba'); g.addColorStop(0, c.replace(')', `,${k})`)); g.addColorStop(.6, c.replace(')', `,${k * .45})`)); g.addColorStop(1, c.replace(')', ',0)')); x.fillStyle = g; x.fillRect(-w, -w, w * 2, w * 2); x.restore(); };
  spots(x, r, A, 90, dk, .05, 12, 36); spots(x, r, A, 60, rd, .045, 10, 30);
  for (const s of [1, -1]) { soft(20 * s, 4, 30, 24, dk, .55); soft(20 * s, -5, 24, 12, dk, .3); soft(34 * s, -12, 34, 26, rd, .26); soft(46 * s, -30, 34, 34, dk, .26); soft(38 * s, 4, 26, 18, lt, .16); soft(9 * s, -16, 11, 9, rd, .3); soft(90 * s, -5, 26, 40, rd, .3); }
  soft(0, 30, 70, 34, lt, .16); soft(0, -14, 14, 12, lt, .18); soft(0, -21.5, 14, 6, dk, .42); soft(0, -41, 24, 8, dk, .32); soft(0, -53, 24, 14, lt, .1); soft(0, -72, 90, 30, dk, .5);
  spots(x, r, A, 700, dk, .13, .5, 1.3); spots(h, r, A, 900, '#707070', .5, .7, 1.8); spots(h, r, A, 700, '#949494', .5, .7, 1.8);
  /* scalp */
  const line = () => { x.beginPath(); x.moveTo(0, A[1]); for (let a = -180; a <= 180; a += 3) x.lineTo(FX(a), FY(90 - hairline(a * RAD) / RAD) + r.r(-1.5, 1.5)); x.lineTo(512, A[1]); x.closePath(); };
  if (L.hair !== 'bald') { x.fillStyle = hc; line(); x.globalAlpha = /fade|buzz|waves/.test(L.hair) ? .45 : .8; x.fill(); if (/fade|buzz/.test(L.hair)) { x.save(); x.clip(); const G = x.createLinearGradient(0, FY(38), 0, FY(4)); G.addColorStop(0, hc); G.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 1; x.fillStyle = G; x.fillRect(0, A[1], 512, 400); x.restore(); } x.globalAlpha = 1; } else { x.fillStyle = dk; line(); x.globalAlpha = .10; x.fill(); x.globalAlpha = 1; }
  /* beard: thousands of short hairs */
  const strand = (ctx, a, e, l, col, k, w) => { ctx.strokeStyle = col; ctx.globalAlpha = k; ctx.lineWidth = w; const X = FX(a), Y = FY(e), q = r.r(-.5, .5); ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + q * l, Y + l); ctx.stroke(); ctx.globalAlpha = 1; };
  const grow = (n, test, l, k) => { for (let i = 0; i < n; i++) { const a = r.r(-88, 88), e = r.r(-76, 4), w = test(Math.abs(a), e); if (w > r.f()) strand(x, a, e, l, hc, k * r.r(.6, 1), 1.5); } };
  const jaw = (a, e) => clamp((86 - a) / 8) * clamp((lerp(-32, -4, clamp((a - 24) / 46)) - e) / 6), lipA = (a, e) => clamp((17 - a) / 3) * clamp((e + 27.6) / 1.5) * clamp((-19.8 - e) / 1.6), chinA = w => (a, e) => clamp((w - a) / 4) * clamp((-38 - e) / 3) * clamp((e + 72) / 8);
  const bd = L.beard; if (bd === 'full' || bd === 'big') { grow(5200, jaw, 5, .85); grow(2600, lipA, 4, .85); } else if (bd === 'stub') { grow(5200, (a, e) => Math.max(jaw(a, e), lipA(a, e)) * .8, 2, .38); } else if (bd === 'goatee') { grow(4200, chinA(17), 5, .85); grow(2600, lipA, 4, .85); grow(5200, (a, e) => clamp(1 - Math.abs(a - 18.5) / 3.5) * clamp((e + 46) / 4) * clamp((-24 - e) / 3), 5, .8); } else if (bd === 'mous') grow(3600, lipA, 5, .95); else if (bd === 'chin') grow(4600, chinA(7), 5, .8);
  if (bd !== 'full' && bd !== 'big' && !old && L.hair !== 'bun') soft(0, -50, 90, 44, mixc(sk, '#101216', .5), .16);
  /* mouth */
  const up = mixc(tone2(sk, -.28), '#7a2f28', .30), lo = mixc(tone2(sk, -.08), '#a8554a', .34), mw = F === 'smile' || F === 'grin' ? 17 : 13.5, M = -31, wide = F === 'yell' ? 9 : F === 'smile' ? 3.6 : F === 'grin' ? 4.2 : .5, cu = F === 'smile' || F === 'grin' ? 2.4 : F === 'mean' ? -1.6 : 0;
  const lipPath = (c, t, b) => { c.beginPath(); c.moveTo(FX(-mw), FY(M + cu)); c.bezierCurveTo(FX(-mw * .5), FY(M + t), FX(-3), FY(M + t + .8), FX(0), FY(M + t - .5)); c.bezierCurveTo(FX(3), FY(M + t + .8), FX(mw * .5), FY(M + t), FX(mw), FY(M + cu)); c.bezierCurveTo(FX(mw * .6), FY(M - b), FX(mw * .3), FY(M - b - .6), FX(0), FY(M - b - .6)); c.bezierCurveTo(FX(-mw * .3), FY(M - b - .6), FX(-mw * .6), FY(M - b), FX(-mw), FY(M + cu)); c.closePath(); };
  lipPath(x, 5.2, 5.4 + wide); const lg = x.createLinearGradient(0, FY(M + 6), 0, FY(M - 7 - wide)); lg.addColorStop(0, up); lg.addColorStop(.45, up); lg.addColorStop(.6, lo); lg.addColorStop(1, lo); x.fillStyle = lg; x.fill(); h.fillStyle = 'rgba(190,220,190,.55)'; lipPath(h, 4.6, 4.8 + wide); h.fill(); soft(0, M - 4.2 - wide, 11, 5, lt, .3);
  if (wide > 1) { x.beginPath(); x.moveTo(FX(-mw + 2), FY(M + cu)); x.quadraticCurveTo(FX(0), FY(M + 1.6), FX(mw - 2), FY(M + cu)); x.quadraticCurveTo(FX(0), FY(M - wide * 2 - 1), FX(-mw + 2), FY(M + cu)); x.closePath(); x.fillStyle = '#2a0d0b'; x.fill(); x.save(); x.clip(); const tg = x.createLinearGradient(0, FY(M + 1.5), 0, FY(M - 5)); tg.addColorStop(0, '#b9b2a2'); tg.addColorStop(.5, '#efeadd'); tg.addColorStop(1, '#cfc8b8'); x.fillStyle = tg; x.fillRect(FX(-mw), FY(M + 3), 80, F === 'yell' ? 12 : 13); x.strokeStyle = 'rgba(70,50,40,.35)'; x.lineWidth = 1; for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(FX(i * 3.1), FY(M + 3)); x.lineTo(FX(i * 3), FY(M - 5)); x.stroke(); } x.restore(); }
  else { x.strokeStyle = tone2(sk, -.72); x.lineWidth = 2.6; x.beginPath(); x.moveTo(FX(-mw), FY(M + cu)); x.quadraticCurveTo(FX(0), FY(M - .4), FX(mw), FY(M + cu * .4)); x.stroke(); crease(h, [FX(-mw), FY(M + cu), FX(0), FY(M), FX(mw), FY(M + cu)], 4, -.5); }
  /* nose, folds, lines */
  x.fillStyle = tone2(sk, -.8); for (const s of [1, -1]) { x.globalAlpha = .85; x.beginPath(); x.ellipse(FX(5 * s), FY(-19.6), 5.2, 2.7, .25 * s, 0, TAU); x.fill(); x.globalAlpha = 1; crease(h, [FX(12 * s), FY(-14), FX(13.5 * s), FY(-19), FX(9 * s), FY(-21)], 4, -.3); crease(h, [FX(13 * s), FY(-18), FX(21 * s), FY(-24), FX(22 * s), FY(-33)], 7, F === 'smile' || F === 'grin' || old ? -.42 : -.2); crease(h, [FX(10 * s), FY(9), FX(20 * s), FY(12.5), FX(31 * s), FY(6)], 4, -.36); if (F === 'mean' || F === 'yell' || old) crease(h, [FX(4 * s), FY(15), FX(4.5 * s), FY(20), FX(3.5 * s), FY(23)], 4, -.36); }
  if (old || F === 'yell') for (const e of [28, 33, 38]) crease(h, [FX(-26), FY(e), FX(0), FY(e + 2), FX(26), FY(e)], 4, -.24);
  /* brows */
  const lift = F === 'mean' ? [-3.4, 1.5] : F === 'yell' ? [4, 2.5] : F === 'smile' || F === 'grin' ? [1.6, 1] : [0, 0];
  for (const s of [1, -1]) for (let i = 0; i < 150; i++) { const t = r.f(), a = lerp(8, 34, t), e = 15.5 + lerp(lift[0], lift[1], t) + 3.4 * Math.sin(t * 2.5) - t * 3 + r.r(-1.7, 1.7) * (1 - t * .55), X = FX(a * s), Y = FY(e); x.strokeStyle = L.hairC === '#2fe06b' ? '#15100d' : hc; x.globalAlpha = r.r(.5, .95); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + s * 7, Y - lerp(5, -1.5, t)); x.stroke(); } x.globalAlpha = 1;
  x.restore(); h.restore();
  /* one eye, used twice */
  const [ex, ey] = AT.eye; x.save(); x.beginPath(); x.rect(ex, ey, 128, 128); x.clip(); x.translate(ex + 64, ey + 64); x.fillStyle = tone2(sk, -.2); x.fillRect(-64, -64, 128, 128);
  const G = x.createLinearGradient(0, -64, 0, 64); G.addColorStop(0, tone2(sk, -.45)); G.addColorStop(.4, tone2(sk, -.12)); G.addColorStop(.62, tone2(sk, -.1)); G.addColorStop(1, tone2(sk, -.36)); x.fillStyle = G; x.fillRect(-64, -64, 128, 128);
  if (F === 'sleep') { x.strokeStyle = '#120a07'; x.lineWidth = 4; x.beginPath(); x.moveTo(-44, 4); x.quadraticCurveTo(0, 22, 44, 4); x.stroke(); }
  else {
    const op = F === 'mean' ? 8 : F === 'cool' ? 10 : F === 'yell' ? 17 : F === 'smile' || F === 'grin' ? 9 : 13, eye = () => { x.beginPath(); x.moveTo(-46, 4); x.bezierCurveTo(-24, -op - 5, 16, -op - 8, 46, 0); x.bezierCurveTo(22, op, -20, op + 2, -46, 4); x.closePath(); };
    eye(); const sg = x.createLinearGradient(0, -22, 0, 18); sg.addColorStop(0, '#8d847c'); sg.addColorStop(.45, '#e0d9d0'); sg.addColorStop(1, '#cfc4b8'); x.fillStyle = sg; x.fill(); x.save(); x.clip(); const blue = sk === '#edc3a0' || sk === '#e9b896', ig = x.createRadialGradient(0, -1, 3, 0, -1, 17); ig.addColorStop(0, blue ? '#7ea2b4' : '#4a2814'); ig.addColorStop(.75, blue ? '#3e6479' : '#2a150a'); ig.addColorStop(1, '#0c0705'); x.fillStyle = ig; x.beginPath(); x.arc(0, -1, 16.5, 0, TAU); x.fill(); x.fillStyle = '#020101'; x.beginPath(); x.arc(0, -1, 7.4, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(5, -7, 3, 0, TAU); x.fill(); x.fillStyle = 'rgba(0,0,0,.30)'; x.fillRect(-50, -40, 100, 24 + 40 - 26 - op * .55); x.restore();
    x.strokeStyle = '#0d0705'; x.lineWidth = 4.6; x.beginPath(); x.moveTo(-46, 4); x.bezierCurveTo(-24, -op - 5, 16, -op - 8, 46, 0); x.stroke(); x.strokeStyle = tone2(sk, -.6); x.lineWidth = 2; x.beginPath(); x.moveTo(46, 0); x.bezierCurveTo(22, op, -20, op + 2, -46, 4); x.stroke(); x.strokeStyle = tone2(sk, -.58); x.lineWidth = 2.4; x.beginPath(); x.moveTo(-46, -8); x.bezierCurveTo(-24, -op - 18, 16, -op - 20, 48, -10); x.stroke();
  }
  x.restore();
}
/* tone() for colours already written as hex, kept as hex for mixing */
function tone2(h, k) { const c = BP.rgb(h).map(v => clamp(k < 0 ? v * (1 + k) : v + (1 - v) * k)); return '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
})(window.BP);
