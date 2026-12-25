// Plays rounds in a real browser and keeps pictures. node scripts/play.mjs <folder> <width> <height> <round number> <reply texts, by their start, "|" between them> [wav that is spoken instead of reply 1]
import { chromium } from 'playwright-core'
const [dir, w, h, nr, picks, wav] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: process.env.CHROME, args: [...(process.env.GPU ? ['--use-angle=gl-egl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(wav ? ['--use-file-for-fake-audio-capture=' + wav + '%noloop'] : [])] })
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, permissions: ['microphone'] })).newPage()
p.on('console', m => { if (m.type() === 'error') console.log('PAGE', m.text(), m.location().url) }); p.on('pageerror', e => console.log('ERROR', e.message))
p.on('crash', () => { console.log('CRASH'); process.exit(1) })
const t0 = Date.now(), t = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'
await p.goto((process.env.AT || 'http://127.0.0.1:4791/') + '?look&from=' + nr); await p.waitForFunction(() => window.stage && !document.querySelector('#enter').disabled, null, { timeout: 90000 }); console.log(t(), 'ready')
await p.evaluate(() => stage.renderer.setAnimationLoop(null)) // slow machine: draw a few times a second only
await p.evaluate(() => { setInterval(() => { for (let i = 0; i < 6; i++) stage.frame(1 / 24, true) }, 250) })
let n = 0; const shot = async name => { await p.evaluate(() => { for (let i = 0; i < 40; i++) stage.frame(1 / 30, true); stage.frame(1 / 30) }); await p.screenshot({ path: dir + '/' + String(n++).padStart(2, '0') + '-' + name + '.png', timeout: 90000 }) }
await p.click('#enter'); let first = wav
for (const pick of picks.split('|')) {
  await p.waitForSelector('.replies:not(.done) .reply', { timeout: 60000 }); console.log(t(), 'SHE', await p.textContent('#line')); await shot('ask')
  if (first) { first = null; await p.click('#mic'); await p.waitForSelector('.reply.picked', { timeout: 40000 }); console.log(t(), 'SPOKE', await p.textContent('.picked')) }
  else { await p.locator('.reply', { hasText: pick }).first().click(); console.log(t(), 'YOU', pick) }
}
let last = ''; for (;;) { const l = await p.evaluate(() => document.querySelector('#talk').hidden ? '' : document.querySelector('#line').textContent); if (l !== last) { if (l) { console.log(t(), 'SHE', l); await shot('close') } last = l } if (!l) break; await p.waitForTimeout(200) }
await p.waitForTimeout(1500); await shot('end'); console.log(t(), 'END', (await p.innerText('#end')).replace(/\s+/g, ' ')); await b.close()
