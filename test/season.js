/* Computer against computer, many games. node test/season.js [games] [mode] */
const BP = require('./load'), N = +process.argv[2] || 60, mode = +process.argv[3] || 3;
const T = BP.TEAMS, sum = {}, add = (k, v = 1) => sum[k] = (sum[k] || 0) + v, win = {}, who = {}; let bad = 0, long = 0;
const line = t => mode === 5 ? t.p : t.trio.map(i => t.p[i]);
for (let g = 0; g < N; g++) {
  const a = T[g % 10], b = T[(g + 1 + Math.floor(g / 10) % 9) % 10], ref = process.argv[4] ? BP.REFS[g % 8] : null;
  const G = new BP.Sim({ mode, line: [line(a), line(b)], user: -1, seed: 'g' + g, ref });
  let i = 0; for (; i < 60 * 60 * 25 && G.ph !== 'over'; i++) {
    G.step();
    for (const e of G.drain()) {
      add('e:' + e.k); if (e.k === 'score') add('how:' + e.how + e.val); if (e.k === 'release') { add('rel:' + e.grade); add('con', e.c); add('conn'); } if (e.k === 'whistle') add('call:' + e.f.kind + ' ' + e.ref.id);
      if (e.k === 'power') add('pw:' + e.id);
      if (e.k === 'shoot') add('shot' + e.val);
    }
    if (i % 20 === 0) for (const p of G.P) if (![p.x, p.z, p.y, p.vx, p.vz, p.f, p.ch, p.stam].every(Number.isFinite)) { bad++; console.log('BAD NUMBER', g, G.t, p.c.nick, p.st); i = 1e9; break; }
  }
  if (G.ph !== 'over') { long++; console.log('NOT OVER', a.name, b.name, G.score, G.ph, G.B.k, G.t | 0); }
  add('time', G.t); add('margin', Math.abs(G.score[0] - G.score[1])); add('total', G.score[0] + G.score[1]);
  for (const p of G.P) for (const k in p.ss) add('s:' + k, p.ss[k]);
  const w = G.score[0] > G.score[1] ? a : b, l = w === a ? b : a; (win[w.name] = win[w.name] || [0, 0])[0]++; (win[l.name] = win[l.name] || [0, 0])[1]++;
  for (const p of G.P) { const q = who[p.c.nick] = who[p.c.nick] || { g: 0, pts: 0, fg: 0, fga: 0 }; q.g++; q.pts += p.ss.pts; q.fg += p.ss.fg; q.fga += p.ss.fga; }
}
const av = k => ((sum[k] || 0) / N).toFixed(1);
console.log(`${N} games ${mode}v${mode}: ${(sum.time / N / 60).toFixed(1)} min, total ${av('total')}, margin ${av('margin')}, unfinished ${long}, bad ${bad}`);
console.log('per game:', Object.keys(sum).filter(k => /^s:|^e:/.test(k)).map(k => k.slice(2) + ' ' + av(k)).join(', '));
console.log('baskets:', Object.keys(sum).filter(k => k.startsWith('how')).map(k => k.slice(4) + ' ' + av(k)).join(', '), '| shots', av('shot1'), av('shot2'), av('shot3'));
console.log('contest avg', (sum.con / sum.conn).toFixed(2), '| seconds a possession', (sum.time / (sum['e:turn'] || 1)).toFixed(1));
console.log('releases:', Object.keys(sum).filter(k => k.startsWith('rel')).map(k => k.slice(4) + ' ' + av(k)).join(', '), '| FG', (sum['s:fg'] / sum['s:fga'] * 100).toFixed(0) + '%');
console.log('calls:', Object.keys(sum).filter(k => k.startsWith('call')).sort().map(k => k.slice(5) + ' ' + (sum[k] / N * 8).toFixed(1)).join(', '));
console.log('powers:', Object.keys(BP.POWERS).map(k => k + ' ' + ((sum['pw:' + k] || 0) / N * 3).toFixed(1)).join(', '));
console.log('wins:', Object.entries(win).map(([k, v]) => k + ' ' + v.join('-')).join(', '));
console.log('points:', Object.entries(who).map(([k, v]) => `${k} ${(v.pts / v.g).toFixed(1)} (${Math.round(v.fg / (v.fga || 1) * 100)}%)`).join(', '));
