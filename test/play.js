/* Opens the real page and plays it: node test/play.js outdir [w] [h] [dpr] */
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [, , out = '/tmp/work/shots', w = 390, h = 844, dpr = 1] = process.argv; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: true, isMobile: true }); const errs = [];
  p.on('console', m => { const t = m.text(); if (/GL Driver|ERR_|Failed to load/.test(t)) return; errs.push(t.slice(0, 500)); }); p.on('pageerror', e => errs.push('ERR ' + (e.stack || e.message).slice(0, 700)));
  const t0 = Date.now(), snap = async n => { await p.screenshot({ path: out + '/' + n + '.png' }); console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await p.evaluate(() => ({ mode: BP.main.mode, st: BP.main.stats && BP.main.view ? BP.main.stats() : 0, score: BP.main.view && BP.main.view.G ? BP.main.view.G.score : 0, t: BP.main.view && BP.main.view.G ? BP.main.view.G.t.toFixed(1) : 0 })))); };
  await p.goto('file://' + __dirname + '/../index.html'); await p.waitForFunction(() => BP.main.ready, null, { timeout: 60000 }); await p.waitForTimeout(1500); await snap('1-title');
  await p.click('[data-a="go:setup"]'); await p.waitForFunction(() => BP.main.mode === 'lineup', null, { timeout: 60000 }); await p.waitForTimeout(1500); await snap('2-setup');
  await p.click('[data-a="who:0"]'); await p.waitForTimeout(300); await snap('3-player'); await p.click('[data-a="go:setup"]'); await p.waitForTimeout(200);
  await p.click('[data-a="play"]'); await p.waitForFunction(() => BP.main.mode === 'game', null, { timeout: 60000 }); await p.waitForTimeout(3500); await snap('4-game');
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(2500); await snap('5-game' + i); }
  console.log(errs.length ? errs.slice(0, 12).join('\n') : 'no errors'); await b.close();
})().catch(e => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
