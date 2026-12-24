/* Takes pictures of the players: node test/snap.js out.png "js to run" [w] [h] [page] */
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/playwright');
(async () => {
  const [, , out, js, w = 1200, h = 800, page = 'look.html'] = process.argv;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', m => console.log('page:', m.text().slice(0, 400))); p.on('pageerror', e => console.log('ERR', e.message.slice(0, 900)));
  await p.goto('file://' + __dirname + '/' + page); await p.waitForTimeout(300);
  const r = await p.evaluate(js); if (r !== undefined) console.log(JSON.stringify(r)); await p.waitForTimeout(100);
  const d = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', .92)); require('fs').writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); await b.close();
})();
