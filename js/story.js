/* Story mode: the road through ten cities, your crew, and how everybody gets unlocked. The words are in tale.js. What you've done is kept in cfg.story. */
(function (BP) {
'use strict';
const { clamp } = BP.U, UI = BP.ui, cfg = UI.cfg, S = UI.S, ACT = UI.ACT, T = BP.TALE, C = T.cities, PW = BP.POWERS, $ = s => document.querySelector(s), who = BP.who, tm = id => BP.TEAMS.find(t => t.id === id), one = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), ALL = BP.TEAMS.flatMap(t => t.p), TWO = 'Two Tall';
const back = k => `<button class="back" data-a="${k}" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button>`;
const St = BP.story = {};
const fresh = () => ({ v: 1, name: '21st St', got: T.start.slice(), at: 0, line: { 1: [T.start[0]], 3: T.start.slice(), 5: [] }, best: {}, streak: 0, tall: 0, seen: 0, end: 0, games: 0 });
/* a save that got bent somehow is put right instead of thrown away */
const st = () => { let s = cfg.story; if (!s || !Array.isArray(s.got)) s = cfg.story = fresh(); s.got = [...new Set(s.got)].filter(who); for (const n of T.start) if (!s.got.includes(n)) s.got.push(n); s.at = clamp(s.at | 0, 0, C.length * 3); s.line = s.line || {}; s.best = s.best || {}; for (const m of [1, 3, 5]) { const L = [...new Set(s.line[m] || [])].filter(n => s.got.includes(n)).slice(0, m); s.line[m] = L; } return s; };
St.state = st;
const own = n => st().got.includes(n), cityOf = () => Math.min(C.length - 1, Math.floor(st().at / 3)), done = () => st().at >= C.length * 3, KIND = ['run', 'boss', 'solo'];
/* the next thing on the road */
const node = () => { const s = st(); if (done()) return null; const c = C[Math.floor(s.at / 3)], k = KIND[s.at % 3]; return { c, i: Math.floor(s.at / 3), k, t: tm(c.id), mode: k === 'solo' ? 1 : 3, foes: k === 'solo' ? [c.x] : c[k], prize: k === 'run' ? c.a : k === 'boss' ? c.b : c.x, before: k === 'run' ? c.in : c[k + '0'], after: c[k + '1'] }; };
/* the ones who want to see something first. They start watching once you've finished their city */
const feats = () => { const L = []; C.forEach((c, i) => { for (const n in c.feats) if (!own(n)) L.push(Object.assign({ who: n, open: st().at >= (i + 1) * 3, city: c.id }, c.feats[n])); }); return L; };
St.feats = feats; St.node = node;
const crew = () => ({ id: 'you', city: '', name: (st().name || '21st St').slice(0, 10), a: '#e6ac1a', b: '#17120f', c: '#17120f', k: '#17120f', old: ['#b98a1c', '#f4ead0', '#2a2320'], p: st().got.map(who), trio: [0, 1, 2] });
/* they get a little better as you go. Your own setting is still the base */
const step = i => i < 3 ? -1 : i > 7 ? 1 : 0, harder = d => l => { const q = k => clamp(l[k] + d, 0, 3); return { win: l.win, sho: q('sho'), def: q('def'), pow: q('pow') }; };
const cm = p => { const m = /(\d)'(\d+)/.exec(p.ht); return +m[1] * 12 + +m[2]; };

/* ---------- screens ---------- */
const face = c => UI.faces[c.n] ? `--f:url(${UI.faces[c.n]});` : '', colr = c => { const t = BP.homeOf(c); return t.id === 'mia' ? t.b : t.a; };
const pic = (c, x = '') => `<i class="pic ${x}" data-n="${esc(c.n)}" style="--c:${c === BP.ODESSA ? '#7a4a80' : colr(c)};${face(c)}"></i>`;
/* draw whoever is missing, and put them on the page as they're ready */
let q = 0; const paint = L => { const j = ++q; BP.main.heads(L.filter(Boolean), c => { document.querySelectorAll('.pic[data-n]').forEach(e => { if (e.dataset.n === c.n) e.style.setProperty('--f', `url(${UI.faces[c.n]})`); }); }); return j; };
let talk = null, pick = null, news = [], card = null;
const say = (L, then) => { if (!L || !L.length) return then(); talk = { L, i: 0, then }; paint([...new Set(L.map(l => l[0]).filter(Boolean))].map(n => n === 'O' ? BP.ODESSA : who(n))); UI.show('tale'); };
S.tale = () => { const [w, x] = talk.L[talk.i], c = w === 'O' ? BP.ODESSA : w ? who(w) : null; return `<section class="tale${c ? '' : ' quiet'}" data-a="next">${c ? pic(c, 'big1') : ''}<div>${c ? `<b>${esc(c.nick)}</b>` : ''}<p>${esc(x)}</p><span>${talk.i + 1} of ${talk.L.length}. Tap to go on</span></div></section><button class="btn skip" data-a="skip">Skip</button>`; };
S.tour = () => {
  const s = st(), n = node(), F = feats(), w = F.filter(f => f.open).length, k = s.got.length; let next;
  if (n) { const c = n.t, p = who(n.prize), foes = n.foes.map(who); next = `<div class="stop" style="--c:${c.id === 'mia' ? c.b : c.a}"><small>City ${n.i + 1} of ${C.length}, game ${s.at % 3 + 1} of 3</small><h2>${esc(c.city)}</h2><p>${n.k === 'solo' ? `1 on 1 with ${esc(foes[0].nick)}, first to 11` : `3 on 3 with ${esc(BP.list(foes.map(f => f.nick)))}, first to 21`}</p><div class="vs">${foes.map(f => pic(f)).join('')}</div><p class="win">Win and <b>${esc(p.nick)}</b> joins your crew</p><button class="big" data-a="stgo">${s.seen === s.at + 1 ? 'Go again' : 'Let\u2019s go'}</button></div>`; }
  else if (own(TWO)) next = `<div class="stop" style="--c:#ffc93c"><small>The Lot, 21st Street</small><h2>Everybody\u2019s here</h2><p>${k === 50 ? 'All fifty of them. There\u2019s nobody left to beat.' : 'You got the one nobody gets.'}</p></div>`;
  else { const p = who(TWO), q2 = T.tall.steps[s.tall], ok = k >= T.tall.need; next = `<div class="stop" style="--c:#c8142f"><small>The roof of the laundromat</small><h2>Two Tall</h2><div class="vs">${pic(p)}</div>${ok ? `<p>Game ${s.tall + 1} of 3. ${esc(q2.t)}</p><p class="win">${esc(q2.s)}. Lose and you go back a game.</p><button class="big" data-a="tall">Climb up there</button>` : `<p>Nobody\u2019s ever beaten him alone.</p><p class="win">He\u2019ll play you when your crew is ${T.tall.need} strong. You have ${k}.</p>`}</div>`; }
  return `<section class="full tour"><div class="hd">${back('sthome')}<h1>${esc(crew().name)}</h1><span>${k} of 50</span></div>${next}<div class="two"><button class="btn" data-a="pickup">Pickup game</button><button class="btn" data-a="go:crew">Your crew</button></div><button class="btn wide" data-a="go:watch">Who\u2019s watching${w ? `: ${w} want${w === 1 ? 's' : ''} to see something` : ''}</button><h3>The road</h3><ol class="road">${C.map((c, i) => { const t = tm(c.id), m = clamp(s.at - i * 3, 0, 3), L = [c.a, c.b, c.x, ...Object.keys(c.feats), ...(i === C.length - 1 ? [TWO] : [])]; return `<li class="${m === 3 ? 'won' : i === cityOf() ? 'now' : 'far'}" style="--c:${t.id === 'mia' ? t.b : t.a}"><b>${esc(t.city)}</b><span>${m === 3 ? 'Won' : i === cityOf() ? m + ' of 3' : 'Later'}</span><em>${L.map(x => `<i class="${own(x) ? 'x' : ''}"></i>`).join('')}</em></li>`; }).join('')}</ol><div class="two"><button class="btn" data-a="go:level">Difficulty: ${UI.LV[Object.values(cfg.lv).every(v => v === cfg.lv.win) ? cfg.lv.win : -1] || 'Custom'}</button><button class="btn" data-a="go:name">Crew name</button></div></section>`;
};
S.watch = () => { const L = feats(), a = L.filter(f => f.open), b = L.filter(f => !f.open), s = st(); return `<section class="full tour"><div class="hd">${back('go:tour')}<h1>Who\u2019s watching</h1></div><p class="line">Do it in any game your crew plays, story or pickup, and he joins.</p>${a.length ? `<ul class="feats">${a.map(f => { const p = who(f.who), v = f.k === 'streak' ? s.streak : s.best[f.who] || 0; return `<li>${pic(p)}<div><b>${esc(p.nick)}</b><p>${esc(f.s)}</p>${['short', 'hold', 'five'].includes(f.k) ? '' : `<u style="--v:${Math.min(100, v / f.n * 100)}"></u><span>${f.k === 'streak' ? v + ' in a row now' : 'Best so far: ' + v}</span>`}</div></li>`; }).join('')}</ul>` : `<p class="line">${b.length ? 'Nobody yet. Finish a city first.' : 'Nobody. They all joined.'}</p>`}${b.length ? `<p class="fine" style="text-align:center">${b.length} more will show up as you win cities.</p>` : ''}${own(TWO) ? '' : `<ul class="feats"><li class="tallman">${pic(who(TWO))}<div><b>Two Tall</b><p>Win the whole tour, build a crew of ${T.tall.need}, then beat him 1 on 1 three times. Lose one and you go back a game.</p></div></li></ul>`}</section>`; };
const how = p => { const c = C.find(c => c.id === BP.homeOf(p).id); if (p.nick === TWO) return 'The last one'; const i = C.indexOf(c); return c.feats[p.nick] ? st().at >= (i + 1) * 3 ? 'Watching you' : 'After ' + tm(c.id).city : 'In ' + tm(c.id).city; };
S.crew = () => `<section class="full tour"><div class="hd">${back('go:tour')}<h1>Your crew</h1><span>${st().got.length} of 50</span></div><p class="line">Tap somebody to see what he can do and change his clothes.</p><div class="mug">${st().got.map(who).concat(ALL.filter(p => !own(p.nick))).map(p => own(p.nick) ? `<button data-a="card:${ALL.indexOf(p)}">${pic(p)}<b>${esc(p.nick)}</b><small>${p.pos} ${esc(p.ht)}</small></button>` : `<div class="no"><i class="pic">?</i><b>${esc(p.nick)}</b><small>${esc(how(p))}</small></div>`).join('')}</div></section>`;
/* the same page everybody has on the team screen, reached from here instead */
S.scard = () => { const p = card, t = BP.homeOf(p), a = cfg.team, m = cfg.mode, i = UI.i; cfg.team = t.id; cfg.mode = 5; UI.i = t.p.indexOf(p); let h = ''; try { h = S.who(); } finally { cfg.team = a; cfg.mode = m; UI.i = i; } return h.split('data-a="go:setup"').join('data-a="go:crew"').replace('Back to the team', 'Back to your crew').replace('class="look"', 'class="look solo"'); };
S.squad = () => { const k = pick, L = st().line[k.mode], n = k.mode - L.length; return `<section class="full tour"><div class="hd">${back('go:tour')}<h1>${k.mode === 1 ? 'Who\u2019s playing?' : k.mode === 3 ? 'Pick three' : 'Pick five'}</h1></div>${k.free ? `<div class="seg" style="margin-bottom:10px">${[[1, '1 on 1'], [3, '3 on 3'], [5, '5 on 5']].map(([v, t]) => `<button data-a="pmode:${v}" aria-pressed="${k.mode === v}" ${st().got.length < v ? 'disabled' : ''}>${t}</button>`).join('')}</div>` : ''}<button class="big" data-a="stplay" ${n ? 'disabled' : ''}>${n ? `Pick ${n} more` : 'Run it'}</button><div class="mug" style="margin-top:14px">${st().got.map(who).map(p => `<button data-a="slot:${ALL.indexOf(p)}" aria-pressed="${L.includes(p.nick)}">${pic(p)}<b>${esc(p.nick)}</b><small>${p.pos} ${esc(p.ht)}</small></button>`).join('')}</div></section>`; };
S.joined = () => { const p = who(news[0]), w = PW[p.pw], t = BP.homeOf(p); return `<section class="full join" data-a="nextup" style="--c:${colr(p)}">${pic(p, 'huge')}<small>${p.nick === TWO ? 'He finally came down' : 'He\u2019s with you now'}</small><h1>${esc(p.nick)}</h1><p>${esc(p.n)}, ${p.pos}, ${esc(p.ht)}, from ${esc(t.city)}</p><p>${esc(p.bio)}</p><div class="pw" style="--p:${w.col}"><b>${esc(w.n)}</b><p>${esc(w.s)}</p></div><button class="big" data-a="nextup">${news.length > 1 ? 'Who else?' : 'Welcome him in'}</button></section>`; };
S.name = () => `<section class="full tour"><div class="hd">${back('go:tour')}<h1>Crew name</h1></div><p class="line">Up to 10 letters. It goes on the jerseys.</p><input id="crewn" maxlength="10" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(crew().name)}" aria-label="Crew name"><button class="big" data-a="setname" style="margin-top:14px">Save it</button><h3>Start over</h3><p class="line">This erases your crew and the whole road. Badges and free play stay.</p><button class="btn wide" data-a="wipe:${UI.wiping ? 1 : 0}">${UI.wiping ? 'Yes, erase it all' : 'Start the story over'}</button></section>`;
BP.list = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];

/* ---------- moving around ---------- */
St.open = () => { UI.wiping = 0; UI.show('tour'); const n = node(); paint(n ? n.foes.map(who) : [who(TWO)]); };
const show0 = UI.show; UI.show = k => { show0(k); document.body.classList.toggle('typing', k === 'name'); if (k === 'tour') { UI.wiping = 0; const n = node(); paint(n ? n.foes.map(who) : [who(TWO)]); } else if (k === 'crew' || k === 'squad') paint(st().got.map(who)); else if (k === 'watch') paint(feats().filter(f => f.open).map(f => who(f.who)).concat(who(TWO))); else if (k === 'scard') paint([card]); else if (k === 'joined') paint([who(news[0])]); };
Object.assign(ACT, {
  story: () => { const s = st(); if (!s.seen) { say(T.open, () => { s.seen = -1; UI.save(); St.open(); }); return; } St.open(); },
  sthome: () => { UI.show('title'); },
  next: () => { if (!talk) return St.open(); if (++talk.i < talk.L.length) UI.show('tale'); else { const f = talk.then; talk = null; f(); } },
  skip: () => { if (!talk) return St.open(); const f = talk.then; talk = null; f(); },
  stgo: () => { const n = node(), s = st(); if (!n) return St.open(); pick = { mode: n.mode, node: s.at }; const go = () => UI.show('squad'); if (s.seen === s.at + 1) return go(); s.seen = s.at + 1; UI.save(); say(n.before, go); },
  tall: () => { const s = st(); if (own(TWO) || s.got.length < T.tall.need || !done()) return St.open(); pick = { mode: 1, tall: s.tall }; say(T.tall.steps[s.tall].in, () => UI.show('squad')); },
  pickup: () => { const m = pick && pick.free ? pick.mode : 3; pick = { mode: m, free: 1 }; UI.show('squad'); },
  pmode: m => { if (pick && pick.free && st().got.length >= +m) pick.mode = +m; UI.show('squad'); },
  slot: i => { const n = ALL[+i].nick, L = st().line[pick.mode], k = L.indexOf(n); if (!own(n)) return; if (k >= 0) L.splice(k, 1); else { if (L.length >= pick.mode) L.shift(); L.push(n); } UI.save(); UI.show('squad'); },
  card: i => { card = ALL[+i]; UI.show('scard'); },
  setname: () => { const v = ($('#crewn').value || '').replace(/\s+/g, ' ').trim().slice(0, 10); st().name = v || '21st St'; UI.save(); St.open(); },
  wipe: k => { if (!+k) { UI.wiping = 1; return UI.show('name'); } UI.wiping = 0; cfg.story = fresh(); UI.save(); UI.show('title'); },
  stplay: () => { if (pick && st().line[pick.mode].length === pick.mode) launch(pick); },
  nextup: () => { news.shift(); if (news.length) UI.show('joined'); else after(); },
  stnext: () => { const w = won; won = null; if (!w) return St.open(); const f = () => { news = w.news; w.after2 && (left = w.after2); if (news.length) UI.show('joined'); else after(); }; say(w.say, f); }
});
const fit0 = ACT.fit; ACT.fit = k => { if (UI.scr !== 'scard') return fit0(k); cfg.fits[card.nick] = k; UI.save(); UI.show('scard'); };
let left = null, won = null; const after = () => { const f = left; left = null; if (f) f(); else St.open(); };

/* ---------- a game ---------- */
function launch(k) {
  const s = st(), a = crew(), mine = s.line[k.mode].map(who), g = { a, mode: k.mode, line: [mine], story: { k } }; let foes, b, d = 0;
  if (k.tall !== undefined) {
    const t = T.tall.steps[k.tall], p = who(TWO), r = p.r.slice(); for (const x of ['spd', 'acc', 'drb', 'dnk', 'sho']) { const i = BP.KEYS.indexOf(x); r[i] = Math.min(99, r[i] + t.up); }
    foes = [Object.assign({}, p, { r })]; b = tm('chi'); g.to = t.to; g.lv = l => { const v = Math.max(t.lv, 0), q = x => Math.max(v, l[x]); return { win: q('win'), sho: q('sho'), def: q('def'), pow: q('pow') }; }; g.full = t.charge; g.court = 'chi';
  } else if (k.free) {
    let L = ALL.filter(p => !own(p.nick) && (p.nick !== TWO)); if (L.length < k.mode) L = L.concat(ALL.filter(p => own(p.nick) && !mine.includes(p))); L = new BP.U.Rng(Math.random()).shuffle(L); const h = BP.homeOf(L[0]); b = h; const near = L.filter(p => BP.homeOf(p) === h); foes = near.concat(L.filter(p => BP.homeOf(p) !== h)).slice(0, k.mode); g.court = one(C.slice(0, cityOf() + 1)).id; g.lv = harder(step(cityOf()));
  } else { const n = node(); if (!n || k.node !== s.at) return St.open(); foes = n.foes.map(who); b = n.t; d = step(n.i) + (n.i === C.length - 1 && n.k === 'solo' ? 1 : 0); g.lv = harder(d); g.court = n.c.id; }
  g.b = b; g.line.push(foes); g.ref = null; if (k.mode === 1 && !g.to) g.to = 11; g.names = k.free && new Set(foes.map(p => BP.homeOf(p))).size > 1 ? 'Pickup' : 0;
  won = null; return BP.main.start(g);
}
St.launch = launch;
let tally = null; St.begin = (G, g) => { tally = { post: 0, half: 0, oop2: 0, over: 0 }; if (g.full) for (const p of G.S[1]) p.ch = g.full; };
St.hear = (e, G) => { if (!tally || !e.p || e.p.t !== G.user) return; if (e.k === 'poster') tally.post++; else if (e.k === 'score') { if (e.half) tally.half++; if (e.how === 'oop' && e.val > 1) tally.oop2++; } };
/* what they did in this game, for the ones watching */
const did = (f, G) => {
  const L = G.S[G.user], w = G.win === G.user, sum = k => L.reduce((a, p) => a + p.ss[k], 0);
  switch (f.k) {
    case 'oop': return Math.round(sum('oop') / 2); case 'post': case 'half': case 'oop2': return tally[f.k];
    case 'top': return w ? Math.max(...L.map(p => p.ss.pts)) : 0;
    case 'hold': return w && G.to >= 21 && G.score[1 - G.user] <= f.n ? f.n : 0;
    case 'five': return w && G.mode === 5 && G.score[G.user] - G.score[1 - G.user] >= f.n ? f.n : 0;
    case 'short': return w && G.mode === 3 && L.every(p => cm(p.c) <= 76) ? 1 : 0;
    case 'streak': return st().streak; default: return sum(f.k);
  }
};
St.over = (G, g) => {
  if (!tally || tally.over) return; tally.over = 1; const s = st(), w = G.win === G.user, k = g.story.k, join = n => { if (!own(n)) { s.got.push(n); news1.push(n); } }, news1 = [], out = { win: w, news: news1, say: null }; s.games++; s.streak = w ? s.streak + 1 : 0;
  if (k.node !== undefined) { const n = node(); if (w && n && k.node === s.at) { join(n.prize); s.at++; out.say = n.after; if (done() && !s.end) { s.end = 1; s.streak = 0; out.after2 = () => say(T.end, St.open); } } }
  else if (k.tall !== undefined && k.tall === s.tall) { if (w) { out.say = T.tall.steps[s.tall].win; if (++s.tall >= T.tall.steps.length) { s.tall = T.tall.steps.length - 1; join(TWO); } } else { s.tall = Math.max(0, s.tall - 1); out.say = [['Two Tall', G.score[G.user] > G.to - 4 ? 'Close. That one was close. Nobody gets that close.' : 'That\u2019s okay. Everybody loses that one.']]; } }
  for (const f of feats()) { if (!f.open) continue; const v = did(f, G); if (f.k !== 'streak') s.best[f.who] = Math.max(s.best[f.who] || 0, v); if (v >= f.n) join(f.who); }
  if (s.line[5].length < 5) for (const n of s.got) if (s.line[5].length < 5 && !s.line[5].includes(n)) s.line[5].push(n);
  won = out;
};
/* the final score page gets its own way out */
const over0 = S.over; S.over = () => {
  const h = over0(), g = BP.main.set; if (!g || !g.story || !won) return h; const at = h.indexOf('<button class="big" data-a="again"'), k = g.story.k, n = won.news.length;
  return h.slice(0, at) + `${n ? `<p class="line" style="margin-top:16px"><b style="color:var(--gold)">${esc(BP.list(won.news))}</b> ${n > 1 ? 'want' : 'wants'} to talk to you</p>` : ''}<button class="big" data-a="${won.win || k.tall !== undefined ? 'stnext' : 'again'}" style="margin-top:16px">${won.win ? 'Keep going' : k.tall !== undefined ? 'Shake his hand' : 'Run it back'}</button>${won.win || k.tall !== undefined ? '' : `<button class="btn wide" data-a="${n ? 'stnext' : 'stback'}">${n ? 'Go talk to them' : 'Back to the road'}</button>`}</section>`;
};
ACT.stback = () => St.open();
const again0 = ACT.again; ACT.again = () => { const g = BP.main.set; if (g && g.story) { if (won && won.news.length) return ACT.stnext(); return launch(g.story.k); } again0(); };
/* leave the court behind once the pages take over again */
const show1 = UI.show; UI.show = k => { show1(k); if (['tour', 'tale', 'joined'].includes(k) && BP.main.mode === 'game' && BP.main.done) BP.main.scene('title'); };
})(window.BP);
