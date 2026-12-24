/* Sets up a moment in a real game and takes its picture: node test/scene.js out.png file.js [w] [h] [dpr] */
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright'); const fs = require('fs');
(async () => {
  const [, , out, file, w = 390, h = 844, dpr = 2] = process.argv; const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: true, isMobile: true }); p.on('console', m => { const t = m.text(); if (!/GL Driver|ERR_|Failed to load/.test(t)) console.log('page:', t.slice(0, 500)); }); p.on('pageerror', e => console.log('ERR', (e.stack || e.message).slice(0, 700)));
  await p.goto('file://' + __dirname + '/../index.html#shot'); await p.waitForFunction(() => window.BP && BP.main.ready, null, { timeout: 60000 }); await p.evaluate(() => { BP.main.hold = 1; });
  const list = eval(fs.readFileSync(file, 'utf8')); let i = 0; for (const s of list) { const r = await p.evaluate(s.js); if (r !== undefined && r !== null) console.log(s.n || i, JSON.stringify(r)); if (s.wait) await p.waitForTimeout(s.wait); await p.screenshot({ path: out.replace('.png', (list.length > 1 ? '-' + (s.n || i) : '') + '.png') }); i++; } await b.close();
})().catch(e => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
