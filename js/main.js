/* Starts everything, runs the clock, and moves between the menus and the game. */
(function (BP) {
'use strict';
const { clamp, Rng } = BP.U, UI = BP.ui, cfg = UI.cfg, S = BP.sound, DT = BP.K.DT, $ = s => document.querySelector(s), one = a => a[Math.floor(Math.random() * a.length)], wait = () => new Promise(r => setTimeout(r));
let R, V, last = 0, acc = 0, busy = 0, job = 0; const main = BP.main = { mode: 'boot', paused: 0, view: null };
const tm = id => BP.TEAMS.find(t => t.id === id), five = (t, mode, trio) => mode === 5 ? t.p.slice() : mode === 1 ? [t.p[trio]] : (trio || t.trio).map(i => t.p[i]);
main.level = () => { if (V && V.G && main.mode === 'game') V.G.lv = main.lv(); };
main.calm = () => { if (V) V.calm = cfg.calm; };

/* ---------- the clock ---------- */
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.1, (now - last) / 1000); last = now; if (!V || busy || main.hold || document.hidden || !R || R.lost) return; pace(dt); dt = Math.min(dt, .05);
  if (main.hold) return; const G = V.G; if (main.mode === 'lineup') { lineup(dt); return; } if (!G || !V.W) return;
  const stop = main.paused; if (!stop) {
    acc += dt * V.rate; let n = 0; while (acc >= DT && n++ < 5) { V.snap(); if (main.mode === 'game') UI.feed(G, V); G.step(); acc -= DT; for (const e of G.drain()) hear(e, G); } if (n >= 5) acc = 0;
    if (G.ph === 'over') { main.end = (main.end || 0) + dt; if (main.mode === 'game' && main.end > 4.2 && !main.done) { main.done = 1; UI.hide(); UI.show('over'); } if (main.mode === 'title' && main.end > 5) { main.end = 0; demo(); return; } }
    main.in = Math.min(1, (main.in || 0) + dt / 1.7);
  }
  V.frame(dt, clamp(acc / DT), { pause: stop, intro: main.in < 1 ? main.in + .0001 : 0, clean: main.mode === 'title' }); if (main.mode === 'game') { UI.frame(G, V, dt); S.crowd(V.W.hype || 0); }
}
/* Keep it smooth. Look at the last 48 frames: if the usual one runs long, or too many hitch, draw fewer pixels. If there's room to spare for a while, go sharper again.
   One odd frame never counts, and nothing counts right after loading */
const Q = [1, .88, .76, .66, .56], D = new Float32Array(48), drops = [0, 0, 0, 0, 0]; let q = clamp(cfg.q | 0, 0, 3), di = 0, hold = 0, calm = 0, warm = 90;
const sharp = () => { if (cfg.gfx) q = cfg.gfx === 1 ? 0 : 3; R.res = Q[q]; R.fine = q < 2 ? 1 : 0; };
main.sharp = () => { if (!cfg.gfx) { q = cfg.q = 0; drops.fill(0); } di = calm = hold = 0; warm = 40; if (R) sharp(); }; main.warm = () => { warm = 90; di = 0; };
function pace(dt) {
  const ms = dt * 1000; sharp(); if (cfg.gfx || ms > 120 || warm-- > 0) return; D[di++ % 48] = ms; if (di < 48 || di % 24 || hold-- > 0) return;
  const L = Array.from(D).sort((a, b) => a - b), mid = L[24], late = L[40];
  if (mid > 19.5 || late > 30) { calm = 0; if (q < 4) { q = Math.min(4, q + (mid > 26 ? 2 : 1)); drops[q]++; hold = 1; di = 0; cfg.q = q; UI.save(); } }
  else if (mid < 17.8 && late < 21) { if (++calm > 14 && q > 0 && drops[q] < 3) { q--; calm = 0; hold = 1; di = 0; cfg.q = q; UI.save(); } } else calm = 0;                                  // remembered, so the next game starts where this one settled
}
/* step by hand, for taking pictures in tests */
main.by = (n, draw = 1, x = {}) => { const G = V.G; main.in = 1; for (let i = 0; i < n; i++) { V.snap(); if (x.feed) UI.feed(G, V); G.step(); for (const e of G.drain()) hear(e, G); R.skip = i < n - draw; V.frame(DT, 1, { clean: x.clean }); if (main.mode === 'game') UI.frame(G, V, DT); } R.skip = false; };
main.look = () => lineup(DT);
main.stats = () => ({ q, res: R.res });

/* ---------- what you hear and read ---------- */
const SAY = { half: ['From the parking lot', 'Different zip code', 'Way out there', 'Who shoots that?'], two: ['Butter', 'Wet', 'Pure', 'Splash', 'Cash'], dunk: ['Boom', 'Bring the rim', 'Get out the way', 'Yammed it', 'Broke the block'], oop: ['Alley-oop', 'Sky mail', 'Go get it'], put: ['Put it back', 'Second helping', 'Clean up'], block: ['Nope', 'Not today', 'Get that out', 'Return to sender'], two2: ['Stuffed', 'Two hands', 'Door\u2019s closed', 'Not in here'], keep: ['I\u2019ll take that', 'Gimme that', 'Clean theft', 'Mine'], steal: ['Cookies', 'Mine now', 'Gimme that'], ankle: ['Ankles', 'He fell down', 'Call somebody', 'Lost a shoe'] };
/* somebody is one basket away */
function point(G) { const t = [0, 1].find(t => G.wins(t, 1) && !(main.gp && main.gp[t])); if (t === undefined) return; main.gp = main.gp || {}; main.gp[t] = 1; setTimeout(() => { if (main.mode === 'game' && G.ph !== 'over' && G.ph !== 'gb') UI.shout('Game point', t === G.user ? 'Hit the Gamebreaker to win it. Miss and lose ' + G.cost + '.' : 'They need a Gamebreaker. Don\u2019t let them hit it.', '#ffd45e'); }, 1300); }
function hear(e, G) { try { heard(e, G); } catch (x) { if (main.hold) throw x; setTimeout(() => { throw x; }); } if (e.k === 'score' && main.mode === 'game') for (const t of [0, 1]) if (UI.H['s' + t] && UI.H['s' + t].textContent !== String(G.score[t])) UI.score(t, G.score[t]); }
main.hear = heard;
function heard(e, G) {
  V.on(e); const p = e.p, us = p && p.t === G.user, game = main.mode === 'game'; if (!game) return; if (main.set && main.set.story) BP.story.hear(e, G); const c = us ? '#fff' : '#ffc9b8', say = (t, s, k) => UI.shout(t, s, k || c);
  switch (e.k) {
    case 'release': S.play('whoosh'); if (e.grade === 'green') S.play('green'); break; case 'pass': case 'lob': S.play('pass'); break; case 'floor': S.play('floor', { v: Math.min(8, e.v) }); break;
    case 'trick': S.play('squeak'); if (p.id === G.ctrl) UI.moved(e); break; case 'iron': S.play('rim', { v: e.v }); break; case 'glass': S.play('board', { v: e.v }); break; case 'clank': S.play('rim', { v: 7 }); say('Off the iron', 'Missed the dunk'); break; case 'callup': if (us) S.play('hey'); break; case 'putgot': S.play('slap'); break; case 'tipped': S.play('slap'); break;
    case 'takeoff': if (e.kind === 'lay' && p.id === G.ctrl) UI.moved({ m: e.style, n: 1 }); if (e.style === 'stretch') S.play('rubber'); break; case 'shoot': if (e.ty && p.id === G.ctrl) UI.moved({ m: e.ty, n: 1 }); break; case 'dunk': main.dk = (e.pts || e.style === 'stretch') && BP.DUNKS[e.style] ? BP.DUNKS[e.style].n : ''; break; case 'reach': if (e.far) S.play('rubber'); break; case 'yank': S.play('snap'); break; case 'nutmeg': S.play('ooh'); say('Nutmeg', `${p.c.nick} went through ${e.q.c.nick}\u2019s legs`); break; case 'dome': S.play('bonk'); setTimeout(() => S.play('ooh'), 160); say('Off the dome', `${p.c.nick} bounced it off ${e.q.c.nick}`); break;
    case 'snatch': S.play('block'); say(one(['Took it', 'Plucked it', 'Gimme that shot']), `${p.c.nick} grabbed it out of the air`); break; case 'cap': if (!e.ft) say('Needs a Gamebreaker', 'Only a Gamebreaker wins it', '#ffd45e'); break;
    case 'takeback': if (us) { if (e.no) { S.play('buzz'); say('Take it back', 'Behind the arc first', '#ffd45e'); } else if ((cfg.tbk || 0) < 4) { cfg.tbk = (cfg.tbk || 0) + 1; UI.save(); say('Take it back', 'Behind the arc, then you can score', '#ffd45e'); } } break; case 'cleared': if (us) S.play('ready'); break;
    case 'sweep': UI.sweep(e.t); S.play('sweep'); break; case 'check': V.first = 1; break; case 'out': S.play('out'); say('Out of bounds', `${UI.teams[e.t].name} ball`, '#ffd45e'); break;
    case 'gb': S.play('gb'); $('#shout').innerHTML = $('#card').innerHTML = ''; if (G.gb && (cfg.gbn || 0) < 2) { G.gb.c = -2.1; cfg.gbn = (cfg.gbn || 0) + 1; UI.save(); } break;                 // a little longer to read it the first times
    case 'gbhit': S.play('gbhit', { n: e.n }); break; case 'gbok': S.play('gbok'); break; case 'gbwhiff': S.play('buzz'); break; case 'gbfail': S.play('gbfail'); UI.score(e.t, G.score[e.t], 1); break; case 'brick': S.play('brick'); say('Brick', 'An actual brick'); break; case 'air': S.play('laugh'); say('Air ball'); break; case 'fence': S.play('floor', { v: 3 }); break;
    case 'score': UI.score(p.t, G.score[p.t]); point(G); if (e.how === 'dunk' || e.how === 'oop' || e.how === 'put') S.play('dunk', { big: e.how !== 'dunk' || p.on }); else { S.play('net'); S.play('cheer', { v: e.half ? .5 : e.val > 1 ? .28 : .16, d: e.half ? 3 : 1.4 }); } if (e.how === 'oop') say(e.val > 1 ? 'Half-court oop' : one(SAY.oop), `${p.c.nick} from ${e.by ? e.by.c.nick : 'nowhere'}, +${e.val}`, '#ffd45e'); else if (e.how === 'put') say(one(SAY.put), `${p.c.nick}, putback, +${e.val}`, '#ffd45e'); else if (e.half) say(one(SAY.half), `${p.c.nick}, +3`, '#ffd45e'); else if (e.how === 'dunk') say(one(SAY.dunk), `${p.c.nick}, ${main.dk ? main.dk.toLowerCase() + ', ' : ''}+${e.val}`); else if (e.ft) ; else if (e.val === 2 && e.green) say(one(SAY.two), `${p.c.nick}, +2`, us ? '#7dffb0' : c); break;
    case 'block': S.play('block', { two: e.two }); say(one(e.keep ? SAY.keep : e.two ? SAY.two2 : SAY.block), e.keep ? `${p.c.nick} took it off ${e.q.c.nick} with both hands` : `${p.c.nick} ${e.two ? 'stuffed' : 'blocked'} ${e.q.c.nick}`); break; case 'yours': if ((cfg.inb || 0) < 3) { cfg.inb = (cfg.inb || 0) + 1; UI.save(); say('Your ball', 'Point at a teammate, then hit Pass', '#ffd45e'); } break; case 'steal': S.play('slap'); say(one(SAY.steal), p.c.nick); break; case 'ankle': S.play('ooh'); say(one(SAY.ankle), `${p.c.nick} dropped ${e.q.c.nick}`); break; case 'poster': setTimeout(() => S.play('ooh'), 300); break;
    case 'power': S.play('power'); UI.power(p); if (e.id === 'timber') setTimeout(() => S.play('quake'), 260); break; case 'ready': if (us) S.play('ready'); break; case 'fire': S.play('fire'); say(`${p.c.nick} is on fire`, 'Can\u2019t miss until he\u2019s stopped', '#ff9a3c'); break; case 'portal': S.play('portal'); break; case 'blink': S.play('blink'); break; case 'theft': S.play('blink'); break; case 'bolt': S.play('zap'); break; case 'quake': S.play('quake'); break; case 'stone': case 'stoned': S.play('stone'); break; case 'shield': S.play('shield'); break; case 'shove': case 'bounce': S.play('stone'); break;
    case 'called': S.play('cheer', { v: .5, d: 2 }); say('Called it', `${p.c.nick}, worth one more`, '#ffe08a'); break; case 'trapped': S.play('ooh'); say('Trapdoor', `${e.q.c.nick} fell for it`, '#e0c090'); break; case 'doze': S.play('laugh'); say('Lights out', `${e.q.c.nick} fell asleep`, '#c0b8ff'); break; case 'stepover': S.play('ooh'); setTimeout(() => { if (main.mode === 'game') say('Stepped over him', `${p.c.nick}, big green window`, '#ff9a9a'); }, 420); break;
    case 'glued': S.play('stone'); break; case 'denied': S.play('ooh'); break; case 'hot': if (us) S.play('ready'); break; case 'rage': S.play('ready'); break; case 'judged': setTimeout(() => { if (main.mode !== 'game') return; S.play('cheer', { v: e.n / 60, d: 1.6 }); say(e.n >= 48 ? `${e.n}. Perfect` : `${e.n} out of 50`, `${p.c.nick}, from the judges`, '#ffd84d'); }, 700); break;
    case 'badge': UI.pop(e, G); if (us || e.tier > 1) S.play('badge', { t: e.tier, up: e.up, us }); break;
    case 'badpass': S.play('buzz'); if (us) say('Threw it away', p.c.nick, '#ffd08a'); break; case 'picked': S.play('ooh'); break; case 'whistle': S.play('whistle'); UI.call(e); break; case 'nolob': S.play('buzz'); break; case 'flop': S.play('ooh'); break; case 'over': S.play('over'); if (e.t === G.user) cfg.w++; else cfg.l++; if (main.set && main.set.story) BP.story.over(G, main.set); UI.save(); say(e.t === G.user ? 'Game' : 'They got it', `${G.score[0]} to ${G.score[1]}`, '#ffd45e'); V.star = G.S[e.t].slice().sort((a, b) => b.ss.pts - a.ss.pts)[0]; break;
  }
}

/* ---------- a game to look at behind the title ---------- */
async function demo() {
  const j = ++job; busy = 1; main.mode = 'title'; main.in = 1; main.end = 0; const a = one(BP.TEAMS), b = one(BP.TEAMS.filter(t => !BP.clash(a, t))), G = new BP.Sim({ mode: 3, line: [five(a, 3), five(b, 3)], user: -1, seed: Math.random(), ref: null, charge: 45 });
  await V.load(G, [a, b], a.id, (k, t) => { if (j === job && !main.ready) UI.load(k, t); }); if (j !== job) return; busy = 0; main.ready = 1; UI.load(1);
}
/* ---------- your team, standing on their court ---------- */
let line = null; async function pose() {
  const id = cfg.team, j = ++job; if (line && line.id === id && main.mode === 'lineup') return; const t = tm(id), first = !line || main.mode !== 'lineup'; if (first) { busy = 1; V.clear(); V.G = null; line = null; } await wait(); if (j !== job) return;
  if (!V.W || V.W.id !== id) { V.world(id); await wait(); if (j !== job) return; } const A = []; for (let i = 0; i < 5; i++) { const a = V.actor(t.p[i], t, { S: .5 }); a.i = i; A.push(a); await wait(); if (j !== job) { A.forEach(a => V.drop(a)); return; } }
  const F = R.heads(A, 128); A.forEach((a, i) => UI.faces[a.c.n] = F[i]); V.clear(); V.A = A; line = { id, t: 0, A }; main.mode = 'lineup'; busy = 0; UI.load(1); if (UI.scr === 'setup') UI.show('setup');
}
/* new clothes on one of them */
main.refit = i => { if (!line || main.mode !== 'lineup') return; const t = tm(line.id), k = line.A.findIndex(a => a.i === i); if (k < 0) return; const old = line.A[k], a = V.actor(t.p[i], t, { S: .5 }); a.i = i; a.X = old.X; a.Zz = old.Zz; line.A[k] = a; V.drop(old); UI.faces[a.c.n] = R.heads([a], 128)[0]; };
main.poke = () => { if (line && UI.scr === 'who') { const L = BP.styleOf(tm(line.id).p[UI.i]).cele; line.n = (line.n || 0) + 1; line.f = 0; line.show = ['cele', L[line.n % L.length]]; } };
/* up close: he stands around the way he does, dribbles his way, shoots his jumper, and celebrates */
function closeup(a, dt) {
  const g = a.g, W = V.W; if (line.who !== a.c.nick) { line.who = a.c.nick; line.f = 0; line.n = 0; line.show = ['cele', g.cele[0]]; line.shot = null; } line.f += dt;
  let [k, x] = line.show, t = line.f; const len = { idle: 2.6, drib: 3.2, shot: 2.1, cele: BP.celeTime(x) + .3 }[k]; if (t > len) { t = line.f = 0; k = { cele: 'idle', idle: 'drib', drib: 'shot', shot: 'cele' }[k]; if (k === 'cele') line.n = (line.n || 0) + 1; x = g.cele[(line.n || 0) % g.cele.length]; line.show = [k, x]; a.acting = null; line.shot = null; if (k === 'cele') a.act(x, len); }
  if (k === 'cele' && !a.acting && t < .1) a.act(x, BP.celeTime(x));
  const o = { x: 6.2, y: 0, z: 0, f: Math.PI, vx: 0, vz: 0, id: a.i, look: [1.5, 1.6, 0], hand: 1, near: 9 }; let holds = false;
  if (k === 'drib') { o.st = { k: 'free', t: 9, d: 0 }; o.live = o.show = true; holds = true; o.f += .55 + Math.sin(t * 1.5) * .25; if (g.h && BP.HANDLES[g.h].hold && t < 1.9) { o.vx = -.6; } }
  else if (k === 'shot') { const T = .62; o.st = { k: 'form', t, T, rel: t > T ? T : null }; o.f += .75; o.y = Math.max(0, Math.sin(Math.min(1, Math.max(0, t - .26) / .70) * Math.PI)) * (g.form === 'set' || g.form === 'push' ? .16 : .36); holds = t <= T; o.look = null; }
  else o.st = { k: 'pose', idle: g.idle, t: V.t, d: 1 };
  o.holds = holds; a.X = 6.2; a.Zz = 0; a.update(o, dt);
  if (holds) V.ballAt = a.ball.slice(); else if (k === 'shot') { const b = line.shot || (line.shot = { p: V.ballAt.slice(), v: [Math.cos(o.f) * 2.6, 6.4, Math.sin(o.f) * 2.6] }); b.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; V.ballAt = b.p; } else V.ballAt = [6.2, -5, 0];
}
const spot = { z: [] }; function lineup(dt) {
  if (!line) return; line.t += dt; const near = UI.scr === 'who' ? line.A.find(a => a.i === UI.i) : null; if (!near) line.who = null; const W = V.W, five5 = cfg.mode === 5, one1 = cfg.mode === 1, tr = one1 ? [UI.solo(line.id)] : UI.trio(line.id), B = [], tall = R.asp < .85, order = five5 ? [2, 0, 1, 3, 4] : [...line.A.keys()], ins = five5 ? [0, 1, 2, 3, 4] : tr; V.t += dt; let k = 0, o = 0; const F = R.feet || (R.feet = new Float32Array(48)); F.fill(0);
  if (near) { V.t += 0; closeup(near, dt); B.push({ m: near.m, tex: near.tex, nm: near.nm, bones: near.bones, sway: [0, 0, 0, near.b.s], sweat: .2, extra: [] }); const u = near.feet; F.set([(u[0][0] + u[1][0]) / 2, 0, (u[0][2] + u[1][2]) / 2, 1], 0); }
  else for (const a of line.A) { const inn = ins.includes(a.i), n = inn ? ins.indexOf(a.i) : -1, z = inn ? (n - (ins.length - 1) / 2) * (five5 ? .80 : 1.0) : (one1 ? (o++ - 1.5) * 1.25 : (o++ - .5) * 2.1), x = inn ? one1 ? 6.2 : 6.2 + (five5 ? Math.abs(n - 2) * .34 : Math.abs(n - 1) * .3) : 8.4; a.X = a.X === undefined ? x : a.X + (x - a.X) * (1 - Math.exp(-dt * 6)); a.Zz = a.Zz === undefined ? z : a.Zz + (z - a.Zz) * (1 - Math.exp(-dt * 6)); const mid = five5 ? a.i === 2 : n === (one1 ? 0 : 1); a.update({ x: a.X, y: 0, z: a.Zz, f: Math.PI + Math.atan2(a.Zz, 9) * .9, vx: 0, vz: 0, st: { k: 'pose', m: mid ? 4 : [0, 1, 2, 1, 0][a.i], t: V.t, d: 1 }, holds: mid, id: a.i, look: [.4, 1.6, 0] }, dt); if (mid) V.ballAt = a.ball; B.push({ m: a.m, tex: a.tex, nm: a.nm, bones: a.bones, sway: [0, 0, 0, a.b.s], sweat: .3, extra: [] }); const u = a.feet; F.set([(u[0][0] + u[1][0]) / 2, 0, (u[0][2] + u[1][2]) / 2, 1], k++ * 4); }
  const M = BP.mat.id(); for (let i = 0; i < 11; i++) M[i] *= i % 5 ? 0 : .119; M[0] = M[5] = M[10] = .119; M[12] = V.ballAt[0]; M[13] = V.ballAt[1]; M[14] = V.ballAt[2]; const D = [Object.assign({ M }, W.ball)]; for (const t of [0, 1]) { const N = BP.mat.id(); N[12] = t ? -BP.K.HX : BP.K.HX; N[13] = 3.05; D.push(Object.assign({ M: N }, W.net)); } V.hoops(D, dt);
  const sw = Math.sin(V.t * .23) * .5, d = near ? (tall ? 4.4 : 3.9) : tall ? (five5 ? 5.9 : 4.7) : 4.6, wide = R.asp > 1.25; V.ang = 0; R.begin({ eye: [6.2 - d, 1.55, sw], at: [6.6, near ? (tall ? .30 : 1.06) : tall ? .10 : .95, sw * .3 + (wide ? near ? .74 : .95 : 0)], fov: tall ? near ? .86 : .92 : near ? .62 : .60, dt }, W.env); if (W.env.wet) { V.cam = R.cam; V.F = [6, 0]; V.rainfall(dt); V.sparks(dt); } R.draw(W, D, B); R.finish(V.atlas, []); W.hype = .1;
}
main.scene = k => { if (k === 'title') { line = null; if (main.mode !== 'title') demo(); } if (k === 'setup') { main.end = 0; UI.hide(); pose(); } };

document.addEventListener('pointerdown', e => { if (main.mode === 'lineup' && !e.target.closest('#menu section, #menu button')) main.poke(); });

/* ---------- a real game ---------- */
/* what a game is: two teams, who plays for them, how many a side, where, and how hard. Story games bring their own */
main.play = async again => {
  const j = ++job; busy = 1; UI.show(''); UI.hide(); UI.load(.02, 'Picking teams'); await wait(); if (j !== job) return; let s = again && main.set;
  if (!s) {
    const a = tm(cfg.team), b = cfg.opp === '?' ? one(BP.TEAMS.filter(t => t !== a)) : tm(cfg.opp), o1 = cfg.mode === 1;
    s = { a, b, mode: cfg.mode, line: [five(a, cfg.mode, o1 ? UI.solo(a.id) : UI.trio(a.id)), five(b, cfg.mode, o1 ? cfg.opp !== '?' && b.p[cfg.vs] ? cfg.vs : Math.floor(Math.random() * 5) : 0)], court: cfg.court === '?' ? a.id : cfg.court, ref: cfg.ref === '?' ? one(BP.REFS) : BP.REFS.find(r => r.id === cfg.ref) || null, to: o1 ? cfg.to1 : 0 };
  }
  main.set = s; line = null; await begin(j, s, {}); };
main.start = s => { main.set = s; return main.play(1); };
async function begin(j, s, x) {
  const { a, b, ref } = s, G = new BP.Sim(Object.assign({ mode: s.mode, line: s.line, to: s.to || 0, user: 0, lv: main.lv(), seed: Math.random(), ref, bx: cfg.bx }, s.x, x)); main.mode = 'load'; V.G = null; await V.load(G, [a, b], s.court, (k, t) => { if (j === job) UI.load(k * .97, t); }); if (j !== job) return;
  const F = R.heads(V.refA ? [...V.A, V.refA] : V.A, 128); V.A.forEach((q, i) => UI.faces[q.c.n] = F[i]); if (ref) UI.faces[ref.n] = F[F.length - 1]; main.mode = 'game'; main.paused = 0; main.end = 0; main.done = 0; main.in = 0; main.gp = null; acc = 0; V.star = null; V.Z = []; V.snap(); V.first = 1;
  const nm = s.mode === 1 ? [a, b].map((t, i) => Object.assign({}, t, { name: s.line[i][0].nick })) : s.names ? [a, Object.assign({}, b, { name: s.names })] : [a, b]; UI.start(G, nm); UI.load(1); busy = 0; main.warm(); S.bpm = { chi: 88, la: 94, bay: 84, mia: 102, sea: 80, ny: 92, bos: 86, tex: 90, phi: 78, den: 98 }[V.W.id] || 90; S.key = { chi: 0, la: 3, bay: -2, mia: 2, sea: -4, ny: 0, bos: 1, tex: -3, phi: -5, den: 4 }[V.W.id] || 0; V.sound = (k, o) => S.play(k, o); if (s.story) BP.story.begin(G, s);
  setTimeout(() => { if (main.mode === 'game') UI.shout(`${nm[0].name} vs ${nm[1].name}`, ref ? `Ref: ${ref.n}. ${ref.tag}.` : 'First to ' + G.to); }, 500);
}
main.lv = () => { const s = main.set; return Object.assign({}, s && s.lv ? s.lv(cfg.lv) : cfg.lv); };
/* portraits of people who aren't on the court, a few at a time so nothing stutters */
main.heads = async (list, tick) => { list = list.filter(c => !UI.faces[c.n]); for (const c of list) { if (!R || UI.faces[c.n]) continue; const a = V.actor(c, BP.homeOf(c), { S: .5 }); UI.faces[c.n] = R.heads([a], 128)[0]; V.drop(a); tick && tick(c); await wait(); } };
main.pause = v => { if (main.mode !== 'game' || main.done) return; main.paused = v ? 1 : 0; UI.show(v ? 'pause' : ''); if (v) { UI.home = 'pause'; } };
main.quit = () => { const s = main.set; main.paused = 0; UI.hide(); if (s && s.story) { main.scene('title'); return BP.story.open(); } UI.show('title'); main.scene('title'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (main.mode === 'game' && !main.done) main.pause(1); S.hush(1); } else S.hush(0); });

/* ---------- first breath ---------- */
async function boot(d) {
  S.on = cfg.sound; S.music = cfg.music; UI.show('title');
  try { R = new BP.Renderer($('#cv'), { keep: /shot/.test(location.hash) }); } catch (e) { UI.load(.02, 'This browser can\u2019t draw 3D (WebGL 2 is off). Try the newest Safari or Chrome.'); console.error(e); return; }
  main.R = R; V = main.view = new BP.View(R); main.calm(); R.onback = () => { V.fresh(); V.W = null; const k = main.mode; V.A = []; if (k === 'game') main.quit(); else if (k === 'lineup') { line = null; pose(); } else demo(); }; requestAnimationFrame(t => { last = t; frame(t); });
  try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('600 20px "Barlow Condensed"')]), new Promise(r => setTimeout(r, 1800))]); } catch (e) {}
  const g = d && d.game; if (g && tm(g.a) && tm(g.b)) { Object.assign(cfg, g.cfg || {}); const j = ++job; busy = 1; UI.show(''); const A = tm(g.a), B = tm(g.b), M = cfg.mode; main.set = { a: A, b: B, mode: M, line: [five(A, M, M === 1 ? UI.solo(A.id) : UI.trio(A.id)), five(B, M, 0)], court: cfg.court === '?' ? A.id : cfg.court, ref: BP.REFS.find(r => r.id === g.ref) || null, to: M === 1 ? cfg.to1 : 0 }; return begin(j, main.set, { score: g.score }); }
  demo();
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { const G = V && V.G; return main.mode === 'game' && G && !(main.set && main.set.story) && !main.done && G.ph !== 'over' ? { game: { a: UI.teams[0].id, b: UI.teams[1].id, ref: G.ref.d.id, score: G.score, cfg: { team: UI.teams[0].id, mode: G.mode } } } : {}; });
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data || {});
})(window.BP);
