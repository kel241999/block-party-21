/* How often does somebody who just hits Block get the jumper? By who's jumping and how fast the thumb is. node test/block.js */
const BP = require('./load'), T = BP.TEAMS, who = ['Blink', 'Zip Code', 'Viper', 'Hoodie', 'Sky', 'Crown', 'Century', 'Two Tall'];
const find = n => { for (const t of T) for (const p of t.p) if (p.nick === n) return [t, p]; };
for (const n of who) {
  const [t, c] = find(n), row = []; for (const lag of [.2, .35, .5, .62]) {
    let b = 0, N = 0; for (let k = 0; k < 400; k++) {
      const o = T.filter(x => x !== t)[k % 5], G = new BP.Sim({ mode: 3, line: [[c, ...t.p.filter(x => x !== c).slice(0, 2)], o.trio.map(i => o.p[i])], user: 0, seed: n + lag + k, ref: null }); G.ph = 'live';
      const q = G.S[1][k % 3], p = G.S[0].find(x => x.c === c); G.gain(q, 'x'); q.x = -5.6; q.z = 2; p.x = -7 - (k % 5) * .3; p.z = 1.7; G.setCtrl(p); for (const x of G.P) if (x !== p && x !== q) { x.x = 6; x.z = x.t ? 5 : -5; } BP.mods(G); G.startShot(q); q.st.at = q.st.T; let done = 0, pr = 0, s = 0;
      for (let i = 0; i < 80 && !done; i++) { s += 1 / 60; if (!pr && s >= lag) { pr = 1; G.press('shoot'); } G.step(); for (const e of G.drain()) if (e.k === 'block' || e.k === 'snatch') { b++; done = 1; } } N++;
    } row.push(Math.round(b / N * 100) + '%');
  }
  console.log(n.padEnd(10), c.ht.padEnd(6), 'block', String(c.r[3]).padEnd(3), 'pressed .2 / .35 / .5 / .62 s in:', row.join('  '));
}
